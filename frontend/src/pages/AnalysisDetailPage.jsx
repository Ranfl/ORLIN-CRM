import React, { useEffect, useState } from "react";
import { analysisApi } from "../api/analysis.js";
import { useResource, useDebounced } from "../hooks/useResource.js";
import {
  SEGMENTS,
  analysisCustomerColumns,
  formatCount,
  metricText,
  modeLabel,
} from "../utils/analysisLogic.js";
import {
  active,
  money,
  downloadCsv,
  collectPages,
} from "../utils/coreLogic.js";
import {
  Button,
  Header,
  Resource,
  Table,
  Cell,
  Field,
  Search,
  Pagination,
  Status,
  Tabs,
  Dialog,
  ErrorNote,
  useTask,
  card,
  input,
} from "../components/CoreUI.jsx";
import {
  useRunContext,
  RunState,
  RunMetadata,
  Metrics,
} from "../components/analysis/AnalysisShared.jsx";
import {
  ScatterPlot,
  ClusterProfiles,
  ModelInformation,
} from "../components/analysis/AnalysisCharts.jsx";
import CRMInsight from "../components/analysis/CRMInsight.jsx";

function CustomerResult({ run, customerId, onClose }) {
  const detail = useResource(
    ["analysis-customer", run.id, customerId],
    (signal) => analysisApi.customer(run.id, customerId, signal),
  );
  const d = detail.data,
    r = d?.rfm,
    c = d?.clustering,
    s = c?.segment;
  const meta = SEGMENTS.find((m) => m.code === s?.code);
  return (
    <Dialog
      title={"Detail RFM pelanggan · Run #" + run.id}
      wide
      onClose={onClose}
    >
      <Resource resource={detail}>
        {d && (
          <div className="space-y-4">
            <div className="flex justify-between gap-2">
              <div>
                <h3 className="font-serif text-xl font-bold">
                  {d.customer?.name}
                </h3>
                <p className="text-xs text-on-surface-variant">
                  {d.customer?.customerCode} · Referensi {run.referenceDate}
                </p>
              </div>
              <Status value={active(d.customer) ? "active" : "inactive"} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                ["Recency", formatCount(r?.recency) + " hari"],
                ["Frequency", formatCount(r?.frequency) + " kunjungan"],
                ["Monetary", money(r?.monetary)],
              ].map(([label, value]) => (
                <div
                  className="rounded-xl bg-surface-container-low p-3"
                  key={label}
                >
                  <p className="text-xs text-on-surface-variant">{label}</p>
                  <b className="font-serif text-xl break-words">{value}</b>
                </div>
              ))}
            </div>
            <p className="text-xs">
              Transaksi terakhir: {r?.lastTransactionDate || "—"}
            </p>
            <div className="rounded-2xl bg-surface-container-low p-4 space-y-2">
              <p className="font-bold" style={{ color: meta?.color }}>
                Cluster {c?.clusterNumber ?? "—"} · {s?.name || s?.code || "—"}
              </p>
              <p className="text-sm">{s?.description}</p>
              <p className="text-xs">
                Silhouette individu: <b>{metricText(c?.silhouetteValue)}</b> ·
                Bukan jarak centroid atau persentase akurasi.
              </p>
              <p className="text-xs">
                Tujuan CRM: {s?.defaultObjective || meta?.objective || "—"}
              </p>
              <p className="text-sm">{meta?.recommendation}</p>
            </div>
            <p className="text-xs text-on-surface-variant">
              Status administratif adalah status pelanggan saat ini. Nilai RFM
              dan cluster berasal dari analysis run terpilih.
            </p>
          </div>
        )}
      </Resource>
    </Dialog>
  );
}
function CustomerResults({ run, segment, setSegment, onShowToast }) {
  const [keyword, setKeyword] = useState(""),
    [page, setPage] = useState(1),
    [limit, setLimit] = useState(20),
    [customerId, setCustomerId] = useState(null);
  const exporting = useTask();
  const term = useDebounced(keyword);
  const query = { search: term, segment, page, limit };
  const resource = useResource(
    ["analysis-customers", run.id, query],
    (signal) => analysisApi.customers(run.id, query, signal),
  );
  const rows = resource.data?.customers || [],
    p = resource.data?.pagination;
  useEffect(() => {
    setPage(1);
  }, [segment]);
  useEffect(() => {
    if (p && page > Math.max(1, p.totalPages))
      setPage(Math.max(1, p.totalPages));
  }, [p, page]);
  const exportRows = () =>
    exporting.run(async (signal) => {
      const all = await collectPages(
        (page, limit, s) =>
          analysisApi.customers(
            run.id,
            { page, limit, search: term, segment },
            s,
          ),
        "customers",
        signal,
        5000,
      );
      if (signal.aborted) return;
      if (!all.length)
        throw new Error("Tidak ada pelanggan sesuai filter untuk diekspor.");
      downloadCsv(
        "orlin-rfm-run-" + run.id + "-" + segment + ".csv",
        analysisCustomerColumns(run),
        all,
      );
      onShowToast(
        formatCount(all.length) + " hasil RFM diekspor.",
        "check_circle",
      );
    });
  return (
    <div className={card + " space-y-4"}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-bold">
            Dataset Hasil RFM & Clustering
          </h2>
          <p className="text-xs text-on-surface-variant">
            Run #{run.id} · {run.referenceDate} · urutan Monetary tertinggi
            sesuai backend.
          </p>
        </div>
        <div className="flex gap-2">
          <Button icon="refresh" onClick={resource.reload}>
            Refresh
          </Button>
          <Button
            icon="download"
            disabled={
              exporting.busy ||
              term !== keyword ||
              resource.status !== "ready" ||
              !rows.length
            }
            onClick={exportRows}
          >
            {exporting.busy ? "Mengekspor…" : "Ekspor CSV"}
          </Button>
        </div>
      </div>
      <ErrorNote error={exporting.error} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={segment}
          onChange={(v) => {
            setSegment(v);
            setPage(1);
          }}
          options={[
            ["all", "Semua"],
            ...SEGMENTS.map((s) => [s.code, s.label]),
          ]}
        />
        <Search
          value={keyword}
          onChange={(v) => {
            setKeyword(v);
            setPage(1);
          }}
          placeholder="Cari kode atau nama pelanggan"
        />
      </div>
      <Resource
        resource={resource}
        empty={!rows.length}
        message="Tidak ada pelanggan pada filter ini."
      >
        <Table
          headers={[
            "Pelanggan",
            "R (hari)",
            "F (kunjungan)",
            "M (Rp)",
            "Cluster",
            "Segmen",
            "Silhouette individu",
            "Aksi",
          ]}
        >
          {rows.map((row) => (
            <tr key={row.id} className="hover:bg-surface-container-low">
              <Cell>
                <b>{row.customer?.name}</b>
                <p className="text-on-surface-variant">
                  {row.customer?.customerCode}
                </p>
              </Cell>
              <Cell>{formatCount(row.rfmResult?.recency)}</Cell>
              <Cell>{formatCount(row.rfmResult?.frequency)}</Cell>
              <Cell className="font-bold text-primary">
                {money(row.rfmResult?.monetary)}
              </Cell>
              <Cell>{row.clusterNumber ?? "—"}</Cell>
              <Cell>
                <span
                  className="font-semibold"
                  style={{
                    color: SEGMENTS.find((m) => m.code === row.segment?.code)
                      ?.color,
                  }}
                >
                  {row.segment?.name || row.segment?.code}
                </span>
              </Cell>
              <Cell>{metricText(row.silhouetteValue, 4)}</Cell>
              <Cell>
                <Button
                  icon="visibility"
                  onClick={() =>
                    setCustomerId(row.customerId ?? row.customer?.id)
                  }
                >
                  Detail
                </Button>
              </Cell>
            </tr>
          ))}
        </Table>
      </Resource>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        Baris per halaman{" "}
        <select
          className="border border-outline-variant/30 rounded-lg p-1"
          aria-label="Baris per halaman"
          value={limit}
          onChange={(e) => {
            setLimit(+e.target.value);
            setPage(1);
          }}
        >
          {[10, 20, 50, 100].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </div>
      <Pagination p={p} page={page} onChange={setPage} />
      <p className="text-xs text-on-surface-variant">
        CSV memuat seluruh pelanggan sesuai filter, bukan hanya halaman yang
        terlihat. Kontak WA/email tidak disertakan dalam ekspor hasil penelitian
        ini.
      </p>
      {customerId != null && (
        <CustomerResult
          key={customerId}
          run={run}
          customerId={customerId}
          onClose={() => setCustomerId(null)}
        />
      )}
    </div>
  );
}

function DetailWorkspace({
  run,
  summary,
  user,
  initialSegment,
  initialTab,
  onShowToast,
  onNotificationsChanged,
  onOpenStrategy,
}) {
  const [tab, setTab] = useState(
    initialTab || (initialSegment ? "customers" : "overview"),
  );
  const [segment, setSegment] = useState(initialSegment || "all");
  return (
    <div className="space-y-5">
      <div
        className={
          card + " !py-3 flex flex-wrap items-center justify-between gap-2"
        }
      >
        <div>
          <b>
            #{run.id} · {run.name}
          </b>
          <p className="text-xs text-on-surface-variant">
            {modeLabel(run)} · Referensi {run.referenceDate}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <Status value={run.status} />
          <Button
            icon="auto_awesome"
            onClick={() =>
              onOpenStrategy(run.id, segment === "all" ? null : segment)
            }
          >
            {segment === "all"
              ? "Strategi promosi"
              : "Strategi " +
                (SEGMENTS.find((s) => s.code === segment)?.label || segment)}
          </Button>
        </div>
      </div>
      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          ["overview", "Evaluasi & metadata"],
          ["customers", "Hasil pelanggan"],
          ["visualization", "Visualisasi & profil"],
          ["model", "Model & centroid"],
          ["insights", "CRM Insight"],
        ]}
      />
      {tab === "overview" && (
        <>
          <Resource resource={summary}>
            {summary.data && <Metrics metrics={summary.data.metrics} />}
          </Resource>
          <RunMetadata run={run} showIdentity={false} />
        </>
      )}
      {tab === "customers" && (
        <CustomerResults
          run={run}
          segment={segment}
          setSegment={setSegment}
          onShowToast={onShowToast}
        />
      )}
      {tab === "visualization" && (
        <>
          <ScatterPlot run={run} />
          <ClusterProfiles run={run} />
        </>
      )}
      {tab === "model" && <ModelInformation run={run} />}
      {tab === "insights" && (
        <CRMInsight
          run={run}
          user={user}
          onShowToast={onShowToast}
          onNotificationsChanged={onNotificationsChanged}
        />
      )}
    </div>
  );
}
export default function AnalysisDetailPage({
  user,
  selectedId,
  initialSegment,
  initialTab,
  onOpenHistory,
  onShowToast,
  onNotificationsChanged,
  onOpenStrategy,
}) {
  const context = useRunContext(selectedId);
  return (
    <div className="space-y-6">
      <Header
        title="Analysis Detail"
        description="Periksa kualitas clustering, data pelanggan, model dan insight per run."
      >
        <Button icon="arrow_back" onClick={() => onOpenHistory(context.id)}>
          RFM & Segmentasi
        </Button>
        <Button icon="refresh" onClick={context.reload}>
          Refresh Run
        </Button>
      </Header>
      <RunState context={context} />
      {context.complete && (
        <DetailWorkspace
          key={
            String(context.id) +
            ":" +
            (initialSegment || "all") +
            ":" +
            (initialTab || "overview")
          }
          run={context.run}
          summary={context.summary}
          user={user}
          initialSegment={initialSegment}
          initialTab={initialTab}
          onShowToast={onShowToast}
          onNotificationsChanged={onNotificationsChanged}
          onOpenStrategy={onOpenStrategy}
        />
      )}
    </div>
  );
}
