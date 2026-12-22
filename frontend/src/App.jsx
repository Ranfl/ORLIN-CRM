import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import DashboardLayout from "./components/DashboardLayout";
import PageErrorBoundary from "./components/PageErrorBoundary.jsx";
import ManajemenUserPage from "./pages/ManajemenUserPage";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import SignUpPage from "./pages/SignUpPage";
import DashboardPage from "./pages/DashboardPage";
import CustomersPage from "./pages/CustomersPage";
import ServicesPage from "./pages/ServicesPage";
import TransaksiPage from "./pages/TransaksiPage";
import NotifikasiPage from "./pages/NotifikasiPage";
import { useSession } from "./auth/useSession.js";
import { request } from "./api/client.js";
import {
  isPage,
  readPage,
  resolvePage,
  readAnalysisSelection,
  setAnalysisSelection,
} from "./routing/routes.js";

// Load heavier business modules only when opened.
const RfmSegmentasiPage = lazy(() => import("./pages/RfmSegmentasiPage.jsx"));
const AnalysisDetailPage = lazy(() => import("./pages/AnalysisDetailPage.jsx"));
const StrategiPromosiPage = lazy(() => import("./pages/StrategiPromosiPage.jsx"));
const CampaignPage = lazy(() => import("./pages/CampaignPage.jsx"));
const AiAdvisorPage = lazy(() => import("./pages/AiAdvisorPage.jsx"));
const LaporanPage = lazy(() => import("./pages/LaporanPage.jsx"));

