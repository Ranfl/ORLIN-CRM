import { useCallback, useEffect, useRef, useState } from "react";
import { authApi } from "../api/auth.js";
import {
  advanceSessionGeneration,
  subscribeSessionEvent,
  hasPageSession,
  discardPageSession,
  releasePageSession,
} from "../api/client.js";

const anonymous = (notice = "") => ({
  status: "anonymous",
  user: null,
  notice,
});
export function useSession() {
  const [session, setSession] = useState(() => anonymous());
  const [busy, setBusy] = useState(false);
  const current = useRef(session);
  const sequence = useRef(0);
  const pending = useRef(null);
  const action = useRef(false);

  const commit = useCallback((next) => {
    current.current = next;
    setSession(next);
  }, []);
  const invalidate = useCallback(() => {
    sequence.current += 1;
    pending.current?.abort();
    pending.current = null;
    advanceSessionGeneration();
  }, []);

  const refresh = useCallback(
    async ({ silent = false } = {}) => {
      if (action.current) return;
      if (!hasPageSession()) {
        commit(anonymous());
        return;
      }
      pending.current?.abort();
      const controller = new AbortController();
      pending.current = controller;
      const id = ++sequence.current;
      if (!silent) commit({ status: "checking", user: null, notice: "" });
      try {
        const user = await authApi.me(controller.signal);
        if (id !== sequence.current || controller.signal.aborted) return;
        if (current.current.user?.id !== user.id) advanceSessionGeneration();
        commit({ status: "authenticated", user, notice: "" });
      } catch (error) {
        if (id !== sequence.current || controller.signal.aborted) return;
        advanceSessionGeneration();
        if (error.status === 401) {
          discardPageSession();
          commit(
            anonymous(
              silent ? "Sesi telah berakhir. Silakan masuk kembali." : "",
            ),
          );
        } else {
          // Fail closed if the session cannot be verified.
          commit({ status: "error", user: null, notice: error.message });
        }
      } finally {
        if (pending.current === controller) pending.current = null;
      }
    },
    [commit],
  );

  useEffect(() => {
    const unsubscribe = subscribeSessionEvent((event) => {
      const before = current.current;
      if (before.status !== "authenticated" || action.current) return;
      invalidate();
      if (event.type === "expired") {
        discardPageSession();
        commit(anonymous("Sesi telah berakhir. Silakan masuk kembali."));
      } else if (event.type === "password-required") {
        commit({
          ...before,
          user: { ...before.user, mustChangePassword: true },
        });
      }
    });
    void refresh();
    const reconcile = () => {
      if (
        current.current.status === "authenticated" &&
        document.visibilityState === "visible"
      )
        void refresh({ silent: true });
    };
    const exitPage = (event) => {
      invalidate();
      releasePageSession();
      commit(anonymous());
      // BFCache can preserve both DOM and JS heap. Hide cached private DOM;
      // a restored document is freshly loaded and authenticated again.
      if (event.persisted) document.documentElement.style.visibility = "hidden";
    };
    const restorePage = (event) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pagehide", exitPage);
    window.addEventListener("pageshow", restorePage);
    window.addEventListener("focus", reconcile);
    document.addEventListener("visibilitychange", reconcile);
    const interval = window.setInterval(reconcile, 60000);
    return () => {
      unsubscribe();
      window.removeEventListener("pagehide", exitPage);
      window.removeEventListener("pageshow", restorePage);
      window.removeEventListener("focus", reconcile);
      document.removeEventListener("visibilitychange", reconcile);
      window.clearInterval(interval);
      invalidate();
    };
  }, [commit, invalidate, refresh]);

  const runAction = useCallback(
    async (fn) => {
      if (action.current) return;
      action.current = true;
      invalidate();
      setBusy(true);
      try {
        return await fn();
      } finally {
        action.current = false;
        setBusy(false);
      }
    },
    [invalidate],
  );

  const login = useCallback(
    (username, password) =>
      runAction(async () => {
        try {
          const claimed = await authApi.login(username, password);
          const id = sequence.current;
          // Validate both selector and cookie, and never restore an abandoned document's session.
          const user = await authApi.me();
          if (
            id !== sequence.current ||
            !hasPageSession() ||
            String(user.id) !== String(claimed.id)
          ) {
            throw new Error("Sesi tidak sesuai. Silakan masuk kembali.");
          }
          advanceSessionGeneration();
          commit({ status: "authenticated", user, notice: "" });
          return user;
        } catch (error) {
          releasePageSession();
          throw error;
        }
      }),
    [commit, runAction],
  );

  const logout = useCallback(
    () =>
      runAction(async () => {
        let notice = "Anda telah keluar.";
        try {
          await authApi.logout();
        } catch (error) {
          if (error.status !== 401)
            notice =
              "Akses pada halaman ini ditutup. Logout server belum terkonfirmasi; sesi lama akan kedaluwarsa.";
        } finally {
          discardPageSession();
          commit(anonymous(notice));
        }
      }),
    [commit, runAction],
  );

  const changePassword = useCallback(
    (currentPassword, newPassword) =>
      runAction(async () => {
        try {
          const result = await authApi.changePassword(
            currentPassword,
            newPassword,
          );
          discardPageSession();
          commit(
            anonymous(
              result.message ||
                "Password berhasil diganti. Silakan login kembali.",
            ),
          );
          return result;
        } catch (error) {
          if (error.status === 401) {
            discardPageSession();
            commit(anonymous("Sesi telah berakhir. Silakan masuk kembali."));
          }
          throw error;
        }
      }),
    [commit, runAction],
  );

  return { session, busy, refresh, login, logout, changePassword };
}
