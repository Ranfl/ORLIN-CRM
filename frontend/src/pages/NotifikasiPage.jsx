import React, { useEffect, useState } from "react";
import { notificationApi as api } from "../api/intelligence.js";
import { useResource } from "../hooks/useResource.js";
import {
  Header,
  Button,
  Kpi,
  Tabs,
  Resource,
  Field,
  Pagination,
  Dialog,
  ErrorNote,
  useTask,
  card,
  input,
} from "../components/CoreUI.jsx";
import {
  NOTIFICATION_TYPES,
  notificationTarget,
  lastCompletedMonday,
  weekPeriod,
} from "../utils/intelligenceLogic.js";
import { showDate, numberText } from "../utils/coreLogic.js";
const readFlag = (n) => n.isRead === true || n.isRead === 1;
const notificationIcon = (n) =>
  n.referenceType === "campaign"
    ? "campaign"
    : n.referenceType === "analysis"
      ? "analytics"
      : n.notificationType === "weekly_new_customer"
        ? "group_add"
        : "notifications";
export default function NotifikasiPage({
  user,
  onShowToast,
  onNotificationsChanged,
  onOpenReference,
}) {
  const [status, setStatus] = useState("all"),
    [type, setType] = useState(""),
    [page, setPage] = useState(1),
    [version, setVersion] = useState(0),
    [dialog, setDialog] = useState(null),
    [weekStart, setWeekStart] = useState(lastCompletedMonday),
    [weekly, setWeekly] = useState(null);
  const task = useTask(),
    owner = user.role === "owner";
  const list = useResource(
    ["notification-list", status, type, page, version],
    (s) => api.list({ status, type, page, limit: 20 }, s),
  );
  const unread = useResource(["notification-unread", version], (s) =>
    api.unread(s),
  );
  const rows = list.data?.notifications || [];
  useEffect(() => {
    if (task.busy || dialog) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") setVersion((v) => v + 1);
    }, 60000);
    return () => clearInterval(timer);
  }, [task.busy, dialog]);
  function refresh() {
    setVersion((v) => v + 1);
    onNotificationsChanged?.();
  }
  function mark(id) {
    task.run(async (signal) => {
      await api.read(id, signal);
      if (signal.aborted) return;
      setPage(1);
      refresh();
    });
  }
  function confirm() {
    task.run(async (signal) => {
      if (dialog === "all") {
        const result = await api.readAll(signal);
        if (signal.aborted) return;
        onShowToast(
          numberText(result?.updated) + " notifikasi ditandai sudah dibaca.",
          "check_circle",
        );
      } else if (dialog === "weekly" && owner) {
        const period = weekPeriod(weekStart);
        const result = await api.weekly(period.weekStart, signal);
        if (signal.aborted) return;
        setWeekly(result);
        onShowToast("Ringkasan minggu diproses.", "check_circle");
      } else return;
      setDialog(null);
      setPage(1);
      refresh();
    });
  }
  let proposed = null;
  try {
    proposed = weekPeriod(weekStart);
  } catch {}
  return (
    <div className="space-y-5">
      <Header
        title="Pusat Notifikasi"
        description="Aktivitas CRM, hasil analisis, pelanggan baru mingguan dan lifecycle campaign."
      >
        <Button icon="refresh" onClick={refresh} disabled={task.busy}>
          Segarkan feed
        </Button>
        {owner && (
          <Button
            icon="calendar_month"
            onClick={() => {
              task.clear();
              setDialog("weekly");
            }}
            disabled={task.busy}
          >
            Generate mingguan
          </Button>
        )}
        <Button
          icon="done_all"
          primary
          disabled={
            task.busy || unread.status !== "ready" || !unread.data?.unreadCount
          }
          onClick={() => {
            task.clear();
            setDialog("all");
          }}
        >
          Tandai semua dibaca
        </Button>
      </Header>
      <div className="grid sm:grid-cols-2 gap-4">
        <Kpi
          label="Belum dibaca"
          value={numberText(unread.data?.unreadCount)}
          hint="Seluruh notifikasi akun ini"
          icon="notifications_active"
        />
        <Kpi
          label="Notifikasi sesuai filter"
          value={numberText(list.data?.pagination?.totalData)}
          hint="Total dari server, bukan jumlah pada halaman"
          icon="inbox"
        />
      </div>
      {unread.status === "error" && <Resource resource={unread} />}
      {weekly && (
        <section className="bg-primary-fixed/30 rounded-2xl p-4 text-sm space-y-1">
          <b>
            Ringkasan minggu {weekly.period?.weekStart} –{" "}
            {weekly.period?.weekEnd}
          </b>
          <p>
            {numberText(weekly.totalNewCustomers)} pelanggan melakukan kunjungan
            pertama (transaksi completed).
          </p>
          <p className="text-xs">
            {numberText(weekly.notification?.created)} notifikasi dibuat ·{" "}
            {numberText(weekly.notification?.skipped)} dilewati karena sudah
            tersedia.
          </p>
        </section>
      )}
      <section className={card + " space-y-4"}>
        <div className="flex flex-wrap justify-between gap-3 items-center">
          <Tabs
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            options={[
              ["all", "Semua"],
              ["unread", "Belum dibaca"],
              ["read", "Sudah dibaca"],
            ]}
          />
          <div className="w-full sm:w-auto">
            <Field label="Jenis notifikasi">
              <select
                className={input}
                value={type}
                onChange={(e) => {
                  setType(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Semua jenis</option>
                {Object.entries(NOTIFICATION_TYPES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>
        <ErrorNote error={!dialog && task.error} />
        <Resource
          resource={list}
          empty={!rows.length}
          message="Tidak ada notifikasi sesuai filter."
        >
          <div className="space-y-3">
            {rows.map((n) => {
              const read = readFlag(n),
                ref = notificationTarget(n);
              return (
                <article
                  key={n.id}
                  className={
                    "rounded-2xl border p-4 flex gap-3 " +
                    (read
                      ? "border-outline-variant/20 bg-surface-container-lowest"
                      : "border-primary/25 bg-primary-fixed/20")
                  }
                >
                  <div className="rounded-xl bg-surface-container-low w-10 h-10 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-primary">
                      {notificationIcon(n)}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap gap-2 items-center justify-between">
                      <h3 className="font-bold text-sm break-words">
                        {n.title}
                      </h3>
                      <span className="text-[11px] text-on-surface-variant">
                        {showDate(n.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-primary font-semibold">
                      {NOTIFICATION_TYPES[n.notificationType] ||
                        n.notificationType}{" "}
                      {!read && "· Belum dibaca"}
                    </p>
                    <p className="text-sm whitespace-pre-wrap break-words">
                      {n.message}
                    </p>
                    {read && n.readAt && (
                      <p className="text-xs text-on-surface-variant">
                        Dibaca {showDate(n.readAt)}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {!read && (
                        <Button
                          icon="done"
                          disabled={task.busy}
                          onClick={() => mark(n.id)}
                        >
                          Tandai dibaca
                        </Button>
                      )}
                      {ref && (
                        <Button
                          icon="open_in_new"
                          disabled={task.busy}
                          onClick={() => onOpenReference(ref)}
                        >
                          Lihat{" "}
                          {ref.kind === "analysis" ? "CRM Insight" : "campaign"}
                        </Button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </Resource>
        <Pagination p={list.data?.pagination} page={page} onChange={setPage} />
      </section>
      {dialog && (
        <Dialog
          title={
            dialog === "all"
              ? "Tandai semua notifikasi dibaca"
              : "Generate pelanggan baru mingguan"
          }
          onClose={() => setDialog(null)}
          busy={task.busy}
        >
          <div className="space-y-4">
            {dialog === "all" ? (
              <p className="text-sm">
                Tandai semua notifikasi akun Anda sebagai dibaca, termasuk yang
                tidak tampil pada filter saat ini?
              </p>
            ) : (
              <>
                <p className="text-sm">
                  Pilih minggu kalender yang sudah selesai. Backend menghitung
                  kunjungan pertama dari transaksi completed dan mencegah
                  duplikasi notifikasi. Tidak mengirim WhatsApp atau email.
                </p>
                <Field label="Senin (WIB)">
                  <input
                    type="date"
                    value={weekStart}
                    max={lastCompletedMonday()}
                    onChange={(e) => setWeekStart(e.target.value)}
                    className={input}
                    disabled={task.busy}
                  />
                </Field>
                <p className="text-xs text-on-surface-variant">
                  {proposed
                    ? "Periode: " +
                      proposed.weekStart +
                      " – " +
                      proposed.weekEnd
                    : "Pilih hari Senin dari minggu yang sudah selesai."}
                </p>
              </>
            )}
            <ErrorNote error={task.error} />
            <div className="flex justify-end gap-2">
              <Button disabled={task.busy} onClick={() => setDialog(null)}>
                Batal
              </Button>
              <Button
                primary
                disabled={task.busy || (dialog === "weekly" && !proposed)}
                onClick={confirm}
              >
                {task.busy ? "Memproses…" : "Konfirmasi"}
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
