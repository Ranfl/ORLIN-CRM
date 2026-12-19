import { SEGMENTS, isDateOnly, validRunId } from "./analysisLogic.js";
import { wibLocal, money } from "./coreLogic.js";
export const MODES = { simulation: "Simulasi", test: "Test", live: "Live" };
export const TYPES = {
  discount: "Diskon",
  cashback: "Cashback",
  voucher: "Voucher",
  bundling: "Bundling",
  other: "Lainnya",
};
export const CHANNELS = { whatsapp: "WhatsApp", email: "Email" };
export const CAMPAIGN_STATES = {
  draft: "Draft",
  scheduled: "Terjadwal",
  active: "Aktif",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};
export const LOG_STATES = {
  pending: "Menunggu",
  simulated: "Disimulasikan",
  sent: "Sent (provider)",
  failed: "Gagal",
};
const yes = (v) => v === true || v === 1;
export const campaignChannels = (c) =>
  Object.keys(CHANNELS).filter((ch) => yes(c?.[ch + "Enabled"]));
export const promotionText = (c) =>
  [
    TYPES[c.promotionType] || c.promotionType,
    c.promotionValue != null
      ? c.promotionUnit === "percent"
        ? String(c.promotionValue).replace(/\.00$/, "") + "%"
        : money(c.promotionValue)
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
export function initialCampaign(c = null, intent = {}, now = Date.now()) {
  return {
    campaignName: c?.campaignName ?? "",
    analysisRunId: String(c?.analysisRunId ?? intent.analysisRunId ?? ""),
    segmentCode: c?.segment?.code ?? intent.segmentCode ?? "",
    promotionStrategyId: String(
      c?.promotionStrategyId ?? intent.strategyId ?? "",
    ),
    promotionType: c?.promotionType ?? "discount",
    promotionValue: String(c?.promotionValue ?? ""),
    promotionUnit: c?.promotionUnit ?? "percent",
    offerDescription: c?.offerDescription ?? "",
    startDatetime: c
      ? wibLocal(c.startDatetime).slice(0, 19)
      : wibLocal(now + 3600000).slice(0, 16),
    endDatetime: c
      ? wibLocal(c.endDatetime).slice(0, 19)
      : wibLocal(now + 8 * 86400000).slice(0, 16),
    whatsappEnabled: c ? yes(c.whatsappEnabled) : true,
    emailEnabled: c ? yes(c.emailEnabled) : false,
    whatsappMessage: c?.whatsappMessage ?? "",
    emailSubject: c?.emailSubject ?? "",
    emailBody: c?.emailBody ?? "",
    deliveryMode: c?.deliveryMode ?? "simulation",
  };
}
export function campaignDatetime(value) {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(
    value || "",
  );
  if (!m || !isDateOnly(m[1]) || +m[2] > 23 || +m[3] > 59 || +(m[4] || 0) > 59)
    throw new Error("Tanggal/jam campaign tidak valid.");
  return m[1] + "T" + m[2] + ":" + m[3] + ":" + (m[4] || "00") + "+07:00";
}
function field(value, max, label, required = false, multiline = false) {
  const s = String(value ?? "");
  if (
    s.length > max ||
    (multiline
      ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/
      : /[\u0000-\u001f\u007f]/
    ).test(s)
  )
    throw new Error(label + " tidak valid (maksimal " + max + " karakter).");
  if (required && !s.trim()) throw new Error(label + " wajib diisi.");
  return s.trim() || null;
}
export function campaignPayload(f, { run, strategies, now = Date.now() } = {}) {
  const analysisRunId = validRunId(f.analysisRunId);
  if (
    !analysisRunId ||
    String(run?.id) !== analysisRunId ||
    run?.status !== "completed"
  )
    throw new Error("Pilih analysis run completed yang telah diverifikasi.");
  if (!SEGMENTS.some((s) => s.code === f.segmentCode))
    throw new Error("Pilih segment pelanggan.");
  const strategyId = f.promotionStrategyId
    ? validRunId(f.promotionStrategyId)
    : null;
  if (
    f.promotionStrategyId &&
    (!strategyId ||
      !strategies?.some(
        (s) =>
          String(s.id) === strategyId &&
          s.segment?.code === f.segmentCode &&
          yes(s.isActive),
      ))
  )
    throw new Error("Strategi aktif harus sesuai dengan segment.");
  if (
    !Object.hasOwn(TYPES, f.promotionType) ||
    !Object.hasOwn(MODES, f.deliveryMode)
  )
    throw new Error("Jenis promosi atau mode tidak valid.");
  const startDatetime = campaignDatetime(f.startDatetime),
    endDatetime = campaignDatetime(f.endDatetime);
  const start = Date.parse(startDatetime),
    end = Date.parse(endDatetime);
  if (start <= now || end <= start || end - start > 366 * 86400000)
    throw new Error(
      "Waktu mulai harus di masa depan, selesai setelah mulai, maksimal 366 hari (WIB).",
    );
  if (
    typeof f.whatsappEnabled !== "boolean" ||
    typeof f.emailEnabled !== "boolean" ||
    (!f.whatsappEnabled && !f.emailEnabled)
  )
    throw new Error("Aktifkan minimal satu channel.");
  const value = String(f.promotionValue ?? "").trim();
  const promotionUnit = value ? f.promotionUnit : null;
  if (value) {
    const m = /^(\d{1,13})(?:\.(\d{1,2}))?$/.exec(value);
    if (!m || !["percent", "amount"].includes(promotionUnit))
      throw new Error(
        "Nominal positif maksimal 13 digit dan 2 desimal, dengan unit.",
      );
    const cents = BigInt(m[1]) * 100n + BigInt((m[2] || "").padEnd(2, "0"));
    if (cents === 0n || (promotionUnit === "percent" && cents > 10000n))
      throw new Error("Nominal harus positif; persentase maksimal 100%.");
  } else if (["discount", "cashback"].includes(f.promotionType))
    throw new Error("Diskon/cashback memerlukan nominal dan unit.");
  return {
    campaignName: field(f.campaignName, 150, "Nama campaign", true),
    analysisRunId,
    segmentCode: f.segmentCode,
    promotionStrategyId: strategyId,
    promotionType: f.promotionType,
    promotionValue: value || null,
    promotionUnit,
    offerDescription: field(
      f.offerDescription,
      5000,
      "Deskripsi penawaran",
      !value && ["voucher", "bundling", "other"].includes(f.promotionType),
      true,
    ),
    startDatetime,
    endDatetime,
    whatsappEnabled: f.whatsappEnabled,
    emailEnabled: f.emailEnabled,
    whatsappMessage: f.whatsappEnabled
      ? field(f.whatsappMessage, 4096, "Pesan WhatsApp", true, true)
      : null,
    emailSubject: f.emailEnabled
      ? field(f.emailSubject, 255, "Subject email", true)
      : null,
    emailBody: f.emailEnabled
      ? field(f.emailBody, 10000, "Isi email", true, true)
      : null,
    deliveryMode: f.deliveryMode,
  };
}
export function actionPolicy(
  detail,
  preview,
  readiness,
  summary,
  owner,
  now = Date.now(),
) {
  const c = detail?.campaign || {},
    draft = c.status === "draft",
    frozen = detail?.targetFrozen === true,
    logs = summary?.summary;
  const mode = c.deliveryMode,
    simulated =
      Number(logs?.whatsapp?.simulated || 0) +
      Number(logs?.email?.simulated || 0);
  const start = Date.parse(c.startDatetime),
    end = Date.parse(c.endDatetime),
    validPeriod = Number.isFinite(start) && Number.isFinite(end) && start < end;
  const completePeriod = validPeriod && now >= end,
    before = validPeriod && now < start;
  const validMode = readiness?.mode === mode;
  const live =
    validMode &&
    readiness.actualDeliveryEnabled === true &&
    readiness.liveReady === true;
  return {
    edit: !!(owner && draft && !frozen && logs && logs.total === 0),
    freeze: !!(owner && draft && !frozen && preview?.eligibleTargets > 0),
    simulate: !!(
      owner &&
      mode === "simulation" &&
      draft &&
      frozen &&
      logs &&
      logs.total === 0
    ),
    test: !!(
      owner &&
      draft &&
      mode === "test" &&
      frozen &&
      validMode &&
      readiness.actualDeliveryEnabled === true &&
      readiness.testReady === true
    ),
    schedule: !!(
      owner &&
      draft &&
      frozen &&
      before &&
      ((mode === "simulation" && simulated > 0) || (mode === "live" && live))
    ),
    start: !!(
      owner &&
      c.status === "scheduled" &&
      frozen &&
      validPeriod &&
      !before &&
      !completePeriod &&
      ((mode === "simulation" && simulated > 0) || (mode === "live" && live))
    ),
    complete: !!(
      owner &&
      mode !== "test" &&
      c.status === "active" &&
      completePeriod
    ),
    cancel: !!(owner && ["draft", "scheduled", "active"].includes(c.status)),
  };
}
export function maskRecipient(value) {
  if (!value || value === "N/A") return "—";
  const text = String(value);
  if (text.includes("@")) {
    const [name, domain] = text.split("@");
    return (name[0] || "*") + "***@" + domain;
  }
  return "•••• " + text.slice(-4);
}
export function dateFilterError(startDate, endDate) {
  return (startDate && !isDateOnly(startDate)) ||
    (endDate && !isDateOnly(endDate)) ||
    (startDate && endDate && startDate > endDate)
    ? "Periode filter tidak valid."
    : "";
}

// Presentation only: show permitted operations first, retain disabled operations for context.
// Does not authorize or execute mutations; actionPolicy and backend remain authoritative.
export function campaignActionGroups(mode, allowed) {
  const keys =
    mode === "simulation"
      ? ["freeze", "simulate", "schedule", "start", "complete", "cancel"]
      : mode === "test"
        ? ["freeze", "test", "cancel"]
        : mode === "live"
          ? ["freeze", "schedule", "start", "complete", "cancel"]
          : [];
  return {
    ready: keys.filter((key) => allowed?.[key] === true),
    blocked: keys.filter((key) => allowed?.[key] !== true),
  };
}
