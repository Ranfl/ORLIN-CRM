import MasterDeleteAction from '../components/MasterDeleteAction.jsx';
import React, { useEffect, useState } from "react";
import { nextSort, sortRows } from "../utils/tableSorting.js";
import { coreApi } from "../api/core.js";
import { useResource, useDebounced } from "../hooks/useResource.js";
import {
  active,
  money,
  flexiblePrice,
  servicePriceLabel,
  numberText,
  todayWib,
  monthStart,
  showDate,
  downloadCsv,
} from "../utils/coreLogic.js";
import {
  Button,
  IconAction,
  Header,
  SummaryStrip,
  Status,
  Tabs,
  Search,
  Resource,
  Table,
  Cell,
  Dialog,
  Field,
  ErrorNote,
  useTask,
  card,
  input,
} from "../components/CoreUI.jsx";

function ServiceForm({ service, onSave, busy, error }) {
  const [name, setName] = useState(service?.serviceName || ""),
    [price, setPrice] = useState(service?.price ?? ""),
    [priceMax, setPriceMax] = useState(service?.priceMax ?? service?.price ?? ""),
    [range, setRange] = useState(flexiblePrice(service));
  const invalidRange = range && (price === "" || priceMax === "" || Number(priceMax) < Number(price));
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!invalidRange) onSave({ serviceName: name.trim(), price: String(price), priceMax: String(range ? priceMax : price) });
      }}
    >
      <Field label="Nama layanan">
        <input
          className={input}
          value={name}
          maxLength={150}
          required
          disabled={busy}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      <Field label="Jenis harga">
        <select className={input} value={range ? "range" : "fixed"} disabled={busy} onChange={e=>{setRange(e.target.value==="range"); if(e.target.value==="range" && (priceMax==="" || Number(priceMax)<Number(price)))setPriceMax(price);}}>
          <option value="fixed">Harga tetap</option><option value="range">Rentang harga</option>
        </select>
      </Field>
      <Field label={range ? "Harga minimum (Rp)" : "Harga satuan (Rp)"}>
        <input
          className={input}
          type="number"
          min="0"
          max="9999999999999.99"
          step="0.01"
          required
          value={price}
          disabled={busy}
          onChange={(e) => setPrice(e.target.value)}
        />
      </Field>
      {range && <Field label="Harga maksimum (Rp)"><input className={input} type="number" min={price || "0"} max="9999999999999.99" step="0.01" required value={priceMax} disabled={busy} onChange={e=>setPriceMax(e.target.value)}/></Field>}
      {invalidRange && <ErrorNote error="Isi rentang harga yang valid. Harga maksimum minimal sama dengan harga minimum."/>}
      <ErrorNote error={error} />
      <Button primary type="submit" disabled={busy || invalidRange}>
        {busy ? "Menyimpan..." : "Simpan"}
      </Button>
    </form>
  );
}
const masterSortFields = {
  serviceName: row => row.serviceName,
  serviceCode: row => row.serviceCode,
  price: { get: row => row.price, type: "number" },
  totalTransactions: { get: row => row.totalTransactions, type: "number" },
  isActive: row => active(row) ? "Aktif" : "Nonaktif",
};
const performanceSortFields = {
  rank: { get: row => row.rank, type: "number" },
  serviceName: row => row.serviceName,
  totalQuantity: { get: row => row.totalQuantity, type: "number" },
  totalTransactions: { get: row => row.totalTransactions, type: "number" },
  revenue: { get: row => row.revenue, type: "number" },
};
export default function ServicesPage({
  user,
  onShowToast,
  action = null,
  onConsumeAction,
}) {
  const owner = user.role === "owner";
  const [search, setSearch] = useState(""),
    [status, setStatus] = useState("all"),
    [modal, setModal] = useState(null),
    [view, setView] = useState("master");
  const [masterSort,setMasterSort]=useState({sortBy:"serviceName",sortDirection:"asc"});
  const [performanceSort,setPerformanceSort]=useState({sortBy:"rank",sortDirection:"asc"});
  const term = useDebounced(search);
  const task = useTask(),
    exporting = useTask();
  const list = useResource(["services", term, status], (signal) =>
    coreApi.services({ search: term, status }, signal),
  );
  const all = useResource("all-services", (signal) =>
    coreApi.services({ status: "all" }, signal),
  );
  const [dates, setDates] = useState(() => ({
    startDate: "",
    endDate: "",
  }));
  const [periodForm, setPeriodForm] = useState(dates);
  const [activePeriod, setActivePeriod] = useState("all");
  const applyPeriod = (key,range) => {setActivePeriod(key);setPeriodForm(range);setDates(range);};
  const performance = useResource(["service-report", dates], (signal) =>
    coreApi.transactionReport(dates, signal),
  );
  const detail = useResource(
    ["service", modal?.id],
    (signal) => coreApi.service(modal.id, signal),
    { enabled: !!modal?.id },
  );
  const master = all.data?.services || [],
    top = performance.data?.topServices || [];
  const counts = master.filter(active).length;
  const orderedServices = sortRows(list.data?.services || [],masterSort,masterSortFields);
  const rankedServices = sortRows(top.map((row,index)=>({...row,rank:index+1})),performanceSort,performanceSortFields);
  const period = performance.data?.period;
  const periodLabel = period ? period.startDate+" – "+period.endDate : "Seluruh riwayat";
  const validPeriod = (!periodForm.startDate || periodForm.startDate<=todayWib()) && (!periodForm.endDate || periodForm.endDate<=todayWib()) && (!periodForm.startDate || !periodForm.endDate || periodForm.startDate<=periodForm.endDate);
  const exportPerformance = () => exporting.run(async signal=>{
    if(signal.aborted)return;
    downloadCsv("performa-layanan-orlin.csv",[
      ["Peringkat",r=>r.rank],["Layanan",r=>r.serviceName],
      ["Jumlah unit",r=>r.totalQuantity],["Jumlah transaksi selesai",r=>r.totalTransactions],
      ["Nilai layanan sebelum promo (Rp)",r=>r.revenue],
      ["Periode mulai",()=>period?.startDate],["Periode akhir",()=>period?.endDate],
    ],rankedServices);
    onShowToast("CSV performa disiapkan.","check_circle");
  });
  const open = (mode, id = null) => {
    task.clear();
    setModal({ mode, id });
  };
  useEffect(() => {
    if (action?.mode === "detail") {
      open("detail", action.id);
      onConsumeAction?.();
    }
  }, [action]);
  const refresh = () => {
    list.reload();
    all.reload();
    performance.reload();
  };
  const save = (body) =>
    task.run(async (signal) => {
      const r = await coreApi.saveService(modal.id, body);
      if (signal.aborted) return;
      setModal(null);
      refresh();
      onShowToast(r.message, "check_circle");
    });
  const toggle = () =>
    task.run(async (signal) => {
      const r = await coreApi.serviceStatus(
        modal.id,
        !active(detail.data.service),
      );
      if (signal.aborted) return;
      setModal(null);
      refresh();
      onShowToast(r.message, "check_circle");
    });
  const exportList = () =>
    exporting.run(async (signal) => {
      const result = await coreApi.services({ search: term, status }, signal);
      if (signal.aborted) return;
      downloadCsv(
        "layanan-orlin.csv",
        [
          ["Kode", (s) => s.serviceCode],
          ["Nama", (s) => s.serviceName],
          ["Harga minimum (Rp)", (s) => s.price],
          ["Harga maksimum (Rp)", (s) => s.priceMax ?? s.price],
          ["Jumlah transaksi", (s) => s.totalTransactions],
          ["Status", (s) => (active(s) ? "Aktif" : "Nonaktif")],
        ],
        sortRows(result.services,masterSort,masterSortFields),
      );
      onShowToast("CSV layanan disiapkan.", "check_circle");
    });
  return (
    <div className="space-y-6">
      <Header
        title="Layanan"
      >

        {view === "performance" && (
          <Button icon="download" disabled={exporting.busy||performance.status!=="ready"||!rankedServices.length} onClick={exportPerformance}>Ekspor CSV</Button>
        )}
        {owner && (
          <Button primary icon="add" onClick={() => open("create")}>
            Tambah layanan
          </Button>
        )}
      </Header>
      <ErrorNote error={exporting.error} />
      <Resource resource={all}>
        <SummaryStrip
          items={[
            {
              icon: "spa",
              label: "Total layanan",
              value: numberText(master.length),
            },
            { icon: "check_circle", label: "Aktif", value: numberText(counts) },
            {
              icon: "block",
              label: "Nonaktif",
              value: numberText(master.length - counts),
            },
            {
              icon: "trending_up",
              label: "Layanan terlaris",
              value:
                performance.status === "ready"
                  ? top[0]?.serviceName || "Belum ada"
                  : "—",
              hint: performance.status==="error" ? "Performa gagal dimuat" : top[0] ? numberText(top[0].totalQuantity)+" Transaksi · "+periodLabel : periodLabel,
            },
          ]}
        />
      </Resource>
      <Tabs
        value={view}
        onChange={setView}
        options={[
          ["master", "Daftar layanan"],
          ["performance", "Performa layanan"],
        ]}
      />
      {view === "performance" && (
        <section className={card + " space-y-4"}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-lg">Performa layanan</h2>
            <span className="text-xs text-on-surface-variant">{periodLabel}</span>
          </div>
          <form
            className="flex flex-wrap items-end gap-2 text-xs"
            onSubmit={(e) => {
              e.preventDefault();
              if (validPeriod)
                applyPeriod("custom", { ...periodForm });
            }}
          >
            <Field label="Performa mulai">
              <input
                type="date"
                className={input}
                max={periodForm.endDate || todayWib()}
                value={periodForm.startDate}
                onChange={(e) =>
                  setPeriodForm((p) => ({ ...p, startDate: e.target.value }))
                }
              />
            </Field>
            <Field label="Sampai">
              <input
                type="date"
                className={input}
                min={periodForm.startDate}
                max={todayWib()}
                value={periodForm.endDate}
                onChange={(e) =>
                  setPeriodForm((p) => ({ ...p, endDate: e.target.value }))
                }
              />
            </Field>
            <Button type="submit" primary={activePeriod==="custom"} aria-pressed={activePeriod==="custom"} disabled={!validPeriod}>Terapkan</Button>
            <Button primary={activePeriod==="month"} aria-pressed={activePeriod==="month"}
              onClick={() => {
                const current = {
                  startDate: monthStart(),
                  endDate: todayWib(),
                };
                applyPeriod("month", current);
              }}
            >
              Bulan ini
            </Button>
            <Button primary={activePeriod==="last"} aria-pressed={activePeriod==="last"} onClick={()=>{const now=todayWib(); const last=new Date(now.slice(0,7)+"-01T00:00:00Z");last.setUTCDate(0);const range={startDate:last.toISOString().slice(0,7)+"-01",endDate:last.toISOString().slice(0,10)};applyPeriod("last",range);}}>Bulan lalu</Button>
            <Button primary={activePeriod==="year"} aria-pressed={activePeriod==="year"} onClick={()=>{const range={startDate:todayWib().slice(0,4)+"-01-01",endDate:todayWib()};applyPeriod("year",range);}}>Tahun ini</Button>
            <Button primary={activePeriod==="all"} aria-pressed={activePeriod==="all"} onClick={()=>{const range={startDate:"",endDate:""};applyPeriod("all",range);}}>Semua waktu</Button>
          </form>
          {!validPeriod&&<ErrorNote error="Tanggal mulai tidak boleh setelah tanggal akhir atau melewati hari ini."/>}
          <Resource resource={performance}>
            {!top.length?<div className="rounded-xl bg-surface-container-low py-8 px-4 text-center space-y-2">
              <span className="material-symbols-outlined text-primary text-3xl" aria-hidden="true">bar_chart</span>
              <p className="font-semibold">Belum ada transaksi selesai pada periode ini.</p>
              <Button onClick={()=>{const range={startDate:"",endDate:""};applyPeriod("all",range);}}>Lihat seluruh riwayat</Button>
            </div>:<>
            <Table
              headers={[
                "Peringkat",
                "Layanan",
                "Jumlah unit",
                "Transaksi selesai",
                "Nilai layanan",
              ]}
              sortKeys={["rank","serviceName","totalQuantity","totalTransactions","revenue"]}
              sort={performanceSort}
              onSort={key=>setPerformanceSort(old=>nextSort(old,key))}
            >
              {rankedServices.map(row => (
                <tr key={row.id}>
                  <Cell>{row.rank}</Cell>
                  <Cell>
                    <b>{row.serviceName}</b>
                  </Cell>
                  <Cell>{numberText(row.totalQuantity)} unit</Cell>
                  <Cell>{numberText(row.totalTransactions)}</Cell>
                  <Cell className="font-semibold text-primary">
                    {money(row.revenue)}
                  </Cell>
                </tr>
              ))}
            </Table></>}
          </Resource>
        </section>
      )}
      {view === "master" && (
        <div className={card + " space-y-4"}>
          <div className="flex flex-wrap justify-between gap-3">
            <Tabs
              value={status}
              onChange={setStatus}
              options={[
                ["all", "Semua"],
                ["active", "Aktif"],
                ["inactive", "Nonaktif"],
              ]}
            />
            <div className="flex flex-wrap gap-2">
              <Search
                value={search}
                onChange={setSearch}
                placeholder="Cari nama atau kode layanan..."
              />
              <Button
                onClick={() => {
                  setSearch("");
                  setStatus("all");
                  setMasterSort({sortBy:"serviceName",sortDirection:"asc"});
                  list.reload();
                }}
              >
                Reset
              </Button>
            </div>
          </div>
          <Resource resource={list} empty={!list.data?.services?.length}>
            <Table
              headers={["Layanan", "Kode", "Harga satuan", "Transaksi", "Status", "Aksi"]}
              sortKeys={["serviceName","serviceCode","price","totalTransactions","isActive"]}
              sort={masterSort}
              onSort={key=>setMasterSort(old=>nextSort(old,key))}
            >
              {orderedServices.map((s) => {
                return (
                  <tr key={s.id} className="hover:bg-surface-container-low/40">
                    <Cell>
                      <div className="flex items-center gap-3">
                        <span className="material-symbols-outlined rounded-xl bg-primary-fixed text-primary p-2">
                          spa
                        </span>
                        <b>{s.serviceName}</b>
                      </div>
                    </Cell>
                    <Cell className="font-mono">{s.serviceCode}</Cell>
                    <Cell className="font-bold text-primary">
                      {servicePriceLabel(s)}
                    </Cell>
                    <Cell>{numberText(s.totalTransactions)}</Cell>
                    <Cell>
                      <Status value={active(s) ? "active" : "inactive"} />
                    </Cell>
                    <Cell>
                      <div className="flex">
                        <IconAction
                          icon="visibility"
                          title="Detail layanan"
                          onClick={() => open("detail", s.id)}
                        />
                        {owner && (
                          <>
                            <IconAction
                              icon="edit"
                              title="Edit layanan"
                              onClick={() => open("edit", s.id)}
                            />
                            <IconAction
                              icon={active(s) ? "block" : "check_circle"}
                              title={
                                active(s) ? "Nonaktifkan" : "Aktifkan kembali"
                              }
                              onClick={() => open("status", s.id)}
                            /><MasterDeleteAction kind="service" record={s} onDeleted={message => { refresh(); onShowToast(message, 'check_circle'); }} />
                          </>
                        )}
                      </div>
                    </Cell>
                  </tr>
                );
              })}
            </Table>
          </Resource>
        </div>
      )}
      {modal && (
        <Dialog
          title={
            {
              create: "Tambah Layanan",
              edit: "Edit Layanan",
              detail: "Detail Layanan",
              status: "Konfirmasi Status",
            }[modal.mode]
          }
          onClose={() => setModal(null)}
          busy={task.busy}
        >
          {modal.mode === "create" ? (
            <ServiceForm onSave={save} busy={task.busy} error={task.error} />
          ) : (
            <Resource resource={detail}>
              {detail.data?.service &&
                (modal.mode === "edit" ? (
                  <ServiceForm
                    service={detail.data.service}
                    onSave={save}
                    busy={task.busy}
                    error={task.error}
                  />
                ) : modal.mode === "detail" ? (
                  <div className="space-y-3">
                    <h3 className="text-2xl font-bold">
                      {detail.data.service.serviceName}
                    </h3>
                    <p>{detail.data.service.serviceCode}</p>
                    <p className="font-bold text-primary">
                      {servicePriceLabel(detail.data.service)}
                    </p>
                    <Status
                      value={
                        active(detail.data.service) ? "active" : "inactive"
                      }
                    />
                    <p className="text-xs">
                      Diperbarui {showDate(detail.data.service.updated_at)}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <p>
                      {active(detail.data.service)
                        ? "Nonaktifkan"
                        : "Aktifkan kembali"}{" "}
                      {detail.data.service.serviceName}? Riwayat transaksi tetap
                      dipertahankan.
                    </p>
                    <ErrorNote error={task.error} />
                    <Button
                      primary
                      onClick={toggle}
                      disabled={task.busy || !owner}
                    >
                      Konfirmasi
                    </Button>
                  </div>
                ))}
            </Resource>
          )}
        </Dialog>
      )}
    </div>
  );
}
