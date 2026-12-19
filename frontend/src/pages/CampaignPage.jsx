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
  Kpi,
  Field,
  ErrorNote,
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
  MODES,
  CHANNELS,
  campaignChannels,
  promotionText,
  dateFilterError,
} from "../utils/marketingLogic.js";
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
    [mode, setMode] = useState("all"),
    [startDate, setStart] = useState(""),
    [endDate, setEnd] = useState(""),
    [selected, setSelected] = useState(null),
    [create, setCreate] = useState(null);
  const keyword = useDebounced(search),
    error = dateFilterError(startDate, endDate);
  const query = {
    page,
    limit: 20,
    search: keyword,
    status,
    deliveryMode: mode,
    startDate,
    endDate,
  };
  const list = useResource(
    ["campaign-list", query],
    (signal) => api.campaigns(query, signal),
    { enabled: !selected && !error },
  );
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
      />
    );
  return (
    <div className="space-y-5">
      <Header
        title="Campaign Management"
        description="Rencanakan, jalankan dan pantau campaign berdasarkan segmen RFM."
      >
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
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi
          label="Campaign sesuai filter"
          value={formatCount(list.data?.pagination?.totalData)}
          icon="campaign"
        />
        <Kpi
          label="Draft di halaman ini"
          value={
            list.data
              ? formatCount(rows.filter((c) => c.status === "draft").length)
              : "—"
          }
          icon="edit_note"
        />
        <Kpi
          label="Terjadwal/aktif di halaman ini"
          value={
            list.data
              ? formatCount(
                  rows.filter((c) => ["scheduled", "active"].includes(c.status))
                    .length,
                )
              : "—"
          }
          icon="event"
        />
        <Kpi
          label="Selesai di halaman ini"
          value={
            list.data
              ? formatCount(rows.filter((c) => c.status === "completed").length)
              : "—"
          }
          icon="check_circle"
        />
      </div>
      <section className={card + " space-y-4"}>
        <div className="flex flex-wrap justify-between gap-3">
          <h2 className="font-serif text-xl font-bold">Daftar campaign</h2>
          <Search
            value={search}
            onChange={(v) => filter(setSearch, v)}
            placeholder="Cari kode atau nama campaign"
          />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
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
          <Field label="Mode">
            <select
              className={input}
              value={mode}
              onChange={(e) => filter(setMode, e.target.value)}
            >
              <option value="all">Semua mode</option>
              {Object.entries(MODES).map(([k, v]) => (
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
        <div className="flex justify-between items-center">
          <p className="text-xs text-on-surface-variant">
            Filter periode mencakup campaign yang beririsan dengan tanggal
            pilihan.
          </p>
          <Button
            onClick={() => {
              setSearch("");
              setStatus("all");
              setMode("all");
              setStart("");
              setEnd("");
              setPage(1);
            }}
          >
            Reset filter
          </Button>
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
                "Segmen / analysis",
                "Penawaran",
                "Periode WIB",
                "Channel / mode",
                "Status",
                "Aksi",
              ]}
            >
              {rows.map((c) => (
                <tr key={c.id} className="hover:bg-surface-container-low/70">
                  <Cell>
                    <b>{c.campaignName}</b>
                    <p className="text-on-surface-variant mt-1">
                      {c.campaignCode}
                    </p>
                  </Cell>
                  <Cell>
                    <SegmentBadge
                      code={c.segment?.code}
                      name={c.segment?.name}
                    />
                    <p className="text-on-surface-variant mt-1">
                      #{c.analysisRunId}
                    </p>
                  </Cell>
                  <Cell>{promotionText(c)}</Cell>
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
                    <ModeBadge mode={c.deliveryMode} />
                  </Cell>
                  <Cell>
                    <Status value={c.status} />
                  </Cell>
                  <Cell>
                    <Button
                      icon="visibility"
                      onClick={() => setSelected(String(c.id))}
                    >
                      Detail
                    </Button>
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
