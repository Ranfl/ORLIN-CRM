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
        title="Strategi Promosi"
        description="Pilih hasil analisis dan strategi CRM untuk menyiapkan campaign."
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
      <section className={card + " space-y-3"}>
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4 items-start">
          <RunPicker value={runId} onChange={setRunId} context={context} />
          <div className="bg-surface-container-low rounded-xl p-4 text-sm">
            <p className="font-semibold">
              Keputusan promosi tetap di tangan Owner.
            </p>
            <p className="text-on-surface-variant mt-1">
              Segmentasi menunjukkan kelompok pelanggan; pilih penawaran,
              periode dan channel secara manual.
            </p>
          </div>
        </div>
        {!!runId && context.run?.status === "completed" && (
          <Resource resource={context.summary}>
            <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-outline-variant/20 pt-3 text-sm">
              {SEGMENTS.map((s) => {
                const row = distribution?.find((r) => r.code === s.code);
                return (
                  <span key={s.code} className="inline-flex gap-2 items-center">
                    <SegmentBadge code={s.code} />
                    <b>
                      {formatCount(row?.total ?? (distribution ? 0 : null))}
                    </b>
                    <span className="text-xs text-on-surface-variant">
                      {percentText(
                        row?.percentage ?? (distribution ? 0 : null),
                      )}
                    </span>
                  </span>
                );
              })}
            </div>
          </Resource>
        )}
      </section>
      {user.role === "owner" && !runId && (
        <p className="text-xs text-on-surface-variant">
          Pilih analysis run untuk mengaktifkan Buat campaign.
        </p>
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
        message="Tidak ada strategi aktif untuk segmen ini."
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {list.data?.strategies?.map((s) => {
            const code = s.segment?.code;
            return (
              <article key={s.id} className={card + " flex flex-col gap-3"}>
                <div className="flex justify-between items-start gap-3">
                  <SegmentBadge code={code} name={s.segment?.name} />
                  <span className="text-xs text-on-surface-variant">
                    {s.objective}
                  </span>
                </div>
                <h2 className="text-lg font-bold">{s.strategyName}</h2>
                <p className="text-sm text-on-surface-variant whitespace-pre-wrap break-words flex-1">
                  {s.description || "Deskripsi belum tersedia."}
                </p>
                <div className="flex flex-wrap gap-2 pt-3 border-t border-outline-variant/20">
                  <Button
                    icon="visibility"
                    onClick={() => setSelected(String(s.id))}
                  >
                    Detail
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
