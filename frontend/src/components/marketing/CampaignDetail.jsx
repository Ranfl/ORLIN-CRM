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
import CheckoutApproval from "./CheckoutApproval.jsx";
import CampaignWorkflow from "./CampaignWorkflow.jsx";
import { campaignWorkflow } from "../../utils/campaignWorkflow.js";
import {
  operationalActionPolicy,
  campaignActionGroups,
  CHANNELS,
  LOG_STATES,
  maskRecipient,
  promotionText,
  campaignChannels,
} from "../../utils/marketingLogic.js";
import { nextSort, sortRows } from "../../utils/tableSorting.js";
import { formatCount, validRunId } from "../../utils/analysisLogic.js";
import { showDate, collectPages, downloadCsv } from "../../utils/coreLogic.js";

const ACTIONS = {
  freeze: [
    "Kunci target",
    "lock",
    "Target dibentuk dari pelanggan aktif dengan kontak valid. Setelah dikunci, draft dan target tidak dapat diubah. Persetujuan menerima pesan tetap perlu diverifikasi.",
  ],
  schedule: [
    "Jadwalkan",
    "event",
    "Konfirmasi pengiriman promo aktual. Jika waktu mulai sudah tiba, scheduler memproses campaign setelah konfirmasi. Hanya pelanggan dengan izin dan kontak unik yang masuk antrean.",
  ],
  start: [
    "Mulai campaign",
    "play_arrow",
    "Mulai campaign dalam periode WIB yang ditetapkan setelah kesiapan pengiriman terverifikasi.",
  ],
  complete: [
    "Selesaikan campaign",
    "check_circle",
    "Tutup campaign setelah mencapai waktu akhir. Tidak mengubah riwayat pengiriman atau mencatat penggunaan voucher.",
  ],
  cancel: [
    "Batalkan campaign",
    "cancel",
    "Batalkan campaign dan pertahankan target serta log untuk audit. Campaign tidak dapat dibuka kembali. Pesan yang sudah diterima provider tidak dapat ditarik.",
  ],
};

