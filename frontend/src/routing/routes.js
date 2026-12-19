import { validRunId, SEGMENTS } from "../utils/analysisLogic.js";
export const MODULES = {
  dashboard: { title: "Dashboard", icon: "dashboard", step: 4 },
  customers: { title: "Customers", icon: "group", step: 5 },
  services: { title: "Services", icon: "spa", step: 5 },
  transaksi: { title: "Transaksi", icon: "receipt_long", step: 6 },
  "rfm-segmentasi": { title: "RFM & Segmentasi", icon: "analytics", step: 7 },
  "analysis-detail": {
    title: "Analysis Detail",
    icon: "troubleshoot",
    step: 8,
  },
  "strategi-promosi": {
    title: "Strategi Promosi",
    icon: "auto_awesome",
    step: 10,
  },
  campaign: { title: "Campaign", icon: "campaign", step: 11 },
  "ai-advisor-chatbot": { title: "AI Advisor", icon: "smart_toy", step: 13 },
  notifikasi: { title: "Notifikasi", icon: "notifications", step: 14 },
  laporan: { title: "Laporan", icon: "assessment", step: 15 },
  "manajemen-user": {
    title: "Manajemen User",
    icon: "manage_accounts",
    step: 16,
    ownerOnly: true,
  },
};
export const isPage = (page) =>
  ["landing-page", "login", "change-password", "signup"].includes(page) ||
  Object.hasOwn(MODULES, page);

export function readPage(location) {
  const hash = location.hash.replace(/^#/, "");
  const legacy = new URLSearchParams(location.search).get("page");
  const page = isPage(hash) ? hash : isPage(legacy) ? legacy : "landing-page";
  return page === "signup" ? "change-password" : page;
}

export function resolvePage(page, session) {
  if (page === "signup") page = "change-password";
  if (page === "landing-page" && !session.user?.mustChangePassword) return page;
  if (session.status === "checking" || session.status === "error")
    return "session-status";
  if (session.status !== "authenticated" || !session.user) return "login";
  if (session.user.mustChangePassword) return "change-password";
  if (page === "login") return "dashboard";
  if (
    Object.hasOwn(MODULES, page) &&
    MODULES[page].ownerOnly &&
    session.user.role !== "owner"
  )
    return "forbidden";
  return isPage(page) ? page : "dashboard";
}

export function readAnalysisSelection(location) {
  const page = readPage(location);
  if (!["rfm-segmentasi", "analysis-detail"].includes(page))
    return { id: null, segment: null, tab: null };
  const q = new URLSearchParams(location.search);
  const id = validRunId(q.get("analysisRunId"));
  const segment =
    page === "analysis-detail" &&
    SEGMENTS.some((s) => s.code === q.get("segment"))
      ? q.get("segment")
      : null;
  const tab =
    page === "analysis-detail" && q.get("analysisTab") === "insights"
      ? "insights"
      : null;
  return { id, segment, tab };
}
export function setAnalysisSelection(
  url,
  page,
  runId = null,
  segment = null,
  tab = null,
) {
  url.searchParams.delete("analysisRunId");
  url.searchParams.delete("segment");
  url.searchParams.delete("analysisTab");
  if (!["rfm-segmentasi", "analysis-detail"].includes(page)) return;
  const id = validRunId(runId);
  if (id) url.searchParams.set("analysisRunId", id);
  if (page === "analysis-detail" && SEGMENTS.some((s) => s.code === segment))
    url.searchParams.set("segment", segment);
  if (page === "analysis-detail" && tab === "insights")
    url.searchParams.set("analysisTab", tab);
}
