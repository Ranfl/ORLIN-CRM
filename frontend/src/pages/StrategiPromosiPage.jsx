import React, { useEffect, useState } from "react";
import { marketingApi } from "../api/marketing.js";
import { useResource } from "../hooks/useResource.js";
import {
  Button,
  Header,
  Resource,
  Tabs,
  Dialog,
  card,
} from "../components/CoreUI.jsx";
import {
  RunPicker,
  useMarketingRun,
  SegmentBadge,
} from "../components/marketing/MarketingShared.jsx";
import { SEGMENTS, formatCount, percentText } from "../utils/analysisLogic.js";

const variants = {
  AT_RISK: "bg-espresso-card text-white",
  LOYAL: "bg-surface-container-lowest text-on-surface",
  VVIP: "bg-primary-fixed text-on-surface",
  INACTIVE: "bg-[#e1ece5] text-on-surface",
};
const icons = {
  AT_RISK: "sync_problem",
  LOYAL: "workspace_premium",
  VVIP: "diamond",
  INACTIVE: "redeem",
};
export default function StrategiPromosiPage({
  user,
  onCreateCampaign,
  onNavigate,
  action,
  onConsumeAction,
}) {
  const [segment, setSegment] = useState("all"),
    [runId, setRunId] = useState(""),
    [selected, setSelected] = useState(null);
  useEffect(() => {
    if (action?.mode === "context") {
      setRunId(String(action.id || ""));
      setSegment(
        SEGMENTS.some((s) => s.code === action.segment)
          ? action.segment
          : "all",
      );
      onConsumeAction?.();
    }
  }, [action, onConsumeAction]);
  const list = useResource(["strategies", segment], (signal) =>
    marketingApi.strategies(segment, signal),
  );
  const context = useMarketingRun(runId);
  const detail = useResource(
    ["strategy", selected],
    (signal) => marketingApi.strategy(selected, signal),
    { enabled: !!selected },
  );
  const distribution = context.summary.data?.segmentDistribution;
  function start(s) {
    onCreateCampaign({
      strategyId: String(s.id),
      segmentCode: s.segment?.code,
      analysisRunId: runId,
    });
  }
  const canCreate = (s) =>
    user.role === "owner" &&
    context.run?.status === "completed" &&
    s.isActive &&
    s.segment?.isActive;
  return (
    <div className="space-y-6">
      <Header
        title="Playbook Strategi Promosi"
        description="Strategi CRM berdasarkan karakteristik empat segmen pelanggan."
      >
        <Button icon="campaign" onClick={() => onNavigate("campaign")}>
          Campaign
        </Button>
        <Button
          icon="refresh"
          onClick={() => {
            list.reload();
            context.detail.reload();
            context.summary.reload();
          }}
        >
          Muat ulang
        </Button>
      </Header>
      <div className="rounded-3xl bg-espresso-card text-white p-6 sm:p-8 flex flex-col lg:flex-row gap-5 justify-between">
        <div className="max-w-xl">
          <span className="material-symbols-outlined text-terracotta-light text-3xl">
            auto_awesome
          </span>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold mt-2">
            Dari segmentasi ke strategi
          </h2>
          <p className="text-sm text-white/75 mt-3">
            K-Means menentukan kelompok pelanggan, bukan besaran promosi. Pilih
            hasil analisis sebagai dasar strategi; keputusan penawaran, periode
            dan channel tetap di tangan Owner.
          </p>
        </div>
        <div className="bg-surface-container-lowest text-on-surface rounded-2xl p-4 w-full lg:max-w-md">
          <RunPicker value={runId} onChange={setRunId} context={context} />
        </div>
      </div>
      {!!runId && context.run?.status === "completed" && (
        <Resource resource={context.summary}>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {SEGMENTS.map((s) => {
              const row = distribution?.find((r) => r.code === s.code);
              return (
                <div key={s.code} className={card + " !p-4"}>
                  <SegmentBadge code={s.code} />
                  <p className="font-serif text-2xl font-bold mt-2">
                    {formatCount(row?.total)}
                  </p>
                  <p className="text-[11px] text-on-surface-variant">
                    {percentText(row?.percentage)} · pelanggan dalam snapshot
                  </p>
                </div>
              );
            })}
          </div>
        </Resource>
      )}
      <Tabs
        value={segment}
        onChange={setSegment}
        options={[
          ["all", "Semua strategi"],
          ...SEGMENTS.map((s) => [s.code, s.label]),
        ]}
      />
      <Resource
        resource={list}
        empty={!list.data?.strategies?.length}
        message="Tidak ada strategi aktif untuk segment ini."
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {list.data?.strategies?.map((s) => {
            const code = s.segment?.code,
              row = distribution?.find((r) => r.code === code),
              dark = code === "AT_RISK";
            return (
              <article
                key={s.id}
                className={
                  "rounded-3xl p-6 border border-outline-variant/20 shadow-xs space-y-4 " +
                  (variants[code] || variants.LOYAL)
                }
              >
                <div className="flex justify-between items-start gap-3">
                  <span className="material-symbols-outlined text-3xl">
                    {icons[code] || "campaign"}
                  </span>
                  <SegmentBadge code={code} name={s.segment?.name} />
                </div>
                <div>
                  <p
                    className={
                      "text-xs font-semibold " +
                      (dark ? "text-white/70" : "text-on-surface-variant")
                    }
                  >
                    {s.objective}
                  </p>
                  <h2 className="font-serif text-2xl font-bold mt-1">
                    {s.strategyName}
                  </h2>
                </div>
                <p className="text-sm whitespace-pre-wrap break-words">
                  {s.description || "Deskripsi belum tersedia."}
                </p>
                <p className="text-xs font-semibold">
                  {runId
                    ? formatCount(row?.total) +
                      " pelanggan dalam analysis #" +
                      runId
                    : "Pilih analysis run untuk melihat jumlah pelanggan"}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    icon="visibility"
                    onClick={() => setSelected(String(s.id))}
                  >
                    Detail strategi
                  </Button>
                  {user.role === "owner" && (
                    <Button
                      primary
                      icon="add"
                      disabled={!canCreate(s)}
                      onClick={() => start(s)}
                    >
                      Buat campaign
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </Resource>
      {selected && (
        <Dialog
          title="Detail strategi promosi"
          onClose={() => setSelected(null)}
        >
          <Resource resource={detail}>
            {detail.data?.strategy &&
              (() => {
                const s = detail.data.strategy;
                return (
                  <div className="space-y-4">
                    <SegmentBadge
                      code={s.segment?.code}
                      name={s.segment?.name}
                    />
                    <h3 className="font-serif text-xl font-bold">
                      {s.strategyName}
                    </h3>
                    <p className="text-xs font-semibold text-primary">
                      {s.objective}
                    </p>
                    <p className="text-sm whitespace-pre-wrap break-words">
                      {s.description || "—"}
                    </p>
                    <p className="text-xs text-on-surface-variant">
                      Karakter segmen: {s.segment?.description || "—"}
                    </p>
                    <p className="text-xs text-on-surface-variant">
                      Strategi master {s.isActive ? "aktif" : "nonaktif"}. Tidak
                      otomatis membuat diskon atau campaign.
                    </p>
                    {user.role === "owner" && (
                      <Button
                        primary
                        disabled={!canCreate(s)}
                        onClick={() => {
                          setSelected(null);
                          start(s);
                        }}
                      >
                        Gunakan strategi
                      </Button>
                    )}
                  </div>
                );
              })()}
          </Resource>
        </Dialog>
      )}
    </div>
  );
}