function CampaignRecords({ id, version, tab, owner, legacy = false, freezeAction }) {
  const [page, setPage] = useState(1),
    [channel, setChannel] = useState("all"),
    [status, setStatus] = useState("all");

  const task = useTask(),
    logs = tab === "logs";
  const [technical, setTechnical] = useState(false);
  const [sort, setSort] = useState({ sortBy: "id", sortDirection: "asc" });

  const onSort = (key) => {
    setSort((old) => nextSort(old, key));
    setPage(1);
  };

  const showTechnical = owner && technical;
  const query = {
    page,
    limit: 20,
    ...(logs ? { channel, status } : { view: "auto" }),
    ...sort,
  };

  const resource = useResource(
    ["campaign-records", id, version, tab, query],
    (signal) =>
      logs ? api.logs(id, query, signal) : api.targets(id, query, signal),
    {pollMs:logs?10000:0},
  );

  const records = resource.data?.[logs ? "logs" : "targets"] || [];
  const targetMode = logs ? null : resource.data?.targetMode;
  const candidatePreview = targetMode === "preview";
  const showDeliveryStatus = !logs && !legacy && !!targetMode;
  const readyChannels = row => (row.deliveryChannels || []).map(ch => CHANNELS[ch] || ch).join(", ") || "Belum siap";

  const columns = logs
    ? [
        ["Kode pelanggan", (r) => r.customer?.customerCode],
        ["Nama", (r) => r.customer?.name],
        ["Cara pengiriman", (r) => CHANNELS[r.channel] || r.channel],
        ["Penerima (disamarkan)", (r) => maskRecipient(r.recipient)],
        ["Status", (r) => LOG_STATES[r.status] || r.status],
        ["Percobaan", (r) => r.attemptNumber],
        ...(showTechnical
          ? [["Provider message ID", (r) => r.providerMessageId]]
          : []),
        ["Waktu pengiriman", (r) => showDate(r.sentAt)],
        ["Dibuat", (r) => showDate(r.created_at)],
      ]
    : [
        ["Kode pelanggan", (r) => r.customer?.customerCode],
        ["Nama", (r) => r.customer?.name],
        [
          "Status saat ini",
          (r) =>
            r.customer ? (r.customer.isActive ? "Aktif" : "Nonaktif") : "—",
        ],
        ...(showDeliveryStatus ? [["Pengiriman", readyChannels]] : []),
        ...(showTechnical ? [["Analysis ID", (r) => r.analysisRunId]] : []),
        ...(!candidatePreview ? [["Dikunci", (r) => showDate(r.created_at)]] : []),
      ];

  function exportRows() {
    task.run(async (signal) => {
      const rows = await collectPages(
        async (page, limit, signal) => {
          if (logs) return api.logs(id, { ...query, page, limit }, signal);
          const result = await api.targets(id, { ...query, page, limit }, signal);
          if (result.targetMode !== targetMode) throw new Error("Status target berubah saat ekspor. Muat ulang.");
          return candidatePreview
            ? {...result, targets: result.targets.map(row => ({...row, id: row.customerId}))}
            : result;
        },
        logs ? "logs" : "targets",
        signal,
      );

      if (!signal.aborted) {
        downloadCsv(
          "campaign-" +
            id +
            "-" +
            (candidatePreview ? "calon-target" : tab) +
            (showTechnical ? "-teknis" : "") +
            ".csv",
          columns,
          rows,
        );
      }
    });
  }

  return (
    <div className="space-y-4">
      {/* Judul dan tombol aksi */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">
          {logs ? "Riwayat pengiriman" : candidatePreview ? "Calon pelanggan sasaran" : "Daftar pelanggan sasaran"}
        </h2>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <Button icon="refresh" onClick={() => { setPage(1); resource.reload(); }}>
            Muat ulang
          </Button>

          <Button
            icon="download"
            disabled={task.busy || !resource.data?.pagination?.totalData}
            onClick={exportRows}
          >
            {task.busy ? "Mengekspor..." : "Ekspor CSV"}
          </Button>
          {!logs && candidatePreview && freezeAction}
        </div>
      </div>

      {candidatePreview && (
        <p className="text-sm text-on-surface-variant">
          {formatCount(resource.data?.pagination?.totalData)} calon pelanggan · belum dikunci. Periksa daftar sebelum mengunci target.
        </p>
      )}


      {/* Filter riwayat pengiriman */}
      {logs && (
        <div className="flex flex-wrap items-center gap-2">
          <select
            className={input + " w-auto!"}
            aria-label="Cara pengiriman"
            value={channel}
            onChange={(e) => {
              setChannel(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">Semua cara pengiriman</option>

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

            {Object.entries(LOG_STATES)
              .filter(([key]) => legacy || key !== "simulated")
              .map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
          </select>
        </div>
      )}

      <ErrorNote error={task.error} />

      {owner && (
        <label className="inline-flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={technical}
            onChange={(e) => {
              setTechnical(e.target.checked);

              if (!e.target.checked && sort.sortBy === "analysisRunId") {
                setSort({ sortBy: "id", sortDirection: "asc" });
                setPage(1);
              }
            }}
          />
          Tampilkan detail teknis (termasuk CSV)
        </label>
      )}

      <Resource
        resource={resource}
        empty={!records.length}
        message={
          logs
            ? "Belum ada riwayat pengiriman sesuai filter."
            : candidatePreview ? "Tidak ada calon pelanggan yang sesuai." : "Belum ada target yang dikunci."
        }
      >
        <Table
          headers={
            logs
              ? [
                  "Pelanggan",
                  "Cara pengiriman / penerima",
                  "Status",
                  "Percobaan",
                  "Waktu dikirim",
                  "Catatan",
                ]
              : [
                  "Kode",
                  "Nama",
                  "Status saat ini",
                  ...(showDeliveryStatus ? ["Pengiriman"] : []),
                  ...(showTechnical ? ["Analysis ID"] : []),
                  ...(!candidatePreview ? ["Tanggal dikunci"] : []),
                ]
          }
          sortKeys={
            logs
              ? [
                  "customerName",
                  "channel",
                  "status",
                  "attemptNumber",
                  "sentAt",
                  "errorMessage",
                ]
              : [
                  "customerCode",
                  "customerName",
                  "customerStatus",
                  ...(showDeliveryStatus ? [null] : []),
                  ...(showTechnical ? ["analysisRunId"] : []),
                  ...(!candidatePreview ? ["created_at"] : []),
                ]
          }
          sort={sort}
          onSort={onSort}
        >
          {records.map((r) => (
            <tr key={candidatePreview ? r.customerId : r.id} className="hover:bg-surface-container-low/50">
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
                    <Status value={r.status} />
                  </Cell>

                  <Cell>{r.attemptNumber}</Cell>

                  <Cell>
                    {showTechnical && (
                      <div className="max-w-44 break-all">
                        {r.providerMessageId || "—"}
                      </div>
                    )}

                    <div>Dikirim: {showDate(r.sentAt)}</div>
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
                    {r.customer ? (
                      <Status
                        value={r.customer.isActive ? "active" : "inactive"}
                      />
                    ) : (
                      "—"
                    )}
                  </Cell>

                  {showDeliveryStatus && (
                    <Cell>
                      <span className={r.deliveryChannels?.length ? "text-emerald-700 font-semibold" : "text-on-surface-variant"}>
                        {readyChannels(r)}
                      </span>
                    </Cell>
                  )}
                  {showTechnical && <Cell>#{r.analysisRunId}</Cell>}

                  {!candidatePreview && <Cell>{showDate(r.created_at)}</Cell>}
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

function CampaignInfo({ c, onOpenAnalysis }) {
  const hasAnalysis = !!validRunId(c.analysisRunId) && !!onOpenAnalysis;

  return (
    <section className={card + " space-y-4 min-w-0"}>
      <h2 className="text-lg font-bold">Informasi campaign</h2>

      <div>
        <p className="text-xs font-semibold text-on-surface-variant">
          Penawaran
        </p>

        <p className="mt-1 text-xl font-bold text-primary wrap-break-word">
          {promotionText(c) || "—"}
        </p>

        {c.offerDescription && (
          <p className="mt-2 text-sm whitespace-pre-wrap wrap-break-word">
            {c.offerDescription}
          </p>
        )}
      </div>

      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 border-t border-outline-variant/20 pt-4 text-sm">
        {[
          ["Mulai", showDate(c.startDatetime)],
          ["Berakhir", showDate(c.endDatetime)],
          ["Strategi promosi", c.promotionStrategy?.strategyName || "—"],
          [
            "Cara pengiriman",
            campaignChannels(c)
              .map((ch) => CHANNELS[ch])
              .join(" + ") || "—",
          ],
          ["Kode campaign", c.campaignCode || "—"],
          ["Dibuat oleh", c.creator?.name || "—"],
        ].map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-on-surface-variant">{label}</dt>

            <dd className="mt-1 font-semibold wrap-break-word">{value}</dd>
          </div>
        ))}

        <div className="min-w-0 sm:col-span-2">
          <dt className="text-xs text-on-surface-variant">Hasil segmentasi</dt>

          <dd className="mt-1 font-semibold wrap-break-word">
            {c.analysisRun?.name || "Analisis pelanggan"}
          </dd>

          {hasAnalysis && (
            <button
              type="button"
              className="mt-2 text-sm font-semibold text-primary hover:underline cursor-pointer"
              onClick={() => onOpenAnalysis(c.analysisRunId, c.segment?.code)}
            >
              Lihat hasil segmentasi <span aria-hidden="true">→</span>
            </button>
          )}
        </div>
      </dl>
    </section>
  );
}

function Timeline({ c, owner }) {
  const events = [
    ["Dibuat", c.created_at],
    ["Target dikunci", c.targetsFrozenAt],
    ["Simulasi selesai", c.simulatedAt],
    ["Dijadwalkan", c.scheduledAt],
    ["Dimulai", c.startedAt],
    ["Selesai", c.completedAt],
    ["Dibatalkan", c.cancelledAt],
  ].filter(([, date]) => date);

  return (
    <section className={card + " space-y-4 min-w-0"}>
      <h2 className="text-lg font-bold">Riwayat campaign</h2>

      {events.length ? (
        <ol className="divide-y divide-outline-variant/20">
          {events.map(([label, date]) => (
            <li
              key={label}
              className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
            >
              <span className="inline-flex items-center gap-2 font-semibold">
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-primary text-lg"
                >
                  check_circle
                </span>

                {label}
              </span>

              <span className="text-on-surface-variant tabular-nums">
                {showDate(date)}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-on-surface-variant">Belum ada riwayat.</p>
      )}

      {owner && (
        <details className="text-xs border-t border-outline-variant/20 pt-3">
          <summary className="cursor-pointer font-semibold text-primary">
            Detail teknis riwayat
          </summary>

          <p className="mt-2 wrap-break-word">
            Sumber: {c.lastTransitionSource || "—"}
          </p>

          <p className="mt-1 wrap-break-word">
            Alasan: {c.lastTransitionReason || "—"}
          </p>
        </details>
      )}
    </section>
  );
}

export default function CampaignDetail({
  id,
  user,
  onBack,
  onShowToast,
  onNotificationsChanged,
  onOpenAnalysis,
  onOpenCustomers,
}) {
  const [version, setVersion] = useState(0),
    [tab, setTab] = useState("overview"),
    [confirm, setConfirm] = useState(null),
    [edit, setEdit] = useState(false),
    [now, setNow] = useState(Date.now());

  const [summarySort, setSummarySort] = useState(null);

  const detail = useResource(["campaign", id, version], (signal) =>
    api.campaign(id, signal),
    {pollMs:10000},
  );

  const readiness = useResource(["campaign-ready", id, version], (signal) =>
    api.readiness(id, signal),
    {pollMs:10000},
  );

  const preview = useResource(["campaign-preview", id, version], (signal) =>
    api.preview(id, signal),
  );

  const summary = useResource(["campaign-summary", id, version], (signal) =>
    api.summary(id, signal),
    {pollMs:10000},
  );

  const task = useTask(),
    c = detail.data?.campaign;
  const owner = user.role === "owner";

  const allowed = operationalActionPolicy(
    detail.data,
    preview.data,
    readiness.data,
    summary.data,
    owner,
    now,
  );

  const summaryRows = sortRows(
    Object.entries(CHANNELS).map(([ch, name]) => ({
      ch,
      name,
      ...summary.data?.summary?.[ch],
    })),
    summarySort,
    {
      name: (r) => r.name,
      ...Object.fromEntries(
        [
          "total",
          "pending",
          "sending",
          "accepted",
          "sent",
          "delivered",
          "failed",
          "unknown",
          "skipped",
          "simulated",
        ].map((key) => [key, { type: "number", get: (r) => r[key] }]),
      ),
    },
  );

  const groups =
    c?.deliveryMode === "live"
      ? campaignActionGroups("live", allowed)
      : {
          ready: allowed.cancel ? ["cancel"] : [],
          blocked: [],
        };

  const workflow = campaignWorkflow({
    detail: detail.data,
    preview: preview.data,
    readiness: readiness.data,
    summary: summary.data,
    allowed,
    now,
  });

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

  // Background polling retains the displayed data during refresh.
  // Backend scheduler is authoritative.
  function execute() {
    const action = confirm;

    if (!allowed[action]) return;

    task.run(async (signal) => {
      if (action === "freeze") {
        await api.freeze(id);
      } else {
        await api.transition(id, action);
      }

      if (signal.aborted) return;

      setConfirm(null);
      refresh();
      onNotificationsChanged?.();

      onShowToast?.(
        "Aksi campaign berhasil. Status dimuat ulang.",
        "check_circle",
      );
    });
  }

  return (
    <div className="space-y-5">
      <Header
        title={c?.campaignName || "Detail Campaign"}
        description={c ? "Detail campaign" : undefined}
      >
        <Button icon="arrow_back" onClick={onBack}>
          Daftar campaign
        </Button>

        <Button icon="refresh" disabled={task.busy} onClick={refresh}>
          Muat ulang
        </Button>

        {owner && c && allowed.edit && (
          <Button
            icon="edit"
            primary
            disabled={task.busy}
            onClick={() => setEdit(true)}
          >
            Edit draft
          </Button>
        )}
      </Header>

      <Resource
        resource={detail}
        empty={!c}
        message="Detail campaign tidak ditemukan. Muat ulang atau kembali ke daftar campaign."
      >
        {c && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/25 pb-3">
              <Tabs
                value={tab}
                onChange={setTab}
                options={[
                  ["overview", "Ringkasan"],
                  ["delivery", "Pengiriman"],
                  ["targets", "Pelanggan sasaran"],
                  ["logs", "Riwayat pengiriman"],
                  ["message", "Pesan & riwayat"],
                ]}
              />

              <div className="flex flex-wrap items-center gap-2.5">
                <SegmentBadge code={c.segment?.code} name={c.segment?.name} />

                <Status value={c.status} />
                {c.deletedAt&&<span className="rounded-full bg-surface-container-high px-2.5 py-1 text-xs font-semibold">Arsip</span>}

                {c.deliveryMode !== "live" && (
                  <ModeBadge mode={c.deliveryMode} />
                )}
              </div>
            </div>

            {(tab === "overview" || tab === "delivery") && (
              <CampaignWorkflow
                workflow={workflow}
                owner={owner}
                compact={tab === "overview"}
                onOpenDelivery={() => setTab("delivery")}
                onOpenTargets={() => setTab("targets")}
                onOpenCustomers={onOpenCustomers}
                actions={groups.ready.filter(a=>a!=="start"&&a!=="complete").map(actionButton)}
              />
            )}

            {tab === "overview" && (
              <CheckoutApproval
                campaign={c}
                owner={owner}
                usage={detail.data.checkoutUsage}
                onChanged={refresh}
                onShowToast={onShowToast}
              >
                <CampaignInfo c={c} onOpenAnalysis={onOpenAnalysis} />
              </CheckoutApproval>
            )}

            {tab === "delivery" && (
              <>
                <SummaryStrip
                  items={[
                    {
                      icon: "groups",
                      label: "Target dikunci",
                      value: formatCount(detail.data.targetCount),
                      hint: detail.data.targetFrozen ? "Dikunci" : "",
                    },
                    {
                      icon: "schedule",
                      label: "Menunggu pengiriman",
                      value: summary.data?.summary
                        ? formatCount(
                            Number(
                              summary.data.summary.whatsapp?.pending || 0,
                            ) +
                              Number(summary.data.summary.email?.pending || 0),
                          )
                        : "—",
                    },
                    {
                      icon: "receipt_long",
                      label: "Catatan pengiriman",
                      value: formatCount(summary.data?.summary?.total),
                      hint: "",
                    },
                    {
                      icon: "send",
                      label: "Diterima provider",
                      value: summary.data?.summary
                        ? formatCount(
                            Number(
                              summary.data.summary.whatsapp?.accepted || 0,
                            ) +
                              Number(summary.data.summary.email?.accepted || 0),
                          )
                        : "—",
                      hint: "Menunggu konfirmasi status",
                    },
                  ]}
                />

                <div className="grid gap-5 xl:grid-cols-2 items-start">
                  <section className={card + " space-y-4 min-w-0"}>
                    <h2 className="text-lg font-bold">
                      Perkiraan target saat ini
                    </h2>

                    <Resource resource={preview}>
                      {preview.data && (
                        <>
                          <div className="grid grid-cols-2 gap-4">
                            {[
                              [
                                "Pelanggan dalam segmen",
                                preview.data.totalSegment,
                              ],
                              ["Nonaktif", preview.data.inactive],
                              [
                                "Tanpa kontak valid",
                                preview.data.missingContact,
                              ],
                              ["Target valid", preview.data.eligibleTargets],
                              [
                                "Memenuhi syarat pesan",
                                preview.data.consentedTargets,
                              ],
                            ].map(([k, v]) => (
                              <div
                                key={k}
                                className="border-b border-outline-variant/20 pb-3 min-w-0"
                              >
                                <p className="text-xs text-on-surface-variant">
                                  {k}
                                </p>

                                <b className="block text-xl mt-1 tabular-nums">
                                  {formatCount(v)}
                                </b>
                              </div>
                            ))}
                          </div>

                          <p className="text-xs font-semibold">
                            Kontak valid:{" "}
                            {Object.entries(preview.data.channelCounts || {})
                              .map(
                                ([ch, total]) =>
                                  CHANNELS[ch] + ": " + formatCount(total),
                              )
                              .join(" · ")}
                          </p>
                          <p className="text-xs font-semibold">
                            Memenuhi syarat pesan:{" "}
                            {Object.entries(
                              preview.data.consentedChannelCounts || {},
                            )
                              .map(
                                ([ch, total]) =>
                                  CHANNELS[ch] + ": " + formatCount(total),
                              )
                              .join(" · ")}
                          </p>

                          <p className="text-xs text-on-surface-variant">
                            Kelayakan penerima diperiksa kembali saat pengiriman. Target promo
                            transaksi tetap terpisah.
                          </p>
                        </>
                      )}
                    </Resource>
                  </section>

                  <Readiness resource={readiness} owner={owner} />
                </div>

                <section className={card + " space-y-3"}>
                  <h2 className="text-lg font-bold">Ringkasan pengiriman</h2>

                  <Resource resource={summary}>
                    {summary.data && (
                      <Table
                        headers={[
                          "Cara pengiriman",
                          "Total",
                          "Menunggu",
                          "Diproses",
                          "Diterima provider",
                          "Terkirim",
                          "Diterima",
                          "Gagal",
                          "Perlu diperiksa",
                          "Dilewati",
                          ...(c.deliveryMode !== "live"
                            ? ["Simulasi lama"]
                            : []),
                        ]}
                        sortKeys={[
                          "name",
                          "total",
                          "pending",
                          "sending",
                          "accepted",
                          "sent",
                          "delivered",
                          "failed",
                          "unknown",
                          "skipped",
                          ...(c.deliveryMode !== "live" ? ["simulated"] : []),
                        ]}
                        sort={summarySort}
                        onSort={(key) =>
                          setSummarySort((old) => nextSort(old, key))
                        }
                      >
                        {summaryRows.map((row) => (
                          <tr key={row.ch}>
                            <Cell>{row.name}</Cell>

                            {[
                              "total",
                              "pending",
                              "sending",
                              "accepted",
                              "sent",
                              "delivered",
                              "failed",
                              "unknown",
                              "skipped",
                              ...(c.deliveryMode !== "live"
                                ? ["simulated"]
                                : []),
                            ].map((k) => (
                              <Cell key={k}>{formatCount(row[k])}</Cell>
                            ))}
                          </tr>
                        ))}
                      </Table>
                    )}
                  </Resource>
                </section>
              </>
            )}

            {(tab === "targets" || tab === "logs") && (
              <section className={card}>
                <CampaignRecords
                  owner={owner}
                  key={tab + ":" + (tab === "targets" ? detail.data.targetFrozen : "")}
                  id={id}
                  version={version}
                  tab={tab}
                  legacy={c.deliveryMode !== "live"}
                  freezeAction={tab === "targets" && owner && allowed.freeze ? actionButton("freeze") : null}
                />
              </section>
            )}

            {tab === "message" && (
              <div className="grid gap-5 xl:grid-cols-2 items-start">
                <section className={card + " space-y-4 min-w-0"}>
                  <h2 className="text-lg font-bold">Pesan campaign</h2>

                  {c.whatsappEnabled && (
                    <div className="rounded-xl border border-outline-variant/25 p-4">
                      <h3 className="text-sm font-bold">WhatsApp</h3>

                      <p className="text-sm whitespace-pre-wrap wrap-break-word mt-2">
                        {c.whatsappMessage || "Belum ada pesan."}
                      </p>
                      {c.policyVersion===2&&c.promotionType!=="none"&&<p className="mt-2 text-sm font-semibold">{promotionText(c)} · Maksimal {c.checkoutOffer?.maxUsesPerCustomer}x per pelanggan</p>}
                      {c.voucherCode&&<p className="mt-2 text-sm font-semibold">Kode voucher: {c.voucherCode}</p>}
                    </div>
                  )}

                  {c.emailEnabled && (
                    <div className="rounded-xl border border-outline-variant/25 p-4">
                      <h3 className="text-sm font-bold">Email</h3>

                      <p className="font-semibold text-sm mt-2 wrap-break-word">
                        {c.emailSubject || "—"}
                      </p>

                      <p className="text-sm whitespace-pre-wrap wrap-break-word mt-2">
                        {c.emailBody || "Belum ada pesan."}
                      </p>
                      {c.emailImageKey&&<img src={"/api/public/campaign-images/"+c.emailImageKey} className="mt-3 max-h-72 max-w-full rounded-xl object-contain" alt="Foto email campaign"/>}
                      {c.policyVersion===2&&c.promotionType!=="none"&&<p className="mt-2 text-sm font-semibold">{promotionText(c)} · Maksimal {c.checkoutOffer?.maxUsesPerCustomer}x per pelanggan</p>}
                      {c.voucherCode&&<p className="mt-2 text-sm font-semibold">Kode voucher: {c.voucherCode}</p>}
                    </div>
                  )}

                  {!c.whatsappEnabled && !c.emailEnabled && (
                    <p className="text-sm text-on-surface-variant">
                      Belum ada cara pengiriman yang dipilih.
                    </p>
                  )}
                </section>

                <Timeline c={c} owner={owner} />
              </div>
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
                      Perkiraan target memenuhi syarat:{" "}
                      {formatCount(preview.data?.eligibleTargets)}; sistem
                      memeriksa kembali saat konfirmasi.
                    </p>
                  )}

                  <ErrorNote error={task.error} />

                  {task.error && (
                    <p className="text-xs text-on-surface-variant">
                      Jika koneksi terputus, tutup dan muat ulang sebelum
                      mencoba lagi untuk memeriksa status terakhir.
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