export default function App() {
  const [page, setPage] = useState(() => readPage(window.location));
  const { session, busy, refresh, login, logout, changePassword } =
    useSession();
  const [analysisSelection, setAnalysisRunSelection] = useState(() =>
    readAnalysisSelection(window.location),
  );
  const [notificationRefresh, setNotificationRefresh] = useState(0);
  const [action, setAction] = useState(null);
  const [transactionCustomer, setTransactionCustomer] = useState(null);
  const [globalSearch, setGlobalSearch] = useState("");
  const [toast, setToast] = useState(null);
  const [unreadCount, setUnreadCount] = useState(null);
  const toastTimer = useRef(null);
  const visible = resolvePage(page, session);

  const showToast = useCallback((message, icon = "error") => {
    clearTimeout(toastTimer.current);
    setToast({ message, icon });
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const navigate = useCallback(
    (next, replace = false, runId = null, segment = null, tab = null) => {
      if (!isPage(next)) return;
      if (next === "signup") next = "change-password";
      const url = new URL(window.location.href);
      url.searchParams.delete("page");
      url.hash = next;
      setAnalysisSelection(url, next, runId, segment, tab);
      if (url.href !== window.location.href)
        window.history[replace ? "replaceState" : "pushState"](null, "", url);
      setPage(next);
      setAnalysisRunSelection(readAnalysisSelection(url));
      setAction(null);
      setTransactionCustomer(null);
      setGlobalSearch("");
      window.scrollTo({ top: 0, behavior: "instant" });
    },
    [],
  );

  useEffect(() => {
    const sync = () => {
      setPage(readPage(window.location));
      setAnalysisRunSelection(readAnalysisSelection(window.location));
      setGlobalSearch("");
      setAction(null);
      setTransactionCustomer(null);
    };
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);

  useEffect(() => {
    if (isPage(visible) && visible !== page) navigate(visible, true);
  }, [visible, page, navigate]);

  const canUseCRM =
    session.status === "authenticated" && !session.user.mustChangePassword;
  const userId = canUseCRM ? String(session.user.id) : null;
  useEffect(() => {
    setToast(null);
    setUnreadCount(null);
    setAction(null);
    setTransactionCustomer(null);
    setGlobalSearch("");
  }, [userId]);

  const refreshNotifications = useCallback(
    () => setNotificationRefresh((n) => n + 1),
    [],
  );
  // Badge uses the real endpoint; the full notification list is integrated in Step 14.
  useEffect(() => {
    if (!userId) return;
    let active = true;
    let controller;
    const load = async () => {
      controller?.abort();
      controller = new AbortController();
      const signal = controller.signal;
      try {
        const result = await request("/api/notifications/unread-count", {
          signal,
        });
        const count = result.data?.unreadCount;
        if (active && !signal.aborted)
          setUnreadCount(
            Number.isSafeInteger(count) && count >= 0 ? count : null,
          );
      } catch {
        if (active && !signal.aborted) setUnreadCount(null);
      }
    };
    void load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 60000);
    return () => {
      active = false;
      controller?.abort();
      clearInterval(timer);
    };
  }, [userId, notificationRefresh]);

  const consumeAction = useCallback(() => setAction(null), []);
  const handleQuickAction = (kind) => {
    const target = kind === "new-customer" ? "customers" : "transaksi";
    navigate(target);
    setAction({ page: target, mode: "create", sequence: Date.now() });
  };
  const openSearchResult = (result) => {
    navigate(result.page);
    setAction({
      page: result.page,
      mode: "detail",
      id: result.id,
      sequence: Date.now(),
    });
  };
  const openCustomerTransactions = (customer) => {
    navigate("transaksi");
    setTransactionCustomer(customer);
  };
  const appAction = action?.page === visible ? action : null;
  const pageProps = {
    user: session.user,
    onShowToast: showToast,
    action: appAction,
    onConsumeAction: consumeAction,
  };
  const handleLogout = async () => {
    if (busy) return;
    try {
      await logout();
      navigate("login", true);
    } catch (error) {
      showToast(error.message);
    }
  };
  const handlePassword = async (current, next) => {
    await changePassword(current, next);
    navigate("login", true);
  };

  if (visible === "landing-page") return <LandingPage onNavigate={navigate} />;
  if (visible === "login")
    return (
      <LoginPage
        onNavigate={navigate}
        onLogin={login}
        busy={busy}
        notice={session.notice}
      />
    );
  if (visible === "session-status")
    return (
      <div className="min-h-screen bg-atelier-radial flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-espresso-card rounded-[28px] p-8 shadow-luxury-overlay text-white space-y-4">
          <h1 className="font-serif text-2xl font-bold">
            {session.status === "checking"
              ? "Memeriksa sesi"
              : "Sesi belum dapat diverifikasi"}
          </h1>
          <p role="status" className="text-sm text-white/75">
            {session.status === "checking" ? "Mohon tunggu..." : session.notice}
          </p>
          {session.status === "error" && (
            <button
              type="button"
              onClick={() => refresh()}
              className="w-full rounded-xl py-3 bg-white text-espresso font-semibold"
            >
              Coba lagi
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate("landing-page")}
            className="text-sm text-terracotta-light hover:underline"
          >
            Kembali ke website
          </button>
        </div>
      </div>
    );
  if (visible === "change-password")
    return (
      <SignUpPage
        user={session.user}
        busy={busy}
        onNavigate={navigate}
        onChangePassword={handlePassword}
        onLogout={async () => {
          await logout();
          navigate("login", true);
        }}
      />
    );

  return (
    <DashboardLayout
      key={userId}
      currentPage={page}
      user={session.user}
      onNavigate={navigate}
      onLogout={handleLogout}
      busy={busy}
      unreadCount={unreadCount}
      globalSearch={globalSearch}
      onGlobalSearchChange={setGlobalSearch}
      onQuickAction={handleQuickAction}
      onOpenResult={openSearchResult}
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      <PageErrorBoundary key={visible+":"+userId} onDashboard={()=>navigate("dashboard",true)}>
      <Suspense fallback={<div role="status" className="p-8 text-center text-sm text-on-surface-variant">Memuat halaman...</div>}>
      {visible === "forbidden" ? (
        <div className="rounded-3xl bg-surface-container-lowest border border-outline-variant/25 p-8 space-y-3">
          <span className="material-symbols-outlined text-primary text-3xl">
            lock
          </span>
          <h1 className="font-serif text-3xl font-bold">Akses dibatasi</h1>
          <p className="text-sm text-on-surface-variant">
            Halaman ini hanya tersedia untuk Owner.
          </p>
          <button
            type="button"
            onClick={() => navigate("dashboard", true)}
            className="px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold"
          >
            Kembali ke dashboard
          </button>
        </div>
      ) : visible === "dashboard" ? (
        <DashboardPage
          user={session.user}
          onNavigate={navigate}
          onShowToast={showToast}
          onOpenCampaign={(id) => {
            navigate("campaign");
            setAction({ page: "campaign", mode: "detail", id });
          }}
          onCreateCampaign={() => {
            if (session.user?.role !== "owner") return;
            navigate("campaign");
            setAction({ page: "campaign", mode: "create" });
          }}
          onOpenTransaction={(id) => {
            navigate("transaksi");
            setAction({ page: "transaksi", mode: "detail", id });
          }}
        />
      ) : visible === "customers" ? (
        <CustomersPage
          {...pageProps}
          onTransactionFilter={openCustomerTransactions}
        />
      ) : visible === "services" ? (
        <ServicesPage {...pageProps} />
      ) : visible === "transaksi" ? (
        <TransaksiPage {...pageProps} initialCustomer={transactionCustomer} />
      ) : visible === "rfm-segmentasi" ? (
        <RfmSegmentasiPage
          {...pageProps}
          selectedId={analysisSelection.id}
          onSelectRun={(id) => navigate("rfm-segmentasi", true, id)}
          onOpenDetail={(id, segment) =>
            navigate("analysis-detail", false, id, segment)
          }
        />
      ) : visible === "analysis-detail" ? (
        <AnalysisDetailPage
          {...pageProps}
          selectedId={analysisSelection.id}
          initialSegment={analysisSelection.segment}
          initialTab={analysisSelection.tab}
          onOpenHistory={(id) => navigate("rfm-segmentasi", false, id)}
          onNotificationsChanged={refreshNotifications}
          onOpenStrategy={(id, segment) =>
            navigate("strategi-promosi", false, id, segment)
          }
        />
      ) : visible === "strategi-promosi" ? (
        <StrategiPromosiPage
          {...pageProps}
          selectedId={analysisSelection.id}
          initialSegment={analysisSelection.segment}
          onSelectContext={(id, segment) => navigate("strategi-promosi", true, id, segment)}
          onOpenAnalysis={(id, segment) => navigate("analysis-detail", false, id, segment)}
          onNavigate={navigate}
          onCreateCampaign={(intent) => {
            navigate("campaign");
            setAction({ page: "campaign", mode: "create", intent });
          }}
        />
      ) : visible === "campaign" ? (
        <CampaignPage
          {...pageProps}
          onNavigate={navigate}
          onNotificationsChanged={refreshNotifications}
          onOpenAnalysis={(id, segment) =>
            navigate("analysis-detail", false, id, segment)
          }
        />
      ) : visible === "ai-advisor-chatbot" ? (
        <AiAdvisorPage {...pageProps} onNavigate={navigate} />
      ) : visible === "notifikasi" ? (
        <NotifikasiPage
          {...pageProps}
          onNotificationsChanged={refreshNotifications}
          onOpenReference={(ref) => {
            if (ref.kind === "analysis")
              navigate("analysis-detail", false, ref.id, null, "insights");
            else {
              navigate("campaign");
              setAction({ page: "campaign", mode: "detail", id: ref.id });
            }
          }}
        />
      ) : visible === "laporan" ? (
        <LaporanPage {...pageProps} onNavigate={navigate} onOpenCampaign={(id)=>openSearchResult({page:"campaign",id})} />
      ) : visible === "manajemen-user" ? (
        <ManajemenUserPage {...pageProps} />
      ) : null}
      </Suspense>
      </PageErrorBoundary>
    </DashboardLayout>
  );
}
