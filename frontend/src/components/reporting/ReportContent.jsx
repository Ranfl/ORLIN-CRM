import React from "react";
import { Kpi, Button, Table, Cell, card } from "../CoreUI.jsx";
import {
  money,
  numberText,
  showDate,
  downloadCsv,
  todayWib,
} from "../../utils/coreLogic.js";
import { percentText, SEGMENTS } from "../../utils/analysisLogic.js";
import { campaignTotals } from "../../utils/intelligenceLogic.js";
import { reportSections } from "../../utils/reportLogic.js";
const format = (row, c) => {
  const value = row[c.key],
    kind = c.key === "value" ? row.format || c.format : c.format;
  if (value == null || value === "") return "—";
  if (kind === "money") return money(value);
  if (kind === "number") return numberText(value);
  if (kind === "percent") return percentText(value);
  if (kind === "date") return showDate(value);
  if (kind === "boolean")
    return value === true ? "Ya" : value === false ? "Belum" : "—";
  return String(value);
};
function ReportSection({ section: s, index }) {
  const columns = s.columns;
  return (
    <section className={card + " report-section space-y-3"}>
      <div className="flex justify-between flex-wrap items-start gap-3">
        <div>
          <h3 className="font-serif text-lg font-bold">{s.title}</h3>
          <p className="text-xs text-on-surface-variant mt-1">{s.scope}</p>
        </div>
        <div className="report-no-print">
          <Button
            icon="download"
            onClick={() =>
              downloadCsv(
                "orlin-" + index + "-" + todayWib() + ".csv",
                [
                  ["Cakupan", () => s.scope],
                  ...columns.map((c) => [
                    c.label,
                    (r) =>
                      c.format === "date" ? showDate(r[c.key]) : r[c.key],
                  ]),
                ],
                s.rows,
              )
            }
            disabled={!s.rows.length}
          >
            CSV tabel
          </Button>
        </div>
      </div>
      {s.rows.length ? (
        <div
          className={
            "report-table" +
            (columns.length === 2 ? " report-table-metrics" : "")
          }
        >
          <Table headers={columns.map((c) => c.label)}>
            {s.rows.map((r, i) => (
              <tr key={i} className="hover:bg-surface-container-low/50">
                {columns.map((c) => (
                  <Cell
                    key={c.key}
                    className="align-top break-words [overflow-wrap:anywhere] tabular-nums"
                  >
                    {format(r, c)}
                  </Cell>
                ))}
              </tr>
            ))}
          </Table>
        </div>
      ) : (
        <p className="text-sm text-on-surface-variant py-3">
          Tidak ada data pada cakupan ini.
        </p>
      )}
    </section>
  );
}
function RevenueTrend({ rows }) {
  if (!rows?.length) return null;
  const max = Math.max(1, ...rows.map((r) => Number(r.revenue) || 0));
  return (
    <section className={card + " space-y-3 report-section"}>
      <div>
        <h3 className="font-serif text-lg font-bold">
          Tren pendapatan bulanan
        </h3>
        <p className="text-xs text-on-surface-variant">
          Transaksi completed dalam periode laporan; bulan tanpa transaksi
          ditampilkan nol.
        </p>
      </div>
      <div className="max-h-[440px] overflow-y-auto report-expand space-y-2">
        {rows.map((r) => (
          <div key={r.month} className="flex gap-2 items-center text-xs">
            <span className="w-16 shrink-0">{r.month}</span>
            <div className="flex-1 h-3 bg-surface-container-low rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full"
                style={{
                  width:
                    (Math.max(0, Number(r.revenue) || 0) / max) * 100 + "%",
                }}
              />
            </div>
            <span className="w-32 sm:w-40 text-right break-words">
              {money(r.revenue)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
function SegmentChart({ data }) {
  if (!data?.analysis || !data.distribution?.length) return null;
  return (
    <section className={card + " space-y-3 report-section"}>
      <h3 className="font-serif text-lg font-bold">
        Komposisi segmen · run #{data.analysis.id}
      </h3>
      <div className="h-6 rounded-full overflow-hidden flex bg-surface-container-low">
        {data.distribution.map((r) => (
          <div
            key={r.code}
            style={{
              width: (Number(r.percentage) || 0) + "%",
              background:
                SEGMENTS.find((s) => s.code === r.code)?.color || "#88736a",
            }}
            title={r.name + " " + percentText(r.percentage)}
          />
        ))}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {data.distribution.map((r) => (
          <div key={r.code}>
            <p className="text-xs">{r.name}</p>
            <b className="font-serif text-xl">{numberText(r.total)}</b>
            <span className="ml-2 text-xs">{percentText(r.percentage)}</span>
          </div>
        ))}
      </div>
      <p className="text-xs text-on-surface-variant">
        Snapshot analisis, bukan perkiraan kondisi pelanggan hari ini.
      </p>
    </section>
  );
}
export default function ReportContent({ tab, data }) {
  const overview = ["summary", "overview"].includes(tab) ? data.overview : null;
  const tx =
    tab === "summary"
      ? data.transactions
      : tab === "transactions"
        ? data
        : null;
  const seg =
    tab === "summary"
      ? data.segmentation
      : tab === "segmentation"
        ? data
        : null;
  const campaigns = ["summary", "campaigns"].includes(tab)
    ? data.campaigns
    : null;
  const totals = campaigns && campaignTotals(campaigns);
  return (
    <div className="space-y-4">
      {overview && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 report-section">
          <Kpi
            label="Pendapatan completed"
            value={money(overview.totalRevenueExact ?? overview.totalRevenue)}
            icon="payments"
          />
          <Kpi
            label="Transaksi completed"
            value={numberText(overview.totalTransactions)}
            icon="receipt_long"
          />
          <Kpi
            label="Pelanggan unik periode"
            value={numberText(overview.uniqueCustomers)}
            icon="groups"
          />
          <Kpi
            label="Master pelanggan saat ini"
            value={numberText(overview.totalCustomers)}
            icon="person"
          />
        </div>
      )}
      {tx && <RevenueTrend rows={tx.monthlyTrend} />}
      {seg && (
        <>
          <SegmentChart data={seg} />
          <p className="text-xs text-on-surface-variant">
            Silhouette, Davies-Bouldin, dan Calinski-Harabasz mengukur kualitas
            clustering, bukan akurasi klasifikasi. Nilai yang tidak tersedia
            ditampilkan —.
          </p>
        </>
      )}
      {totals && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 report-section">
            <Kpi
              label="Jumlah campaign"
              value={numberText(campaigns.length)}
              icon="campaign"
            />
            <Kpi
              label="Total target per campaign"
              value={numberText(totals.totalTargets)}
              hint="Pelanggan yang sama dapat dihitung lintas campaign"
              icon="group"
            />
            <Kpi
              label="Simulated (percobaan channel)"
              value={numberText(totals.simulated)}
              hint="Bukan pesan terkirim"
              icon="science"
            />
            <Kpi
              label="Sent (log)"
              value={numberText(totals.sent)}
              hint="Bukan bukti diterima"
              icon="send"
            />
          </div>
          <p className="text-xs text-on-surface-variant">
            Laporan campaign menjumlahkan log per campaign (bukan pelanggan unik
            lintas campaign). Tidak mengukur redemption voucher, conversion,
            atau ROI aktual.
          </p>
        </>
      )}
      {reportSections(tab, data).map((s, i) => (
        <ReportSection key={s.title} section={s} index={i + 1} />
      ))}
    </div>
  );
}
