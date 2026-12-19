import React, { useEffect, useState } from "react";
import { coreApi } from "../api/core.js";
import { useResource, useDebounced } from "../hooks/useResource.js";
import {
  active,
  money,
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
  Kpi,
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
    [price, setPrice] = useState(service?.price ?? "");
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ serviceName: name.trim(), price: String(price) });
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
      <Field label="Harga satuan (Rp)">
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
      <p className="text-xs text-on-surface-variant">
        Perubahan harga master tidak mengubah harga transaksi yang sudah
        tercatat.
      </p>
      <ErrorNote error={error} />
      <Button primary type="submit" disabled={busy}>
        {busy ? "Menyimpan..." : "Simpan layanan"}
      </Button>
    </form>
  );
}
export default function ServicesPage({
  user,
  onShowToast,
  action = null,
  onConsumeAction,
}) {
  const owner = user.role === "owner";
  const [search, setSearch] = useState(""),
    [status, setStatus] = useState("all"),
    [modal, setModal] = useState(null);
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
    startDate: monthStart(),
    endDate: todayWib(),
  }));
  const [periodForm, setPeriodForm] = useState(dates);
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
          ["Harga", (s) => s.price],
          ["Status", (s) => (active(s) ? "Aktif" : "Nonaktif")],
        ],
        result.services,
      );
      onShowToast("CSV layanan disiapkan.", "check_circle");
    });
  return (
    <div className="space-y-6">
      <Header
        title="Katalog Layanan & Treatment"
        description="Kelola menu perawatan, harga satuan, dan performa layanan berdasarkan transaksi."
      >
        <Button
          icon="download"
          disabled={exporting.busy || search !== term}
          onClick={exportList}
        >
          Export CSV
        </Button>
        {owner && (
          <Button primary icon="add" onClick={() => open("create")}>
            Tambah Layanan Baru
          </Button>
        )}
      </Header>
      <ErrorNote error={exporting.error} />
      <Resource resource={all}>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Kpi label="Total Menu" value={numberText(master.length)} />
          <Kpi label="Layanan Aktif" value={numberText(counts)} />
          <Kpi
            label="Layanan Nonaktif"
            value={numberText(master.length - counts)}
          />
          <Kpi
            label="Layanan Terpopuler"
            value={
              performance.status === "ready" ? top[0]?.serviceName || "—" : "—"
            }
            hint="Quantity tertinggi periode terpilih"
          />
        </div>
      </Resource>
      <form
        className="flex flex-wrap items-end gap-2 text-xs"
        onSubmit={(e) => {
          e.preventDefault();
          if (periodForm.startDate <= periodForm.endDate)
            setDates({ ...periodForm });
        }}
      >
        <Field label="Performa mulai">
          <input
            type="date"
            className={input}
            required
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
            required
            min={periodForm.startDate}
            max={todayWib()}
            value={periodForm.endDate}
            onChange={(e) =>
              setPeriodForm((p) => ({ ...p, endDate: e.target.value }))
            }
          />
        </Field>
        <Button type="submit">Terapkan periode</Button>
        <Button
          onClick={() => {
            const current = { startDate: monthStart(), endDate: todayWib() };
            setPeriodForm(current);
            setDates(current);
          }}
        >
          Bulan ini
        </Button>
      </form>
      <Resource
        resource={performance}
        empty={!top.length}
        message="Belum ada layanan pada transaksi selesai di periode ini."
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {top.slice(0, 3).map((s, i) => (
            <div
              key={s.id}
              style={{ borderRadius: "40px 40px 40px 10px" }}
              className={
                i === 0
                  ? "bg-gradient-to-br from-primary to-primary-container text-white p-6 shadow-lg"
                  : "bg-[#fffaf5] border border-outline-variant/25 p-6 shadow-xs"
              }
            >
              <span className="inline-block rounded-full px-3 py-1 text-[10px] font-bold bg-white/25">
                Terpopuler #{i + 1}
              </span>
              <h2 className="font-serif text-2xl font-bold mt-3">
                {s.serviceName}
              </h2>
              <p className="text-xs mt-2">
                {dates.startDate} – {dates.endDate}
              </p>
              <div className="flex justify-between gap-2 pt-4 mt-4 border-t border-outline-variant/25 text-xs">
                <b>{money(s.revenue)}</b>
                <b>{numberText(s.totalQuantity)} unit</b>
              </div>
            </div>
          ))}
        </div>
      </Resource>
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
                list.reload();
              }}
            >
              Reset
            </Button>
          </div>
        </div>
        <Resource resource={list} empty={!list.data?.services?.length}>
          <Table
            headers={[
              "Nama Layanan",
              "Kode",
              "Harga Satuan",
              "Performa Periode",
              "Status",
              "Aksi",
            ]}
          >
            {list.data?.services?.map((s) => {
              const rank = top.find((t) => String(t.id) === String(s.id));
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
                    {money(s.price)}
                  </Cell>
                  <Cell>
                    {rank ? (
                      <>
                        <b>{numberText(rank.totalQuantity)} unit</b>
                        <div className="text-on-surface-variant">
                          {numberText(rank.totalTransactions)} transaksi
                        </div>
                        <div className="h-1.5 bg-surface-container-high rounded-full mt-2">
                          <div
                            className="h-full bg-primary rounded-full"
                            style={{
                              width:
                                (top[0]?.totalQuantity
                                  ? (100 * rank.totalQuantity) /
                                    top[0].totalQuantity
                                  : 0) + "%",
                            }}
                          />
                        </div>
                      </>
                    ) : performance.status === "ready" ? (
                      "Di luar top 10 / belum ada"
                    ) : (
                      "—"
                    )}
                  </Cell>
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
                          />
                        </>
                      )}
                    </div>
                  </Cell>
                </tr>
              );
            })}
          </Table>
        </Resource>
        <p className="text-xs text-on-surface-variant">
          Performa menampilkan top 10 berdasarkan quantity dari laporan
          transaksi selesai pada periode terpilih; di luar top 10 bukan berarti
          nol.
        </p>
      </div>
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
                    <h3 className="font-serif text-2xl font-bold">
                      {detail.data.service.serviceName}
                    </h3>
                    <p>{detail.data.service.serviceCode}</p>
                    <p className="font-bold text-primary">
                      {money(detail.data.service.price)}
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
