import React, { useState } from "react";
import { reportApi } from "../api/intelligence.js";
import { analysisApi } from "../api/analysis.js";
import { useResource } from "../hooks/useResource.js";
import {
  Header,
  Button,
  Field,
  Resource,
  Tabs,
  ErrorNote,
  card,
  input,
} from "../components/CoreUI.jsx";
import {
  reportQuery,
  periodLabel,
  addDays,
} from "../utils/intelligenceLogic.js";
import {
  reportSections,
  reportCsvRows,
  REPORT_CSV_COLUMNS,
} from "../utils/reportLogic.js";
import { todayWib, downloadCsv, showDate } from "../utils/coreLogic.js";
import ReportContent from "../components/reporting/ReportContent.jsx";
const tabs = [
  ["overview", "Overview"],
  ["transactions", "Transaksi"],
  ["segmentation", "Segmentasi RFM"],
  ["campaigns", "Campaign"],
  ["summary", "Laporan lengkap"],
];
const defaultFilters = () => ({
  startDate: "",
  endDate: "",
  analysisRunId: "",
});
const printCSS = `
/* Keep the two-column overview/metadata tables aligned across report sections. */
@media screen {
 .report-print .report-table-metrics table {table-layout:fixed}
 .report-print .report-table-metrics th:first-child {width:62%}
}

@media print {
 @page {size: A4 landscape;margin: 12mm}
 body:has(.report-print) {background:white!important;color:#222!important}
 body:has(.report-print) #root > div {display:block!important;min-height:0!important}
 body:has(.report-print) #root > div > :not(:has(.report-print)) {display:none!important}
 body:has(.report-print) #root > div > div:has(.report-print) {padding:0!important;display:block!important;min-height:0!important}
 body:has(.report-print) header, .report-no-print {display:none!important}
 body:has(.report-print) main {padding:0!important;max-width:none!important;width:100%!important}
 .report-print {color:#222!important;overflow:visible!important;font-size:10pt}
 .report-print .report-table,.report-print .report-table > div,.report-print .report-expand {overflow:visible!important;max-height:none!important}
 .report-print table{width:100%!important;min-width:0!important;table-layout:auto}
 .report-print td,.report-print th{padding:4px!important;font-size:8pt;overflow-wrap:anywhere}
 .report-print thead{display:table-header-group}
 .report-print tr{break-inside:avoid}
 .report-print h2,.report-print h3{break-after:avoid}
 .report-print .report-section{box-shadow:none!important;border:1px solid #ddd!important;padding:10px!important;margin-bottom:10px!important}
 .report-print *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}
`;
export default function LaporanPage({ onNavigate, onShowToast }) {
  const [tab, setTab] = useState("overview"),
    [form, setForm] = useState(defaultFilters),
    [applied, setApplied] = useState(defaultFilters),
    [runPage, setRunPage] = useState(1),
    [error, setError] = useState("");
  const hasRun = ["segmentation", "summary"].includes(tab),
    hasDates = tab !== "segmentation";
  const runs = useResource(
    ["report-analysis-runs", runPage],
    (s) =>
      analysisApi.list(
        { page: runPage, limit: 20, status: "completed", mode: "all" },
        s,
      ),
    { enabled: hasRun },
  );
  let query = null,
    queryError = "";
  try {
    query = reportQuery(applied, tab);
  } catch (e) {
    queryError = e.message;
  }
  const resource = useResource(
    ["report", tab, query],
    (s) => reportApi[tab](query, s),
    { enabled: !!query },
  );
  const data = resource.data;
  const choices = runs.data?.analyses || [];
  const displayChoices =
    form.analysisRunId &&
    !choices.some((r) => String(r.id) === form.analysisRunId)
      ? [
          { id: form.analysisRunId, name: "Analysis #" + form.analysisRunId },
          ...choices,
        ]
      : choices;
  const resolvedAnalysis =
    tab === "summary"
      ? data?.segmentation?.analysis
      : tab === "segmentation"
        ? data?.analysis
        : null;
  function update(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
    setError("");
  }
  function selectTab(v) {
    setTab(v);
    setError("");
  }
  function apply(e) {
    e.preventDefault();
    try {
      reportQuery(form, tab);
      setApplied({ ...form });
      resource.reload();
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  function preset(days) {
    const end = todayWib();
    setForm((f) => ({
      ...f,
      startDate: days ? addDays(end, 1 - days) : "",
      endDate: days ? end : "",
    }));
    setError("");
  }
  function csv() {
    if (!data) return;
    downloadCsv(
      "orlin-" + tab + "-" + todayWib() + ".csv",
      REPORT_CSV_COLUMNS,
      reportCsvRows(reportSections(tab, data)),
    );
    onShowToast("CSV laporan disiapkan.", "check_circle");
  }
  const changed =
    (hasDates &&
      (form.startDate !== applied.startDate ||
        form.endDate !== applied.endDate)) ||
    (hasRun && form.analysisRunId !== applied.analysisRunId);
  return (
    <div className="report-print space-y-5">
      <style>{printCSS}</style>
      <div className="report-no-print">
        <Header
          title="Laporan & Analitik"
          description="Laporan pendapatan, transaksi, segmentasi RFM dan campaign dari backend."
        >
          <Button icon="download" disabled={!data} onClick={csv}>
            Export CSV
          </Button>
          <Button
            icon="print"
            primary
            disabled={!data}
            onClick={() => window.print()}
          >
            Cetak / Simpan PDF
          </Button>
        </Header>
      </div>
      <div className={card + " report-no-print space-y-4"}>
        <Tabs value={tab} onChange={selectTab} options={tabs} />
        <form onSubmit={apply} className="space-y-4">
          {hasDates && (
            <>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => preset(null)}>Seluruh data</Button>
                <Button onClick={() => preset(30)}>30 hari</Button>
                <Button onClick={() => preset(90)}>90 hari</Button>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="Tanggal mulai (WIB)">
                  <input
                    type="date"
                    className={input}
                    value={form.startDate}
                    onChange={(e) => update("startDate", e.target.value)}
                    max={tab === "campaigns" ? undefined : todayWib()}
                  />
                </Field>
                <Field label="Tanggal akhir (WIB)">
                  <input
                    type="date"
                    className={input}
                    value={form.endDate}
                    onChange={(e) => update("endDate", e.target.value)}
                    max={tab === "campaigns" ? undefined : todayWib()}
                  />
                </Field>
              </div>
              <p className="text-xs text-on-surface-variant">
                Kosong = rentang berdasarkan data yang tersedia.{" "}
                {tab === "campaigns"
                  ? "Periode campaign dapat mencakup masa depan."
                  : "Periode transaksi completed tidak boleh di masa depan."}
              </p>
            </>
          )}
          {hasRun && (
            <div className="space-y-2">
              <Field label="Analysis run (completed)">
                <select
                  className={input}
                  value={form.analysisRunId}
                  onChange={(e) => update("analysisRunId", e.target.value)}
                >
                  <option value="">
                    Default backend (operational / baseline)
                  </option>
                  {displayChoices.map((r) => (
                    <option key={r.id} value={r.id}>
                      #{r.id} · {r.name} · {r.referenceDate || "—"}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="flex gap-2 items-center text-xs">
                <Button
                  disabled={runPage <= 1}
                  onClick={() => setRunPage((p) => p - 1)}
                >
                  Sebelumnya
                </Button>
                <span>
                  {runPage} /{" "}
                  {Math.max(1, runs.data?.pagination?.totalPages || 1)}
                </span>
                <Button
                  disabled={
                    runPage >=
                    Math.max(1, runs.data?.pagination?.totalPages || 1)
                  }
                  onClick={() => setRunPage((p) => p + 1)}
                >
                  Selanjutnya
                </Button>
              </div>
              {runs.status === "error" && <Resource resource={runs} />}
              <p className="text-xs text-on-surface-variant">
                Snapshot segmentasi independen dari filter tanggal
                transaksi/campaign.
              </p>
            </div>
          )}
          <ErrorNote error={error || queryError} />
          <div className="flex flex-wrap justify-between items-center gap-2">
            <p className="text-xs text-on-surface-variant">
              {changed
                ? "Filter belum diterapkan. Ekspor mengikuti laporan yang sedang tampil."
                : "Filter aktif sesuai laporan."}
            </p>
            <div className="flex gap-2">
              <Button
                onClick={() => {
                  const f = defaultFilters();
                  setForm(f);
                  setApplied(f);
                  setError("");
                  resource.reload();
                }}
              >
                Reset
              </Button>
              <Button type="submit" primary icon="filter_alt">
                Terapkan
              </Button>
            </div>
          </div>
        </form>
      </div>
      {resource.status === "ready" && data && (
        <div className="rounded-2xl bg-espresso-card p-5 text-white report-section">
          <h2 className="font-serif text-xl font-bold">
            ORLIN Salon · {tabs.find((t) => t[0] === tab)?.[1]}
          </h2>
          <div className="text-xs mt-2 space-y-1">
            {tab === "summary" ? (
              <>
                <p>Transaksi: {periodLabel(data.periods?.transactions)}</p>
                <p>Campaign: {periodLabel(data.periods?.campaigns)}</p>
              </>
            ) : (
              tab !== "segmentation" && (
                <p>Periode: {periodLabel(data.period)}</p>
              )
            )}
            {hasRun && (
              <p>
                Analysis run:{" "}
                {resolvedAnalysis
                  ? "#" +
                    resolvedAnalysis.id +
                    " · referensi " +
                    resolvedAnalysis.referenceDate
                  : "Tidak tersedia"}
              </p>
            )}
            <p>Dibuka: {showDate(new Date())}</p>
          </div>
          {resolvedAnalysis && (
            <div className="report-no-print mt-2">
              <Button
                icon="analytics"
                onClick={() =>
                  onNavigate("analysis-detail", false, resolvedAnalysis.id)
                }
              >
                Lihat detail analisis
              </Button>
            </div>
          )}
        </div>
      )}
      <Resource resource={resource}>
        {data && <ReportContent tab={tab} data={data} />}
      </Resource>
    </div>
  );
}
