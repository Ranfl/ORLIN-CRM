import React, { useState } from "react";
import { coreApi } from "../api/core.js";
import { useResource } from "../hooks/useResource.js";
import {
  money,
  numberText,
  showDate,
  todayWib,
  downloadCsv,
} from "../utils/coreLogic.js";
import {
  Button,
  Header,
  Kpi,
  Status,
  Resource,
  card,
  input,
} from "../components/CoreUI.jsx";

const colors = {
  VVIP: "text-primary",
  LOYAL: "text-emerald-700",
  AT_RISK: "text-amber-800",
  INACTIVE: "text-outline",
};
const names = {
  VVIP: "VVIP",
  LOYAL: "Loyal",
  AT_RISK: "At Risk",
  INACTIVE: "Inactive",
};
function Trend({ points }) {
  const [series, setSeries] = useState("all");
  const maxR = Math.max(1, ...points.map((p) => p.revenue)),
    maxT = Math.max(1, ...points.map((p) => p.transactions));
  const x = (i) => 62 + (i * 522) / Math.max(1, points.length - 1),
    y = (v, max) => 170 - (130 * v) / max;
  const path = (field, max) =>
    points
      .map((p, i) => (i ? "L" : "M") + " " + x(i) + " " + y(p[field], max))
      .join(" ");
  return (
    <div className={card + " xl:col-span-8"}>
      <div className="flex flex-wrap gap-3 items-start justify-between mb-4">
        <div>
          <h2 className="font-serif text-lg font-bold">
            Tren Penjualan & Transaksi
          </h2>
          <p className="text-xs text-on-surface-variant">
            12 bulan · dua skala berbeda (Rp dan jumlah transaksi selesai)
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          {[
            ["all", "Gabungan"],
            ["revenue", "Pendapatan"],
            ["transactions", "Transaksi"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={series === id}
              onClick={() => setSeries(id)}
              className={
                "rounded-full px-3 py-1.5 text-xs font-semibold " +
                (series === id
                  ? "bg-primary text-white"
                  : "bg-surface-container-low")
              }
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {points.length > 0 ? (
        <div className="overflow-x-auto">
          <svg
            viewBox="0 0 650 218"
            className="w-full min-w-[480px] h-60"
            role="img"
            aria-label="Tren omzet dan transaksi bulanan"
          >
            <defs>
              <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#94451a" stopOpacity=".22" />
                <stop offset="100%" stopColor="#94451a" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[0, 0.25, 0.5, 0.75, 1].map((p) => (
              <g key={p}>
                <line
                  x1="62"
                  x2="584"
                  y1={y(p, 1)}
                  y2={y(p, 1)}
                  stroke="#ede0d2"
                  strokeDasharray="4 4"
                />
                {series !== "transactions" && (
                  <text
                    x="56"
                    y={y(p, 1) + 3}
                    fontSize="9"
                    textAnchor="end"
                    fill="#94451a"
                  >
                    {Intl.NumberFormat("id-ID", {
                      notation: "compact",
                      maximumFractionDigits: 1,
                    }).format(maxR * p)}
                  </text>
                )}
                {series !== "revenue" && (
                  <text x="592" y={y(p, 1) + 3} fontSize="9" fill="#55433b">
                    {Math.round(maxT * p)}
                  </text>
                )}
              </g>
            ))}
            {series !== "transactions" && (
              <>
                <path
                  d={
                    path("revenue", maxR) +
                    " L " +
                    x(points.length - 1) +
                    " 170 L " +
                    x(0) +
                    " 170 Z"
                  }
                  fill="url(#revGrad)"
                />
                <path
                  d={path("revenue", maxR)}
                  fill="none"
                  stroke="#94451a"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </>
            )}
            {series !== "revenue" && (
              <path
                d={path("transactions", maxT)}
                fill="none"
                stroke="#fdac72"
                strokeWidth="2.5"
                strokeDasharray="6 4"
              />
            )}
            {points.map((p, i) => (
              <g key={p.month}>
                <text
                  x={x(i)}
                  y="191"
                  fontSize="9"
                  textAnchor="middle"
                  fill="#55433b"
                >
                  {p.month.slice(2)}
                </text>
                {series !== "transactions" && (
                  <circle
                    cx={x(i)}
                    cy={y(p.revenue, maxR)}
                    r="3.5"
                    fill="#94451a"
                  >
                    <title>
                      {p.month}: {money(p.revenue)}
                    </title>
                  </circle>
                )}
                {series !== "revenue" && (
                  <circle
                    cx={x(i)}
                    cy={y(p.transactions, maxT)}
                    r="3.5"
                    fill="#fdac72"
                  >
                    <title>
                      {p.month}: {p.transactions} transaksi
                    </title>
                  </circle>
                )}
              </g>
            ))}
          </svg>
          <div className="flex flex-wrap gap-4 text-xs">
            <span className="text-primary">● Pendapatan (Rp, sumbu kiri)</span>
            <span className="text-on-surface-variant">
              ● Transaksi (sumbu kanan)
            </span>
          </div>
        </div>
      ) : (
        <p className="text-sm py-8">Data tren belum tersedia.</p>
      )}
    </div>
  );
}
export default function DashboardPage({
  onNavigate,
  onShowToast,
  onOpenCampaign,
}) {
  const [reference, setReference] = useState(todayWib()),
    [date, setDate] = useState(reference);
  const dash = useResource(["dashboard", reference], (signal) =>
    coreApi.dashboard(reference, signal),
  );
  const d = dash.data,
    k = d?.kpi,
    analysis = d?.analysis;
  const insight = useResource(
    ["insight", analysis?.id],
    (signal) => coreApi.insights(analysis.id, signal),
    { enabled: !!analysis?.id },
  );
  const services = useResource(
    ["dashboard-top", d?.periods?.topService],
    (signal) => coreApi.transactionReport(d.periods.topService, signal),
    { enabled: !!d?.periods?.topService },
  );
  const recent = useResource(["dashboard-recent", reference], (signal) =>
    coreApi.transactions(
      { page: 1, limit: 5, status: "completed", endDate: reference },
      signal,
    ),
  );
  const top = services.data?.topServices || [];
  const items = insight.data?.insights || [];
  const exportDashboard = () => {
    if (!d) return;
    const rows = [
      ["Reference date", d.referenceDate],
      ["Pendapatan kumulatif selesai", k.totalRevenueExact ?? k.totalRevenue],
      ["Total transaksi selesai", k.totalTransactions],
      ["Pelanggan master saat ini", k.totalCustomers],
      ["Pelanggan aktif saat ini", k.activeCustomers],
      ["Pelanggan baru 7 hari", k.newCustomersThisWeek],
      ["Rata-rata transaksi", k.averageTransactionValue],
      ["Analysis ID", analysis?.id],
      ["Analysis reference", analysis?.referenceDate],
      ...(d.segmentDistribution || []).map((s) => [
        "Segmen " + s.name,
        s.total,
      ]),
      ...Object.entries(d.campaignCounts || {}).map(([status, n]) => [
        "Campaign " + status,
        n,
      ]),
    ];
    downloadCsv(
      "dashboard-orlin-" + d.referenceDate + ".csv",
      [
        ["Metrik", (r) => r[0]],
        ["Nilai", (r) => r[1]],
      ],
      rows,
    );
    onShowToast("CSV ringkasan disiapkan.", "check_circle");
  };
  return (
    <div className="space-y-6">
      <Header
        title="Dashboard"
        description="Ringkasan bisnis ORLIN Salon berdasarkan tanggal referensi."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setReference(date);
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <label className="text-xs font-semibold" htmlFor="dashboard-date">
            Referensi
          </label>
          <input
            id="dashboard-date"
            type="date"
            required
            max={todayWib()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={input + " !w-auto"}
          />
          <Button type="submit" primary>
            Terapkan
          </Button>
        </form>
        <Button
          icon="refresh"
          onClick={() => {
            dash.reload();
            insight.reload();
            services.reload();
            recent.reload();
          }}
        >
          Refresh
        </Button>
        <Button icon="download" disabled={!d} onClick={exportDashboard}>
          Ekspor CSV
        </Button>
      </Header>
      <Resource resource={dash}>
        {d && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
              <Kpi
                label="Total Pendapatan"
                value={money(k.totalRevenueExact ?? k.totalRevenue)}
                hint={"Transaksi selesai hingga " + d.referenceDate}
                icon="payments"
              />
              <Kpi
                label="Total Basis Pelanggan"
                value={numberText(k.totalCustomers)}
                hint={
                  numberText(k.activeCustomers) + " aktif · master saat ini"
                }
                icon="group"
              />
              <Kpi
                label="Volume Transaksi"
                value={numberText(k.totalTransactions)}
                hint={"Rata-rata " + money(k.averageTransactionValue)}
                icon="receipt_long"
              />
              <Kpi
                label="Pelanggan Baru"
                value={numberText(k.newCustomersThisWeek)}
                hint={
                  "Kunjungan pertama · " +
                  d.periods?.newCustomer?.startDate +
                  " – " +
                  d.referenceDate
                }
                icon="person_add"
              />
            </div>
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              <Trend points={d.transactionTrend || []} />
              <div className={card + " xl:col-span-4"}>
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <h2 className="font-serif text-lg font-bold">
                      Segmentasi RFM {analysis ? `(k=${analysis.kValue})` : ""}
                    </h2>
                    <p className="text-xs text-on-surface-variant">
                      {analysis
                        ? `${analysis.totalCustomers} pelanggan · ${analysis.analysisMode || "—"} · ${analysis.referenceDate}`
                        : "Belum ada analisis"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate("rfm-segmentasi", false, analysis?.id)
                    }
                    className="text-xs font-bold text-primary"
                  >
                    Detail →
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3 mt-4">
                  {["VVIP", "LOYAL", "AT_RISK", "INACTIVE"].map((code) => {
                    const s = d.segmentDistribution?.find(
                      (s) => s.code === code,
                    );
                    return (
                      <div
                        key={code}
                        className="rounded-xl p-3.5 bg-surface-container-low"
                      >
                        <div className="flex flex-wrap justify-between gap-1 text-[10px] font-bold">
                          <span className={colors[code]}>{names[code]}</span>
                          <span>
                            {analysis
                              ? numberText(s?.percentage ?? 0) + "%"
                              : "—"}
                          </span>
                        </div>
                        <div className="font-serif font-bold text-xl mt-2">
                          {analysis ? numberText(s?.total ?? 0) : "—"} pelanggan
                        </div>
                        <div className="rounded-full h-1.5 bg-surface-container-high/50 mt-3">
                          <div
                            className="rounded-full h-full bg-[#d89b72]"
                            style={{ width: (s?.percentage || 0) + "%" }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            <section className={card + " space-y-3"}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">CRM Insight</h2>
                {analysis && (
                  <Button
                    onClick={() =>
                      onNavigate(
                        "analysis-detail",
                        false,
                        analysis.id,
                        null,
                        "insights",
                      )
                    }
                  >
                    Tinjau insight
                  </Button>
                )}
              </div>
              {analysis ? (
                <>
                  <p className="text-xs text-on-surface-variant">
                    Analysis #{analysis.id} · Referensi {analysis.referenceDate}
                  </p>
                  <Resource
                    resource={insight}
                    empty={!items.length}
                    message="Belum ada insight."
                  >
                    <div className="divide-y divide-outline-variant/20">
                      {items.map((i) => (
                        <article
                          key={i.type}
                          className="flex items-start gap-3 py-3"
                        >
                          <span
                            className={
                              "material-symbols-outlined mt-0.5 " +
                              (i.severity === "warning"
                                ? "text-primary"
                                : "text-on-surface-variant")
                            }
                          >
                            {i.severity === "warning" ? "warning" : "insights"}
                          </span>
                          <div className="min-w-0">
                            <h3 className="font-semibold text-sm">{i.title}</h3>
                            <p className="text-sm text-on-surface-variant mt-1 break-words">
                              {i.message}
                            </p>
                          </div>
                        </article>
                      ))}
                    </div>
                  </Resource>
                </>
              ) : (
                <p className="text-sm text-on-surface-variant">
                  Jalankan analisis untuk melihat insight.
                </p>
              )}
            </section>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className={card}>
                <div className="flex justify-between gap-2">
                  <h2 className="font-serif text-lg font-bold">
                    Layanan Terlaris
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate("services")}
                    className="text-primary text-xs font-bold"
                  >
                    Semua →
                  </button>
                </div>
                <p className="text-xs text-on-surface-variant mt-1">
                  30 hari hingga {d.referenceDate}
                  {d.topService ? (
                    <> · Teratas: {d.topService.serviceName}</>
                  ) : null}
                </p>
                <Resource resource={services} empty={!top.length}>
                  {top.slice(0, 5).map((s) => (
                    <div key={s.id} className="mt-4 space-y-1.5">
                      <div className="flex justify-between gap-2 text-xs">
                        <b>{s.serviceName}</b>
                        <b className="text-primary">
                          {numberText(s.totalQuantity)} unit
                        </b>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-surface-container-low">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-primary to-secondary-container"
                          style={{
                            width:
                              (top[0]?.totalQuantity
                                ? (100 * s.totalQuantity) / top[0].totalQuantity
                                : 0) + "%",
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </Resource>
              </div>
              <div className={card}>
                <div className="flex justify-between gap-2">
                  <h2 className="font-serif text-lg font-bold">Transaksi</h2>
                  <button
                    type="button"
                    onClick={() => onNavigate("transaksi")}
                    className="text-primary font-bold text-xs"
                  >
                    Transaksi →
                  </button>
                </div>
                <p className="text-xs text-on-surface-variant mt-1">
                  Terbaru, status selesai
                </p>
                <Resource
                  resource={recent}
                  empty={!recent.data?.transactions?.length}
                >
                  {recent.data?.transactions?.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-2 text-xs py-3 border-b border-outline-variant/15"
                    >
                      <div className="min-w-0">
                        <b className="block truncate">
                          {t.customer?.name || "—"}
                        </b>
                        <p className="text-on-surface-variant">
                          {showDate(t.transactionDate)}
                        </p>
                      </div>
                      <b className="text-primary">{money(t.totalAmount)}</b>
                    </div>
                  ))}
                </Resource>
              </div>
              <div className={card}>
                <div className="flex justify-between gap-2">
                  <h2 className="font-serif text-lg font-bold">Campaign</h2>
                  <button
                    type="button"
                    onClick={() => onNavigate("campaign")}
                    className="text-primary font-bold text-xs"
                  >
                    Detail →
                  </button>
                </div>
                <p className="text-xs text-on-surface-variant mt-1">
                  Status saat ini (tidak mengikuti tanggal referensi)
                </p>
                <div className="grid grid-cols-2 gap-2.5 my-4">
                  <div className="bg-surface-container-low rounded-xl p-3.5 text-on-surface">
                    <p className="text-[10px] uppercase font-bold">Aktif</p>
                    <b className="font-serif text-xl">
                      {numberText(d.campaignCounts?.active)}
                    </b>
                  </div>
                  <div className="bg-surface-container-low rounded-2xl p-3.5">
                    <p className="text-[10px] uppercase font-bold text-primary">
                      Terjadwal
                    </p>
                    <b className="font-serif text-xl">
                      {numberText(d.campaignCounts?.scheduled)}
                    </b>
                  </div>
                </div>
                {d.recentCampaigns?.length ? (
                  d.recentCampaigns.map((c) => (
                    <div
                      key={c.id}
                      className="flex justify-between gap-2 items-center p-2 rounded-xl bg-surface-container-low/60 mb-2 text-xs"
                    >
                      <div className="min-w-0">
                        <button
                          type="button"
                          className="block truncate font-bold text-left w-full hover:text-primary hover:underline cursor-pointer"
                          onClick={() => onOpenCampaign(c.id)}
                        >
                          {c.campaignName}
                        </button>
                        <p>
                          {c.segmentName || "—"} · {c.deliveryMode}
                        </p>
                      </div>
                      <Status value={c.status} />
                    </div>
                  ))
                ) : (
                  <p className="text-xs">Belum ada campaign.</p>
                )}
              </div>
            </div>
            <div className={card}>
              <div className="flex justify-between gap-2 items-center">
                <h2 className="font-serif text-lg font-bold">
                  Notifikasi Terbaru
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate("notifikasi")}
                  className="text-xs font-bold text-primary"
                >
                  Lihat semua ({numberText(d.notifications?.unreadCount)} belum
                  dibaca) →
                </button>
              </div>
              {d.notifications?.recent?.length ? (
                d.notifications.recent.map((n) => (
                  <div
                    key={n.id}
                    className="py-3 border-b border-outline-variant/15 text-sm"
                  >
                    <b>{n.title}</b>
                    {!n.isRead && (
                      <span className="ml-2 text-xs text-primary">● Baru</span>
                    )}
                    <p className="text-xs text-on-surface-variant">
                      {n.message} · {showDate(n.createdAt)}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-xs mt-3">Belum ada notifikasi.</p>
              )}
            </div>
          </>
        )}
      </Resource>
    </div>
  );
}
