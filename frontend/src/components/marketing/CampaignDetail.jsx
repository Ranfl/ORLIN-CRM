import React, { useEffect, useState } from "react";
import { marketingApi as api } from "../../api/marketing.js";
import { useResource } from "../../hooks/useResource.js";
import {
  Button,
  Header,
  SummaryStrip,
  Resource,
  Status,
  Table,
  Cell,
  Pagination,
  Dialog,
  ErrorNote,
  Tabs,
  useTask,
  card,
  input,
} from "../CoreUI.jsx";
import { ModeBadge, SegmentBadge, Readiness } from "./MarketingShared.jsx";
import CampaignForm from "./CampaignForm.jsx";
import {
  actionPolicy,
  campaignActionGroups,
  CHANNELS,
  LOG_STATES,
  maskRecipient,
  promotionText,
  campaignChannels,
} from "../../utils/marketingLogic.js";
import { formatCount } from "../../utils/analysisLogic.js";
import { showDate, collectPages, downloadCsv } from "../../utils/coreLogic.js";

const ACTIONS = {
  freeze: [
    "Bekukan target",
    "lock",
    "Target akan dibentuk dari pelanggan aktif dengan kontak berformat valid. Setelah dibekukan, draft dan target tidak dapat diubah. Ini bukan verifikasi persetujuan marketing.",
  ],
  simulate: [
    "Jalankan simulasi",
    "science",
    "Buat log simulasi untuk setiap target dan channel yang dipilih. Tidak ada pesan yang dikirim.",
  ],
  test: [
    "Kirim test terkendali",
    "send",
    "Kirim uji ke kontak testing terkonfigurasi, bukan seluruh target. Pastikan provider dan penerima testing sudah diverifikasi.",
  ],
  schedule: [
    "Jadwalkan",
    "event",
    "Tetapkan status scheduled sesuai periode yang tersimpan. Simulasi tidak mengirim pesan.",
  ],
  start: [
    "Mulai campaign",
    "play_arrow",
    "Mulai campaign dalam periode WIB yang telah ditetapkan. Perhatikan mode pengiriman.",
  ],
  complete: [
    "Selesaikan campaign",
    "check_circle",
    "Tutup campaign setelah mencapai waktu akhir. Tidak mengubah log delivery atau mencatat penggunaan voucher.",
  ],
  cancel: [
    "Batalkan campaign",
    "cancel",
    "Batalkan campaign dan pertahankan target serta log untuk audit. Campaign tidak dapat dibuka kembali.",
  ],
};
const label = (x) => LOG_STATES[x] || x;
function CampaignRecords({ id, version, tab }) {
  const [page, setPage] = useState(1),
    [channel, setChannel] = useState("all"),
    [status, setStatus] = useState("all");
  const task = useTask(),
    logs = tab === "logs";
  const query = { page, limit: 20, ...(logs ? { channel, status } : {}) };
  const resource = useResource(
    ["campaign-records", id, version, tab, query],
    (signal) =>
      logs ? api.logs(id, query, signal) : api.targets(id, query, signal),
  );
  const records = resource.data?.[logs ? "logs" : "targets"] || [];
  const columns = logs
    ? [
        ["Kode customer", (r) => r.customer?.customerCode],
        ["Nama", (r) => r.customer?.name],
        ["Channel", (r) => r.channel],
        ["Penerima (disamarkan)", (r) => maskRecipient(r.recipient)],
        ["Status", (r) => r.status],
        ["Percobaan", (r) => r.attemptNumber],
        ["Provider message ID", (r) => r.providerMessageId],
        ["Sent at", (r) => showDate(r.sentAt)],
        ["Dibuat", (r) => showDate(r.created_at)],
      ]
    : [
        ["Kode customer", (r) => r.customer?.customerCode],
        ["Nama", (r) => r.customer?.name],
        [
          "Status master saat ini",
          (r) => (r.customer?.isActive ? "Aktif" : "Nonaktif"),
        ],
        ["Analysis ID", (r) => r.analysisRunId],
        ["Dibekukan", (r) => showDate(r.created_at)],
      ];
  function exportRows() {
    task.run(async (signal) => {
      const rows = await collectPages(
        (page, limit, signal) =>
          logs
            ? api.logs(id, { page, limit, channel, status }, signal)
            : api.targets(id, { page, limit }, signal),
        logs ? "logs" : "targets",
        signal,
      );
      if (!signal.aborted)
        downloadCsv("campaign-" + id + "-" + tab + ".csv", columns, rows);
    });
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 justify-between items-center">
        <div className="flex flex-wrap gap-2">
          {logs && (
            <>
              <select
                className={input + " w-auto!"}
                aria-label="Channel log"
                value={channel}
                onChange={(e) => {
                  setChannel(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">Semua channel</option>
                {Object.entries(CHANNELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <select
                className={input + " w-auto!"}
                aria-label="Status log"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">Semua status</option>
                {Object.entries(LOG_STATES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
        <div className="flex gap-2">
          <Button icon="refresh" onClick={resource.reload}>
            Muat ulang
          </Button>
          <Button
            icon="download"
            disabled={task.busy || !resource.data?.pagination?.totalData}
            onClick={exportRows}
          >
            {task.busy ? "Mengekspor..." : "CSV semua hasil filter"}
          </Button>
        </div>
      </div>
      <ErrorNote error={task.error} />
      <p className="text-xs text-on-surface-variant">
        {logs
          ? "Satu baris = satu percobaan channel, bukan satu pelanggan. Sent bukan bukti diterima, dibaca atau menggunakan promosi."
          : "Daftar target yang dibekukan. Status aktif pelanggan dapat berubah setelah target dibekukan."}
      </p>
      <Resource
        resource={resource}
        empty={!records.length}
        message={
          logs
            ? "Belum ada delivery log sesuai filter."
            : "Belum ada target frozen."
        }
      >
        <Table
          headers={
            logs
              ? [
                  "Pelanggan",
                  "Channel / penerima",
                  "Status",
                  "Attempt",
                  "Provider / waktu",
                  "Catatan",
                ]
              : ["Kode", "Nama", "Status master", "Analysis run", "Dibekukan"]
          }
        >
          {records.map((r) => (
            <tr key={r.id} className="hover:bg-surface-container-low/50">
              {logs ? (
                <>
                  <Cell>
                    <b>{r.customer?.name || "—"}</b>
                    <div className="text-on-surface-variant">
                      {r.customer?.customerCode || "—"}
                    </div>
                  </Cell>
                  <Cell>
                    {CHANNELS[r.channel] || r.channel}
                    <div className="text-on-surface-variant">
                      {maskRecipient(r.recipient)}
                    </div>
                  </Cell>
                  <Cell>
                    <Status value={label(r.status)} />
                  </Cell>
                  <Cell>{r.attemptNumber}</Cell>
                  <Cell>
                    <div className="max-w-44 break-all">
                      {r.providerMessageId || "—"}
                    </div>
                    <div>Sent: {showDate(r.sentAt)}</div>
                    <div>Dibuat: {showDate(r.created_at)}</div>
                  </Cell>
                  <Cell className="max-w-52 wrap-break-word">
                    {r.errorMessage || "—"}
                  </Cell>
                </>
              ) : (
                <>
                  <Cell>{r.customer?.customerCode || "—"}</Cell>
                  <Cell>{r.customer?.name || "—"}</Cell>
                  <Cell>
                    <Status
                      value={r.customer?.isActive ? "active" : "inactive"}
                    />
                  </Cell>
                  <Cell>#{r.analysisRunId}</Cell>
                  <Cell>{showDate(r.created_at)}</Cell>
                </>
              )}
            </tr>
          ))}
        </Table>
        <Pagination
          p={resource.data?.pagination}
          page={page}
          onChange={setPage}
        />
      </Resource>
    </div>
  );
}
function Timeline({ c }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
      {[
        ["Dibuat", c.created_at],
        ["Target frozen", c.targetsFrozenAt],
        ["Simulasi", c.simulatedAt],
        ["Scheduled", c.scheduledAt],
        ["Dimulai", c.startedAt],
        ["Selesai", c.completedAt],
        ["Dibatalkan", c.cancelledAt],
      ].map(([k, v]) => (
        <div key={k} className="rounded-xl bg-surface-container-low p-3">
          <p className="text-[11px] text-on-surface-variant">{k}</p>
          <b className="text-xs">{showDate(v)}</b>
        </div>
      ))}
    </div>
  );
}
export default function CampaignDetail({
  id,
  user,
  onBack,
  onShowToast,
  onNotificationsChanged,
  onOpenAnalysis,
}) {
  const [version, setVersion] = useState(0),
    [tab, setTab] = useState("overview"),
    [confirm, setConfirm] = useState(null),
    [edit, setEdit] = useState(false),
    [now, setNow] = useState(Date.now());
  const detail = useResource(["campaign", id, version], (signal) =>
    api.campaign(id, signal),
  );
  const readiness = useResource(["campaign-ready", id, version], (signal) =>
    api.readiness(id, signal),
  );
  const preview = useResource(["campaign-preview", id, version], (signal) =>
    api.preview(id, signal),
  );
  const summary = useResource(["campaign-summary", id, version], (signal) =>
    api.summary(id, signal),
  );
  const task = useTask(),
    c = detail.data?.campaign;
  const owner = user.role === "owner";
  const allowed = actionPolicy(
    detail.data,
    preview.data,
    readiness.data,
    summary.data,
    owner,
    now,
  );
  const groups = campaignActionGroups(c?.deliveryMode, allowed);
  const actionButton = (a) => {
    const [title, icon] = ACTIONS[a];
    return (
      <Button
        key={a}
        icon={icon}
        primary={a !== "cancel" && allowed[a]}
        disabled={!allowed[a] || task.busy}
        onClick={() => {
          task.clear();
          setConfirm(a);
        }}
      >
        {title}
      </Button>
    );
  };
  function refresh() {
    setVersion((v) => v + 1);
    setNow(Date.now());
  }
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  // Explicit refresh avoids interrupting confirmations or editing. Backend scheduler is authoritative.
  function execute() {
    const action = confirm;
    if (!allowed[action]) return;
    task.run(async (signal) => {
      if (action === "freeze") await api.freeze(id);
      else if (action === "simulate") await api.simulate(id);
      else if (action === "test") await api.testDelivery(id);
      else await api.transition(id, action);
      if (signal.aborted) return;
      setConfirm(null);
      refresh();
      onNotificationsChanged?.();
      onShowToast?.(
        action === "simulate"
          ? "Simulasi selesai. Tidak ada pesan dikirim."
          : "Aksi campaign berhasil. Status dimuat ulang.",
        "check_circle",
      );
    });
  }
  return (
    <div className="space-y-5">
      <Header
        title={c?.campaignName || "Detail Campaign"}
        description={c?.campaignCode || "Riwayat campaign"}
      >
        <Button icon="arrow_back" onClick={onBack}>
          Daftar campaign
        </Button>
        <Button icon="refresh" disabled={task.busy} onClick={refresh}>
          Muat ulang
        </Button>
      </Header>
      <Resource resource={detail}>
        {c && (
          <>
            <section className={card + " space-y-3"}>
              <div className="flex flex-wrap items-center gap-2">
                <ModeBadge mode={c.deliveryMode} />
                <Status value={c.status} />
                <SegmentBadge code={c.segment?.code} name={c.segment?.name} />
              </div>
              <h2 className="font-serif text-2xl font-bold">
                {promotionText(c)}
              </h2>
              <p className="text-sm whitespace-pre-wrap wrap-break-word">
                {c.offerDescription || "Tidak ada deskripsi penawaran."}
              </p>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <p className="text-on-surface-variant">Analysis run</p>
                  <b>
                    #{c.analysisRunId} · {c.analysisRun?.name || "—"}
                  </b>
                  <button
                    className="block mt-1 underline text-primary cursor-pointer"
                    onClick={() =>
                      onOpenAnalysis(c.analysisRunId, c.segment?.code)
                    }
                  >
                    Lihat analisis
                  </button>
                </div>
                <div>
                  <p className="text-on-surface-variant">Strategi</p>
                  <b>
                    {c.promotionStrategy?.strategyName ||
                      "Tanpa strategi master"}
                  </b>
                </div>
                <div>
                  <p className="text-on-surface-variant">Mulai – selesai</p>
                  <b>
                    {showDate(c.startDatetime)} – {showDate(c.endDatetime)}
                  </b>
                </div>
                <div>
                  <p className="text-on-surface-variant">Channel / pembuat</p>
                  <b>
                    {campaignChannels(c)
                      .map((ch) => CHANNELS[ch])
                      .join(" + ")}{" "}
                    · {c.creator?.name || "—"}
                  </b>
                </div>
              </div>
            </section>
            <SummaryStrip
              items={[
                {
                  icon: "groups",
                  label: "Target frozen",
                  value: formatCount(detail.data.targetCount),
                  hint: detail.data.targetFrozen ? "Dikunci" : "Belum dikunci",
                },
                {
                  icon: "science",
                  label: "Pelanggan disimulasikan",
                  value: formatCount(summary.data?.uniqueSimulatedTargets),
                  hint: "Pelanggan unik",
                },
                {
                  icon: "receipt_long",
                  label: "Delivery records",
                  value: formatCount(summary.data?.summary?.total),
                  hint: "Percobaan per channel",
                },
                {
                  icon: "send",
                  label: "Sent",
                  value: summary.data?.summary
                    ? formatCount(
                        Number(summary.data.summary.whatsapp?.sent || 0) +
                          Number(summary.data.summary.email?.sent || 0),
                      )
                    : "—",
                  hint: "Status log, bukan diterima/dibaca",
                },
              ]}
            />
            <section className={card + " space-y-3"}>
              <div className="flex flex-wrap justify-between gap-2">
                <h2 className="font-serif text-lg font-bold">
                  Eksekusi campaign
                </h2>
                {owner && (
                  <Button
                    icon="edit"
                    disabled={!allowed.edit || task.busy}
                    onClick={() => setEdit(true)}
                  >
                    Edit draft
                  </Button>
                )}
              </div>
              <p className="text-xs text-on-surface-variant">
                {c.deliveryMode === "simulation"
                  ? "Mode simulasi: bekukan target → buat log simulasi → jadwalkan sebelum mulai → start saat periode aktif → complete setelah akhir. Tidak ada pengiriman aktual."
                  : c.deliveryMode === "test"
                    ? "Mode test terkendali, tidak memakai lifecycle campaign pelanggan. Pengiriman diblokir sampai backend siap."
                    : "Mode live: draft dan freeze tersedia. Penjadwalan dan start diblokir sampai provider serta pengiriman aktual siap."}
              </p>
              {owner ? (
                <>
                  <div className="flex flex-wrap gap-2">
                    {groups.ready.length ? (
                      groups.ready.map(actionButton)
                    ) : (
                      <p className="text-xs text-on-surface-variant">
                        Belum ada aksi lifecycle yang dapat dijalankan.
                      </p>
                    )}
                  </div>
                  {groups.blocked.length > 0 && (
                    <details className="text-xs">
                      <summary className="cursor-pointer font-semibold text-primary">
                        Aksi belum tersedia ({groups.blocked.length})
                      </summary>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {groups.blocked.map(actionButton)}
                      </div>
                    </details>
                  )}
                </>
              ) : (
                <p className="text-xs font-semibold">
                  Staff memiliki akses baca saja.
                </p>
              )}
              {owner && c.status === "draft" && detail.data.targetFrozen && (
                <p className="text-xs font-semibold text-primary">
                  Target sudah dibekukan; untuk mengubah penawaran atau target,
                  buat campaign baru.
                </p>
              )}
              {c.status === "scheduled" && (
                <p className="text-xs text-on-surface-variant">
                  Mulai hanya pada periode yang ditentukan; scheduler (jika
                  aktif) dapat memperbarui status tanpa tombol. Muat ulang untuk
                  melihat status aktual.
                </p>
              )}
              {c.status === "active" && (
                <p className="text-xs text-on-surface-variant">
                  Selesaikan setelah waktu akhir atau tunggu scheduler; muat
                  ulang status.
                </p>
              )}
            </section>
            <Tabs
              value={tab}
              onChange={setTab}
              options={[
                ["overview", "Ringkasan"],
                ["targets", "Target frozen"],
                ["logs", "Delivery logs"],
                ["message", "Pesan & riwayat"],
              ]}
            />
            {tab === "overview" && (
              <>
                <Readiness resource={readiness} />
                <section className={card + " space-y-3"}>
                  <h2 className="font-serif text-lg font-bold">
                    Preview target terkini
                  </h2>
                  <Resource resource={preview}>
                    {preview.data && (
                      <>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          {[
                            ["Anggota segmen", preview.data.totalSegment],
                            ["Nonaktif", preview.data.inactive],
                            ["Tanpa kontak valid", preview.data.missingContact],
                            ["Eligible saat ini", preview.data.eligibleTargets],
                          ].map(([k, v]) => (
                            <div
                              key={k}
                              className="rounded-xl bg-surface-container-low p-3"
                            >
                              <p className="text-xs text-on-surface-variant">
                                {k}
                              </p>
                              <b className="block text-lg mt-1">
                                {formatCount(v)}
                              </b>
                            </div>
                          ))}
                        </div>
                        <p className="text-xs font-semibold">
                          {Object.entries(preview.data.channelCounts || {})
                            .map(
                              ([ch, total]) =>
                                CHANNELS[ch] + ": " + formatCount(total),
                            )
                            .join(" · ")}
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          {preview.data.note}
                        </p>
                      </>
                    )}
                  </Resource>
                </section>
                <section className={card + " space-y-3"}>
                  <h2 className="font-serif text-lg font-bold">
                    Ringkasan delivery
                  </h2>
                  <Resource resource={summary}>
                    {summary.data && (
                      <>
                        <Table
                          headers={[
                            "Channel",
                            "Total",
                            "Pending",
                            "Simulasi",
                            "Sent",
                            "Gagal",
                          ]}
                        >
                          {Object.entries(CHANNELS).map(([ch, name]) => (
                            <tr key={ch}>
                              <Cell>{name}</Cell>
                              {[
                                "total",
                                "pending",
                                "simulated",
                                "sent",
                                "failed",
                              ].map((k) => (
                                <Cell key={k}>
                                  {formatCount(summary.data.summary?.[ch]?.[k])}
                                </Cell>
                              ))}
                            </tr>
                          ))}
                        </Table>
                        <p className="text-xs text-on-surface-variant">
                          Satuan: percobaan per channel. Tidak mengukur voucher,
                          conversion atau ROI.
                        </p>
                      </>
                    )}
                  </Resource>
                </section>
              </>
            )}
            {(tab === "targets" || tab === "logs") && (
              <section className={card}>
                <CampaignRecords
                  key={tab}
                  id={id}
                  version={version}
                  tab={tab}
                />
              </section>
            )}
            {tab === "message" && (
              <>
                <section className={card + " space-y-4"}>
                  <h2 className="font-serif text-lg font-bold">
                    Konten pesan tersimpan
                  </h2>
                  {c.whatsappEnabled && (
                    <div className="rounded-2xl bg-[#e1ece5] p-4">
                      <b className="text-sm">WhatsApp</b>
                      <p className="text-sm whitespace-pre-wrap wrap-break-word mt-2">
                        {c.whatsappMessage || "—"}
                      </p>
                    </div>
                  )}
                  {c.emailEnabled && (
                    <div className="rounded-2xl bg-surface-container-low p-4">
                      <b className="text-xs text-primary">Email</b>
                      <p className="font-bold text-sm mt-2 wrap-break-word">
                        {c.emailSubject || "—"}
                      </p>
                      <p className="text-sm whitespace-pre-wrap wrap-break-word mt-2">
                        {c.emailBody || "—"}
                      </p>
                    </div>
                  )}
                </section>
                <section className={card + " space-y-3"}>
                  <h2 className="font-serif text-lg font-bold">
                    Riwayat lifecycle
                  </h2>
                  <Timeline c={c} />
                  <p className="text-xs text-on-surface-variant">
                    Transisi terakhir: {c.lastTransitionSource || "—"} ·{" "}
                    {c.lastTransitionReason || "—"}
                  </p>
                </section>
              </>
            )}
            {edit && (
              <CampaignForm
                campaign={c}
                onClose={() => setEdit(false)}
                onSaved={() => {
                  setEdit(false);
                  refresh();
                  onShowToast?.("Draft disimpan.", "check_circle");
                }}
              />
            )}
            {confirm && (
              <Dialog
                title={ACTIONS[confirm][0]}
                busy={task.busy}
                onClose={() => setConfirm(null)}
              >
                <div className="space-y-4">
                  <div className="flex gap-2 items-center">
                    <ModeBadge mode={c.deliveryMode} />
                    <b className="text-sm">{c.campaignName}</b>
                  </div>
                  <p className="text-sm">{ACTIONS[confirm][2]}</p>
                  {confirm === "freeze" && (
                    <p className="text-xs">
                      Preview eligible:{" "}
                      {formatCount(preview.data?.eligibleTargets)}; backend
                      memeriksa ulang saat submit.
                    </p>
                  )}
                  <ErrorNote error={task.error} />
                  {task.error && (
                    <p className="text-xs text-on-surface-variant">
                      Jika request timeout, tutup dan muat ulang sebelum mencoba
                      lagi untuk memeriksa perubahan di server.
                    </p>
                  )}
                  <div className="flex gap-2 justify-end">
                    <Button
                      disabled={task.busy}
                      onClick={() => setConfirm(null)}
                    >
                      Kembali
                    </Button>
                    <Button
                      primary
                      disabled={task.busy || !allowed[confirm]}
                      onClick={execute}
                    >
                      {task.busy ? "Memproses..." : "Konfirmasi"}
                    </Button>
                  </div>
                </div>
              </Dialog>
            )}
          </>
        )}
      </Resource>
    </div>
  );
}
