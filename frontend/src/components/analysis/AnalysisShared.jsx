import React, { useEffect } from "react";
import { analysisApi } from "../../api/analysis.js";
import { useResource } from "../../hooks/useResource.js";
import { card, Button, Kpi, Resource, Status } from "../CoreUI.jsx";
import {
  SEGMENTS,
  orderedSegments,
  modeLabel,
  metricText,
  percentText,
  formatCount,
} from "../../utils/analysisLogic.js";
import { money, showDate } from "../../utils/coreLogic.js";

export function useRunContext(selectedId) {
  const latest = useResource(
    "latest-completed-analysis",
    (signal) =>
      analysisApi.list(
        { page: 1, limit: 1, status: "completed", mode: "all" },
        signal,
      ),
    { enabled: !selectedId },
  );
  const id = selectedId || latest.data?.analyses?.[0]?.id || null;
  const detail = useResource(
    ["selected-run", id],
    (signal) => analysisApi.detail(id, signal),
    { enabled: !!id },
  );
  const run = detail.data?.analysisRun;
  const complete = run?.status === "completed";
  const summary = useResource(
    ["selected-summary", id],
    (signal) => analysisApi.summary(id, signal),
    { enabled: complete },
  );
  const pending = run?.status === "pending" || run?.status === "processing";
  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") detail.reload();
    }, 6000);
    return () => clearInterval(timer);
  }, [pending, detail.reload]);
  return {
    id,
    latest,
    detail,
    run,
    summary,
    complete,
    reload: () => {
      latest.reload();
      detail.reload();
      summary.reload();
    },
  };
}
export function RunState({ context }) {
  const { id, latest, detail, run } = context;
  if (!id)
    return (
      <Resource
        resource={latest}
        empty={!latest.data?.analyses?.length}
        message="Belum ada analysis run completed. Owner dapat menjalankan analisis dari halaman RFM."
      />
    );
  if (detail.status !== "ready") return <Resource resource={detail} />;
  if (!run) return <div className={card}>Analysis run tidak tersedia.</div>;
  if (run.status === "completed") return null;
  return (
    <div className={card + " space-y-3"}>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-serif text-xl font-bold">
          #{run.id} · {run.name}
        </h2>
        <Status value={run.status} />
      </div>
      <p className="text-sm text-on-surface-variant">
        {modeLabel(run)} · {run.startDate} – {run.endDate} · Referensi{" "}
        {run.referenceDate}
      </p>
      {run.status === "failed" ? (
        <p
          role="alert"
          className="rounded-xl bg-red-50 text-red-800 p-3 text-sm"
        >
          {run.errorMessage ||
            "Analisis tidak berhasil. Periksa konfigurasi dan riwayat sebelum membuat run baru."}
        </p>
      ) : (
        <p role="status" className="text-sm">
          Menunggu hasil backend. Status diperiksa setiap 6 detik saat halaman
          terlihat.
        </p>
      )}
      <Button onClick={context.reload} icon="refresh">
        Muat ulang status
      </Button>
    </div>
  );
}
export function RunMetadata({ run, showIdentity = true }) {
  return (
    <div className={card + " space-y-3"}>
      {showIdentity ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-primary">
              ANALYSIS #{run.id} · {modeLabel(run)}
            </div>
            <h2 className="text-lg font-bold mt-1 break-words">{run.name}</h2>
          </div>
          <Status value={run.status} />
        </div>
      ) : (
        <h2 className="text-lg font-bold">Metadata analisis</h2>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        {[
          ["Periode transaksi", run.startDate + " – " + run.endDate],
          ["Tanggal referensi", run.referenceDate],
          [
            "Model / preprocessing",
            run.modelVersion + " · " + run.preprocessing,
          ],
          ["Eksekusi", showDate(run.created_at)],
          ["Jumlah input transaksi", formatCount(run.inputTransactionCount)],
          ["K model", formatCount(run.kValue)],
          ["Pelanggan dianalisis", formatCount(run.totalCustomers)],
          ["Selesai", showDate(run.completedAt)],
        ].map(([label, value]) => (
          <div key={label}>
            <p className="text-on-surface-variant mb-1">{label}</p>
            <b className="break-words">{value}</b>
          </div>
        ))}
      </div>
      <p className="rounded-xl bg-surface-container-low text-xs text-on-surface-variant p-3">
        {run.comparabilityNote ||
          "Gunakan konteks periode analisis ketika menafsirkan hasil."}
      </p>
      <details className="text-xs">
        <summary className="font-semibold text-primary cursor-pointer">
          Identitas data & artifact
        </summary>
        <dl className="mt-2 space-y-2">
          <dt>Input SHA-256</dt>
          <dd className="font-mono break-all">
            {run.inputSha256 || "Belum tercatat"}
          </dd>
          <dt>Artifact SHA-256</dt>
          <dd className="font-mono break-all">
            {run.artifactSha256 || "Belum tercatat"}
          </dd>
        </dl>
      </details>
    </div>
  );
}
export function Metrics({ metrics }) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Kpi
          label="Silhouette Score"
          value={metricText(metrics?.silhouetteScore)}
          hint="Rentang −1 sampai 1 · lebih tinggi lebih baik"
          icon="analytics"
        />
        <Kpi
          label="Davies-Bouldin Index"
          value={metricText(metrics?.daviesBouldinIndex)}
          hint="Lebih rendah lebih baik"
          icon="scatter_plot"
        />
        <Kpi
          label="Calinski-Harabasz Score"
          value={metricText(metrics?.calinskiHarabaszScore)}
          hint="Lebih tinggi lebih baik pada data sebanding"
          icon="query_stats"
        />
      </div>
      <p className="text-xs text-on-surface-variant">
        Metrik kualitas cluster, bukan akurasi klasifikasi. Tanda — berarti
        metrik tidak tersedia/tidak dapat dihitung.
      </p>
    </div>
  );
}
export function SegmentDistribution({ rows, total, onSegment }) {
  const segments = orderedSegments(rows);
  const sum = segments.reduce((n, s) => n + Number(s.total), 0);
  let offset = 0;
  return (
    <div className={card + " space-y-4"}>
      <div>
        <h2 className="font-serif text-lg font-bold">
          Distribusi Segmen Pelanggan
        </h2>
        <p className="text-xs text-on-surface-variant">
          Kelas bisnis sesuai mapping cluster model K-Means.
        </p>
      </div>
      <div className="flex flex-col lg:flex-row gap-5 items-center">
        <div className="relative w-[190px] h-[190px] shrink-0">
          <svg
            viewBox="0 0 120 120"
            role="img"
            aria-label={"Distribusi " + formatCount(total) + " pelanggan"}
            className="w-full h-full"
          >
            <circle
              cx="60"
              cy="60"
              r="42"
              fill="none"
              stroke="#eee5dd"
              strokeWidth="15"
            />
            {segments.map((s) => {
              const pct = sum ? (100 * Number(s.total)) / sum : 0,
                start = offset;
              offset += pct;
              return pct > 0 ? (
                <circle
                  key={s.code}
                  cx="60"
                  cy="60"
                  r="42"
                  pathLength="100"
                  fill="none"
                  stroke={s.color}
                  strokeWidth="15"
                  strokeDasharray={pct + " " + (100 - pct)}
                  strokeDashoffset={-start}
                  transform="rotate(-90 60 60)"
                >
                  <title>
                    {s.label}: {s.total} ({percentText(s.percentage)})
                  </title>
                </circle>
              ) : null;
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <b className="font-serif text-3xl">{formatCount(total)}</b>
            <span className="text-xs text-on-surface-variant">pelanggan</span>
          </div>
        </div>
        <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
          {segments.map((s) => (
            <div
              key={s.code}
              className="rounded-2xl bg-surface-container-low p-3.5 min-w-0"
            >
              <div className="flex items-center gap-2 justify-between">
                <b className="text-xs flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ background: s.color }}
                  />
                  {s.label}
                </b>
                <b className="text-xs">{percentText(s.percentage)}</b>
              </div>
              <p className="mt-1 font-serif font-bold text-xl">
                {formatCount(s.total)}
              </p>
              <p className="text-[11px] text-on-surface-variant mt-1">
                {s.objective}
              </p>
              {onSegment && (
                <button
                  type="button"
                  onClick={() => onSegment(s.code)}
                  className="text-xs text-primary font-bold mt-2 hover:underline"
                >
                  Lihat pelanggan →
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
export function RfmStatistics({ statistics }) {
  return (
    <div className={card + " space-y-4"}>
      <div>
        <h2 className="font-serif text-lg font-bold">Statistik RFM</h2>
        <p className="text-xs text-on-surface-variant">
          Dihitung dari pelanggan yang memiliki transaksi dalam analysis run
          ini.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {[
          [
            "Recency",
            "Hari sejak transaksi terakhir",
            statistics?.recency,
            (v) => metricText(v, 2),
            "hari",
          ],
          [
            "Frequency",
            "Jumlah kunjungan tercatat",
            statistics?.frequency,
            (v) => metricText(v, 2),
            "kunjungan",
          ],
          [
            "Monetary",
            "Total pengeluaran pelanggan",
            statistics?.monetary,
            money,
            "",
          ],
        ].map(([title, desc, s, fmt, unit]) => (
          <div className="rounded-2xl bg-surface-container-low p-4" key={title}>
            <p className="text-xs font-semibold text-primary">{title}</p>
            <p className="font-serif text-xl font-bold mt-1 break-words">
              {fmt(s?.average)} {unit}
            </p>
            <p className="text-[11px] text-on-surface-variant">
              {desc} · rata-rata
            </p>
            <div className="mt-3 flex flex-wrap gap-3 text-xs">
              <span>
                Min <b>{fmt(s?.min)}</b>
              </span>
              <span>
                Max <b>{fmt(s?.max)}</b>
              </span>
            </div>
            {title === "Frequency" && (
              <p className="mt-2 text-xs">
                Total kunjungan: <b>{formatCount(s?.totalVisits)}</b>
              </p>
            )}
            {title === "Monetary" && (
              <p className="mt-2 text-xs">
                Total: <b>{money(s?.total)}</b>
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
