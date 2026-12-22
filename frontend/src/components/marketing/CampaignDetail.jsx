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
    "Konfirmasi pengiriman promo aktual otomatis saat periode dimulai. Hanya pelanggan dengan izin dan kontak unik yang masuk antrean.",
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

function CampaignRecords({ id, version, tab, owner, legacy = false }) {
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
    ...(logs ? { channel, status } : {}),
    ...sort,
  };

  const resource = useResource(
    ["campaign-records", id, version, tab, query],
    (signal) =>
      logs ? api.logs(id, query, signal) : api.targets(id, query, signal),
  );

  const records = resource.data?.[logs ? "logs" : "targets"] || [];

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
        ...(showTechnical ? [["Analysis ID", (r) => r.analysisRunId]] : []),
        ["Dikunci", (r) => showDate(r.created_at)],
      ];

  function exportRows() {
    task.run(async (signal) => {
      const rows = await collectPages(
        (page, limit, signal) =>
          logs
            ? api.logs(id, { ...query, page, limit }, signal)
            : api.targets(id, { ...query, page, limit }, signal),
        logs ? "logs" : "targets",
        signal,
      );

      if (!signal.aborted) {
        downloadCsv(
          "campaign-" +
            id +
            "-" +
            tab +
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
          {logs ? "Riwayat pengiriman" : "Daftar pelanggan sasaran"}
        </h2>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <Button icon="refresh" onClick={resource.reload}>
            Muat ulang
          </Button>

          <Button
            icon="download"
            disabled={task.busy || !resource.data?.pagination?.totalData}
            onClick={exportRows}
          >
            {task.busy ? "Mengekspor..." : "Ekspor CSV"}
          </Button>
        </div>
      </div>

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
            : "Belum ada target yang dikunci."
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
                  ...(showTechnical ? ["Analysis ID"] : []),
                  "Tanggal dikunci",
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
                  ...(showTechnical ? ["analysisRunId"] : []),
                  "created_at",
                ]
          }
          sort={sort}
          onSort={onSort}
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

                  {showTechnical && <Cell>#{r.analysisRunId}</Cell>}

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
}) {
  const [version, setVersion] = useState(0),
    [tab, setTab] = useState("overview"),
    [confirm, setConfirm] = useState(null),
    [edit, setEdit] = useState(false),
    [now, setNow] = useState(Date.now());

  const [summarySort, setSummarySort] = useState(null);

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

  // Explicit refresh avoids interrupting confirmations or editing.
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
                  ["overview", "Promo transaksi"],
                  ["delivery", "Pengiriman"],
                  ["targets", "Pelanggan sasaran"],
                  ["logs", "Riwayat pengiriman"],
                  ["message", "Pesan & riwayat"],
                ]}
              />

              <div className="flex flex-wrap items-center gap-2.5">
                <SegmentBadge code={c.segment?.code} name={c.segment?.name} />

                <Status value={c.status} />

                {c.deliveryMode !== "live" && (
                  <ModeBadge mode={c.deliveryMode} />
                )}
              </div>
            </div>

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

                <section className={card + " space-y-3"}>
                  <div className="flex flex-wrap justify-between gap-2">
                    <h2 className="text-lg font-bold">Aksi campaign</h2>
                  </div>

                  <p className="text-xs text-on-surface-variant">
                    {c.deliveryMode === "live"
                      ? "Pengiriman aktual berjalan otomatis sesuai jadwal. Status diterima provider belum berarti pesan terkirim."
                      : "Riwayat campaign pengujian lama. Tidak dapat dijalankan kembali melalui sistem client."}
                  </p>

                  {owner ? (
                    <>
                      <div className="flex flex-wrap gap-2">
                        {groups.ready.length ? (
                          groups.ready.map(actionButton)
                        ) : (
                          <p className="text-xs text-on-surface-variant">
                            Belum ada tindakan yang dapat dijalankan.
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
                      Aksi campaign hanya dapat dilakukan Owner.
                    </p>
                  )}

                  {owner &&
                    c.status === "draft" &&
                    detail.data.targetFrozen && (
                      <p className="text-xs font-semibold text-primary">
                        Target sudah dibekukan; untuk mengubah penawaran atau
                        target, buat campaign baru.
                      </p>
                    )}

                  {c.status === "scheduled" &&
                    c.deliveryMode === "live" &&
                    !c.liveAuthorizedAt && (
                      <p className="text-xs text-primary">
                        Campaign lama belum memiliki izin pengiriman aktual.
                        Batalkan dan buat campaign baru bila diperlukan.
                      </p>
                    )}

                  {c.status === "scheduled" && (
                    <p className="text-xs text-on-surface-variant">
                      Campaign dapat dimulai saat periode berlaku. Muat ulang
                      untuk melihat perubahan status otomatis.
                    </p>
                  )}

                  {c.status === "active" && (
                    <p className="text-xs text-on-surface-variant">
                      Campaign dapat diselesaikan setelah periode berakhir.
                    </p>
                  )}
                </section>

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
                                "Izin & kontak unik",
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
                            {Object.entries(preview.data.channelCounts || {})
                              .map(
                                ([ch, total]) =>
                                  CHANNELS[ch] + ": " + formatCount(total),
                              )
                              .join(" · ")}
                          </p>

                          <p className="text-xs text-on-surface-variant">
                            Izin dicek ulang sebelum pesan dikirim. Target promo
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
                  key={tab}
                  id={id}
                  version={version}
                  tab={tab}
                  legacy={c.deliveryMode !== "live"}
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
