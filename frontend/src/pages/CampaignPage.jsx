import React, { useEffect, useState } from "react";
import { marketingApi as api } from "../api/marketing.js";
import { useResource, useDebounced } from "../hooks/useResource.js";
import {
  Header,
  Button,
  Search,
  Resource,
  Table,
  Cell,
  Pagination,
  Status,
  SummaryStrip,
  Field,
  ErrorNote,
  Dialog,
  useTask,
  card,
  input,
} from "../components/CoreUI.jsx";
import {
  ModeBadge,
  SegmentBadge,
} from "../components/marketing/MarketingShared.jsx";
import CampaignForm from "../components/marketing/CampaignForm.jsx";
import CampaignDetail from "../components/marketing/CampaignDetail.jsx";
import {
  CAMPAIGN_STATES,
  CHANNELS,
  campaignChannels,
  promotionText,
  dateFilterError,
} from "../utils/marketingLogic.js";
import { nextSort } from "../utils/tableSorting.js";
import { showDate } from "../utils/coreLogic.js";
import { formatCount, validRunId } from "../utils/analysisLogic.js";

export default function CampaignPage({
  user,
  action,
  onConsumeAction,
  onShowToast,
  onNotificationsChanged,
  onOpenAnalysis,
  onNavigate,
}) {
  const [page, setPage] = useState(1),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState("all"),
    [startDate, setStart] = useState(""),
    [endDate, setEnd] = useState(""),
    [selected, setSelected] = useState(null),
    [create, setCreate] = useState(null),
    [deleting,setDeleting]=useState(null),
    [sort, setSort] = useState({
      sortBy: "created_at",
      sortDirection: "desc",
    });

  const deleteTask=useTask();
  const keyword = useDebounced(search),
    error = dateFilterError(startDate, endDate);

  const query = {
    page,
    limit: 20,
    search: keyword,
    status,
    deliveryMode: user.role === "owner" ? "all" : "live",
    startDate,
    endDate,
    ...sort,
  };

  const list = useResource(
    ["campaign-list", query],
    (signal) => api.campaigns(query, signal),
    { enabled: !selected && !error, pollMs:10000 },
  );

  const filtered = Boolean(keyword || status !== "all" || startDate || endDate);

  const rows = list.data?.campaigns || [],
    owner = user.role === "owner";

  useEffect(() => {
    if (!action) return;

    if (action.mode === "create" && owner) {
      setSelected(null);
      setCreate(action.intent || {});
    }

    if (action.mode === "detail" && validRunId(action.id)) {
      setSelected(String(action.id));
      setCreate(null);
    }

    onConsumeAction?.();
  }, [action, owner, onConsumeAction]);

  function filter(setter, value) {
    setter(value);
    setPage(1);
  }

  function created(id) {
    setCreate(null);
    setSelected(String(id));
    list.reload();

    onShowToast?.(
      "Draft campaign dibuat. Tidak ada pesan dikirim.",
      "check_circle",
    );
  }

  if (selected)
    return (
      <CampaignDetail
        key={selected}
        id={selected}
        user={user}
        onBack={() => {
          setSelected(null);
          list.reload();
        }}
        onShowToast={onShowToast}
        onNotificationsChanged={onNotificationsChanged}
        onOpenAnalysis={onOpenAnalysis}
        onOpenCustomers={() => onNavigate("customers")}
      />
    );

  return (
    <div className="space-y-5">
      <Header title="Campaign">
        <Button
          icon="auto_awesome"
          onClick={() => onNavigate("strategi-promosi")}
        >
          Strategi promosi
        </Button>

        <Button icon="refresh" onClick={list.reload}>
          Muat ulang
        </Button>

        {owner && (
          <Button primary icon="add" onClick={() => setCreate({})}>
            Buat campaign
          </Button>
        )}
      </Header>

      <SummaryStrip
        items={[
          {
            icon: "campaign",
            label: filtered ? "Hasil filter" : "Total campaign",
            value: formatCount(list.data?.pagination?.totalData),
          },
          {
            icon: "edit_note",
            label: "Draft",
            value: formatCount(list.data?.statusCounts?.draft),
          },
          {
            icon: "schedule",
            label: "Terjadwal / aktif",
            value: list.data?.statusCounts
              ? formatCount(
                  list.data.statusCounts.scheduled +
                    list.data.statusCounts.active,
                )
              : "—",
          },
          {
            icon: "task_alt",
            label: "Selesai",
            value: formatCount(list.data?.statusCounts?.completed),
          },
        ]}
      />

      <section className={card + " space-y-4"}>
        <div className="flex flex-wrap justify-between gap-3">
          <Search
            value={search}
            onChange={(v) => filter(setSearch, v)}
            placeholder="Cari kode atau nama campaign"
          />

          <div className="flex justify-between items-center">
            <Button
              disabled={!filtered && !search}
              onClick={() => {
                setSearch("");
                setStatus("all");
                setStart("");
                setEnd("");
                setPage(1);
              }}
            >
              Reset filter
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="Status">
            <select
              className={input}
              value={status}
              onChange={(e) => filter(setStatus, e.target.value)}
            >
              <option value="all">Semua status</option>

              {Object.entries(CAMPAIGN_STATES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Periode dari (WIB)">
            <input
              type="date"
              className={input}
              value={startDate}
              onChange={(e) => filter(setStart, e.target.value)}
            />
          </Field>

          <Field label="Periode sampai (WIB)">
            <input
              type="date"
              className={input}
              value={endDate}
              onChange={(e) => filter(setEnd, e.target.value)}
            />
          </Field>
        </div>

        <ErrorNote error={error} />

        {!error && (
          <Resource
            resource={list}
            empty={!rows.length}
            message="Tidak ada campaign sesuai filter."
          >
            <Table
              headers={[
                "Campaign",
                "Segmen",
                "Periode WIB",
                "Pengiriman",
                "Status",
                "Aksi",
              ]}
              sortKeys={[
                "campaignName",
                "segment",
                "startDatetime",
                null,
                "status",
                null,
              ]}
              sort={sort}
              onSort={(key) => {
                setSort((old) => nextSort(old, key));
                setPage(1);
              }}
            >
              {rows.map((c) => (
                <tr key={c.id} className="hover:bg-surface-container-low/70">
                  <Cell>
                    <b>{c.campaignName}</b>

                    <p className="text-xs text-on-surface-variant mt-1">
                      {c.campaignCode}
                    </p>

                    <p className="text-xs text-primary font-semibold mt-1">
                      {promotionText(c)}
                    </p>
                  </Cell>

                  <Cell>
                    <SegmentBadge
                      code={c.segment?.code}
                      name={c.segment?.name}
                    />

                    <p className="text-on-surface-variant mt-1">
                      {c.analysisRun?.name || "Analisis pelanggan"}
                    </p>
                  </Cell>

                  <Cell>
                    <div>{showDate(c.startDatetime)}</div>
                    <div>{showDate(c.endDatetime)}</div>
                  </Cell>

                  <Cell>
                    <div className="mb-1">
                      {campaignChannels(c)
                        .map((ch) => CHANNELS[ch])
                        .join(" + ")}
                    </div>

                    {c.deliveryMode !== "live" && (
                      <ModeBadge mode={c.deliveryMode} />
                    )}
                  </Cell>

                  <Cell>
                    <Status value={c.status} />
                  </Cell>

                  <Cell>
                    <div className="flex flex-wrap gap-2"><Button
                      icon="visibility"
                      onClick={() => setSelected(String(c.id))}
                    >
                      Detail
                    </Button>{owner&&<Button icon="delete" disabled={["active","scheduled"].includes(c.status)} title={["active","scheduled"].includes(c.status)?"Batalkan campaign terlebih dahulu":"Hapus campaign"} onClick={()=>{deleteTask.clear();setDeleting(c);}}>Hapus</Button>}</div>
                  </Cell>
                </tr>
              ))}
            </Table>

            <Pagination
              p={list.data?.pagination}
              page={page}
              onChange={setPage}
            />
          </Resource>
        )}
      </section>

      {deleting&&owner&&<Dialog title="Hapus campaign?" busy={deleteTask.busy} onClose={()=>setDeleting(null)}>
        <div className="space-y-4"><p className="text-sm">Hapus <b>{deleting.campaignName}</b> dari daftar campaign? Riwayat pengiriman dan transaksi tetap tersimpan.</p>
          <ErrorNote error={deleteTask.error}/><div className="flex justify-end gap-2"><Button disabled={deleteTask.busy} onClick={()=>setDeleting(null)}>Batal</Button><Button primary icon="delete" disabled={deleteTask.busy} onClick={()=>deleteTask.run(async signal=>{await api.remove(deleting.id);if(signal.aborted)return;setDeleting(null);setPage(1);list.reload();onShowToast?.("Campaign dihapus dari daftar.","check_circle");})}>{deleteTask.busy?"Menghapus...":"Hapus campaign"}</Button></div></div>
      </Dialog>}
      {create && owner && (
        <CampaignForm
          intent={create}
          onClose={() => setCreate(null)}
          onSaved={created}
        />
      )}
    </div>
  );
}
