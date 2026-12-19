import React, { useState, useEffect } from "react";
import { analysisApi } from "../api/analysis.js";
import { useResource } from "../hooks/useResource.js";
import {
  BASELINE,
  MODE_LABELS,
  analysisPayload,
  rollingStart,
  modeLabel,
  metricText,
  formatCount,
} from "../utils/analysisLogic.js";
import { todayWib, showDate } from "../utils/coreLogic.js";
import {
  Button,
  Header,
  Field,
  Dialog,
  ErrorNote,
  Resource,
  Table,
  Cell,
  Pagination,
  Status,
  useTask,
  card,
  input,
} from "../components/CoreUI.jsx";
import {
  useRunContext,
  RunState,
  SegmentDistribution,
  RfmStatistics,
} from "../components/analysis/AnalysisShared.jsx";

function RunForm({ task, onSubmit, onClose, model }) {
  const today = todayWib();
  const [form, setForm] = useState({
    mode: "operational",
    name: "",
    startDate: rollingStart(today),
    endDate: today,
    referenceDate: today,
  });
  const [validation, setValidation] = useState(null);
  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setValidation(null);
  };
  const dates =
    form.mode === "baseline"
      ? BASELINE
      : form.mode === "operational"
        ? {
            startDate: rollingStart(form.referenceDate),
            endDate: form.referenceDate,
            referenceDate: form.referenceDate,
          }
        : form;
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setValidation(null);
        try {
          onSubmit(analysisPayload(form, today));
        } catch (error) {
          setValidation(error);
        }
      }}
    >
      <div className="rounded-xl bg-surface-container-low p-3 text-xs space-y-1">
        <p className="font-bold">Model tetap: K-Means · K=4 · StandardScaler</p>
        <p>
          K-Means mengelompokkan pelanggan dengan artifact yang telah dilatih,
          bukan melatih ulang model. Backend memproses data transaksi completed,
          lalu menyimpan analysis run baru.
        </p>
      </div>
      <Field label="Mode analisis">
        <select
          className={input}
          value={form.mode}
          disabled={task.busy}
          onChange={(e) => set("mode", e.target.value)}
        >
          {Object.entries(MODE_LABELS)
            .filter(([key]) => key !== "legacy")
            .map(([key, label]) => (
              <option value={key} key={key}>
                {label}
              </option>
            ))}
        </select>
      </Field>
      <Field label="Nama analisis (opsional)">
        <input
          maxLength={150}
          value={form.name}
          disabled={task.busy}
          className={input}
          onChange={(e) => set("name", e.target.value)}
          placeholder="Kosongkan untuk nama otomatis"
        />
      </Field>
      {form.mode === "baseline" ? (
        <div className="bg-surface-container-low rounded-xl p-3 text-sm">
          <b>Periode baseline terkunci</b>
          <p>
            {BASELINE.startDate} – {BASELINE.endDate}
          </p>
          <p className="text-xs mt-1">
            Hanya historical_import yang completed. Membuat run baru, tidak
            mengubah baseline lama.
          </p>
        </div>
      ) : (
        <>
          {form.mode === "custom" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Tanggal mulai">
                <input
                  className={input}
                  type="date"
                  required
                  max={form.endDate || today}
                  disabled={task.busy}
                  value={form.startDate}
                  onChange={(e) => set("startDate", e.target.value)}
                />
              </Field>
              <Field label="Tanggal akhir">
                <input
                  className={input}
                  type="date"
                  required
                  min={form.startDate}
                  max={today}
                  value={form.endDate}
                  disabled={task.busy}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      endDate: e.target.value,
                      referenceDate: e.target.value,
                    }))
                  }
                />
              </Field>
            </div>
          )}
          <Field label="Tanggal referensi (WIB)">
            <input
              className={input}
              type="date"
              required
              max={today}
              min={form.mode === "custom" ? form.endDate : undefined}
              value={form.referenceDate}
              disabled={task.busy}
              onChange={(e) => set("referenceDate", e.target.value)}
            />
          </Field>
          <p className="text-xs text-on-surface-variant">
            {form.mode === "operational"
              ? "Rolling 36 bulan, termasuk tanggal referensi."
              : "Periode kustom tidak otomatis sebanding dengan baseline atau operational."}
          </p>
        </>
      )}
      <div className="text-xs font-semibold">
        Input: {dates.startDate || "—"} – {dates.endDate || "—"} · Referensi{" "}
        {dates.referenceDate || "—"}
      </div>
      <ErrorNote error={validation || task.error} />
      {task.error && (
        <p role="status" className="text-xs">
          Periksa riwayat terlebih dahulu sebelum mengirim ulang. Koneksi
          terputus tidak selalu membatalkan analisis di server.
        </p>
      )}
      {task.busy && (
        <p role="status" className="text-sm text-primary font-semibold">
          Memproses… tunggu respons backend. Tidak ada progress persentase
          buatan.
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button disabled={task.busy} onClick={onClose}>
          Tutup
        </Button>
        <Button
          primary
          type="submit"
          icon="play_arrow"
          disabled={task.busy || model.status !== "ready"}
        >
          {task.busy ? "Memproses…" : "Jalankan analisis"}
        </Button>
      </div>
      {model.status !== "ready" && (
        <div className="text-xs text-on-surface-variant">
          Model harus terverifikasi sebelum menjalankan analisis.{" "}
          <button
            type="button"
            className="underline text-primary"
            onClick={model.reload}
          >
            Cek ulang ML service
          </button>
        </div>
      )}
    </form>
  );
}
export default function RfmSegmentasiPage({
  user,
  selectedId,
  onSelectRun,
  onOpenDetail,
  onShowToast,
}) {
  const [page, setPage] = useState(1),
    [status, setStatus] = useState("all"),
    [mode, setMode] = useState("all"),
    [limit, setLimit] = useState(10),
    [modal, setModal] = useState(false),
    [compare, setCompare] = useState(false);
  const owner = user.role === "owner",
    task = useTask();
  const query = { page, limit, status, mode };
  const history = useResource(["analysis-history", query], (signal) =>
    analysisApi.list(query, signal),
  );
  const context = useRunContext(selectedId);
  const model = useResource("rfm-model-info", analysisApi.modelInfo);
  const { run, summary } = context;
  const rows = history.data?.analyses || [],
    p = history.data?.pagination;
  const pending = rows.some((r) =>
    ["pending", "processing"].includes(r.status),
  );
  useEffect(() => {
    if (p && page > Math.max(1, p.totalPages))
      setPage(Math.max(1, p.totalPages));
  }, [p, page]);
  useEffect(() => {
    if (!pending && !task.busy) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") history.reload();
    }, 6000);
    return () => clearInterval(timer);
  }, [pending, task.busy, history.reload]);
  const refresh = () => {
    history.reload();
    context.reload();
    model.reload();
  };
  const start = (body) =>
    task.run(async (signal) => {
      try {
        const result = await analysisApi.run(body);
        const created = result.data?.analysisRun;
        if (!created?.id || created.status !== "completed")
          throw new Error(
            "Respons run belum menyatakan completed. Periksa riwayat.",
          );
        if (signal.aborted) return;
        setModal(false);
        setMode("all");
        setStatus("all");
        setPage(1);
        onSelectRun(created.id);
        onShowToast(
          "Analysis run #" + created.id + " berhasil disimpan.",
          "check_circle",
        );
      } finally {
        if (!signal.aborted) {
          history.reload();
          context.reload();
        }
      }
    });
  return (
    <div className="space-y-6">
      <Header
        title="RFM & Segmentasi"
        description="Jalankan analisis, pilih riwayat, dan lihat distribusi pelanggan."
      >
        <Button icon="refresh" onClick={refresh}>
          Refresh
        </Button>
        <Button
          disabled={!run}
          onClick={() => onOpenDetail(run.id)}
          icon="troubleshoot"
        >
          Analysis Detail
        </Button>
        {owner && (
          <Button
            primary
            icon="play_arrow"
            disabled={task.busy}
            onClick={() => {
              task.clear();
              setModal(true);
            }}
          >
            Jalankan Analisis
          </Button>
        )}
      </Header>
      <div
        className={
          card + " !py-3 flex flex-wrap items-center justify-between gap-3"
        }
      >
        <div>
          <h2 className="font-semibold text-sm">K-Means · StandardScaler</h2>
          <p className="text-xs text-on-surface-variant mt-1">
            {model.status === "ready"
              ? model.data?.model_version +
                " · K=" +
                model.data?.k +
                " · scikit-learn " +
                model.data?.sklearn_version
              : model.status === "error"
                ? "ML service belum terverifikasi; riwayat tetap tersedia."
                : "Memeriksa model…"}
          </p>
        </div>
        <Button onClick={model.reload} icon="refresh">
          Cek model
        </Button>
      </div>
      <RunState context={context} />
      {context.complete && (
        <>
          <div
            className={
              card + " !py-4 flex flex-wrap items-center justify-between gap-3"
            }
          >
            <div>
              <div className="text-xs font-semibold text-primary">
                Analysis #{run.id} · {modeLabel(run)}
              </div>
              <h2 className="text-lg font-bold mt-1">{run.name}</h2>
              <p className="text-xs text-on-surface-variant mt-1">
                {run.startDate} – {run.endDate} · Referensi {run.referenceDate}
              </p>
            </div>
            <Status value={run.status} />
          </div>
          <Resource resource={summary}>
            {summary.data && (
              <>
                <SegmentDistribution
                  rows={summary.data.segmentDistribution}
                  total={summary.data.analysis.totalCustomers}
                  onSegment={(code) => onOpenDetail(run.id, code)}
                />
                <RfmStatistics statistics={summary.data.rfmStatistics} />
              </>
            )}
          </Resource>
        </>
      )}
      <div className={card + " space-y-4"}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl font-bold">
              Riwayat Analysis Run
            </h2>
            <p className="text-xs text-on-surface-variant mt-1">
              Pilih run untuk melihat hasil segmentasi atau buka detail
              evaluasinya.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              aria-pressed={compare}
              onClick={() => setCompare((v) => !v)}
            >
              {compare ? "Sembunyikan metrik" : "Bandingkan metrik"}
            </Button>
            <Button onClick={() => onSelectRun(null)}>
              Run completed terbaru
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 items-end gap-3">
          <Field label="Status">
            <select
              className={input}
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              {["all", "pending", "processing", "completed", "failed"].map(
                (s) => (
                  <option key={s} value={s}>
                    {
                      {
                        all: "Semua",
                        pending: "Menunggu",
                        processing: "Diproses",
                        completed: "Selesai",
                        failed: "Gagal",
                      }[s]
                    }
                  </option>
                ),
              )}
            </select>
          </Field>
          <Field label="Mode">
            <select
              className={input}
              value={mode}
              onChange={(e) => {
                setMode(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">Semua</option>
              {Object.entries(MODE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Baris per halaman">
            <select
              className={input}
              value={limit}
              onChange={(e) => {
                setLimit(+e.target.value);
                setPage(1);
              }}
            >
              {[10, 20, 50, 100].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </Field>
        </div>
        {compare && (
          <p className="text-xs text-on-surface-variant">
            Bandingkan metrik hanya pada data dan periode yang sebanding; bukan
            akurasi klasifikasi.
          </p>
        )}
        <Resource resource={history} empty={!rows.length}>
          <Table
            headers={[
              "Run / mode",
              "Periode & referensi",
              "Pelanggan",
              ...(compare ? ["Silhouette", "DB Index", "CH Score"] : []),
              "Status",
              "Aksi",
            ]}
          >
            {rows.map((r) => (
              <tr
                key={r.id}
                className={
                  String(context.id) === String(r.id)
                    ? "bg-primary-fixed/30"
                    : "hover:bg-surface-container-low"
                }
              >
                <Cell>
                  <div className="font-bold text-primary">
                    #{r.id} · {r.name}
                  </div>
                  <div className="text-on-surface-variant">
                    {modeLabel(r)} · {showDate(r.created_at)}
                  </div>
                </Cell>
                <Cell>
                  {r.startDate} – {r.endDate}
                  <p className="text-on-surface-variant">{r.referenceDate}</p>
                </Cell>
                <Cell>{formatCount(r.totalCustomers)}</Cell>
                {compare && (
                  <>
                    <Cell>{metricText(r.silhouetteScore, 4)}</Cell>
                    <Cell>{metricText(r.daviesBouldinIndex, 4)}</Cell>
                    <Cell>{metricText(r.calinskiHarabaszScore, 2)}</Cell>
                  </>
                )}
                <Cell>
                  <Status value={r.status} />
                </Cell>
                <Cell>
                  <div className="flex gap-1">
                    <Button onClick={() => onSelectRun(r.id)}>Pilih</Button>
                    <Button onClick={() => onOpenDetail(r.id)}>Detail</Button>
                  </div>
                </Cell>
              </tr>
            ))}
          </Table>
        </Resource>
        <Pagination p={p} page={page} onChange={setPage} />
      </div>
      {modal && (
        <Dialog
          title="Jalankan Analisis RFM & K-Means"
          busy={task.busy}
          onClose={() => setModal(false)}
        >
          <RunForm
            task={task}
            onSubmit={start}
            onClose={() => setModal(false)}
            model={model}
          />
        </Dialog>
      )}
    </div>
  );
}
