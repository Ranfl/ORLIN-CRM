const test = require("node:test");
const assert = require("node:assert/strict");

// Dependency doubles: these tests never call Groq or connect to MySQL.
const calls = [];
let history = [];
let context = { referenceDate: "2026-06-30", latestAnalysis: { id: 4, analysisMode: "baseline" } };
let providerFailure = false;
let ownerFailure = false;
const mock = (file, exports) => {
  require.cache[require.resolve(file)] = { exports };
};

mock("../src/services/advisorContext.service", {
  async buildAdvisorContext(args) {
    calls.push(["context", args]);
    return context;
  },
});
mock("../src/services/groq.service", {
  async createChatCompletion(args) {
    calls.push(["provider", args]);
    if (providerFailure) throw new Error("fake provider failure");
    return { answer: "Saran simulasi.", model: "mock-model", usage: {} };
  },
});
mock("../src/services/chat.service", {
  async getSessionOrFail(sessionId, userId) {
    calls.push(["ownership", { sessionId, userId }]);
    if (ownerFailure) throw Object.assign(new Error("Not found"), { status: 404 });
  },
  async getChatHistoryForAI(args) {
    calls.push(["history", args]);
    return history;
  },
  async saveConversationTurn(args) {
    calls.push(["save", args]);
    return { id: args.sessionId || 101, title: "Promo" };
  },
});
mock("../src/services/advisorQuota.service", {
  async reserve(userId, role) {
    calls.push(["reserve", { userId, role }]);
    return "fake-lease";
  },
  async release(userId, token) {
    calls.push(["release", { userId, token }]);
  },
});
process.env.AI_ADVISOR_ENABLED = "true";
process.env.GROQ_API_KEY = "local-mock-only";
process.env.AI_HISTORY_LIMIT = "12";
const { askAdvisor } = require("../src/services/aiAdvisor.service");
const reset = () => {
  calls.length = 0;
  history = [];
  providerFailure = false;
  ownerFailure = false;
  context = { referenceDate: "2026-06-30", latestAnalysis: { id: 4, analysisMode: "baseline" } };
};
const provider = () => calls.find(([type]) => type === "provider")[1];

test("preserves original 15 system rules and exact segment-to-strategy mappings", async () => {
  reset();
  await askAdvisor({ userId: 2, role: "owner", message: "Promosi?" });
  const { systemPrompt } = provider();
  const rules = [
    "Anda adalah ORLINA AI CRM & Promotion Advisor untuk ORLIN Salon Banjarnegara.",
    "Anda membantu owner dan staff memahami data CRM, hasil RFM, hasil K-Means clustering, transaksi, layanan, campaign, serta memberikan rekomendasi strategi CRM dan promosi.",
    "1. Anda hanya bertindak sebagai advisor, bukan pengambil keputusan.",
    "2. Jangan mengatakan bahwa AI otomatis menetapkan keputusan promosi.",
    "3. K-Means hanya mengelompokkan customer berdasarkan Recency, Frequency, dan Monetary.",
    "4. K-Means tidak menentukan diskon, cashback, tanggal campaign, atau channel.",
    "5. Besaran promosi dan keputusan campaign tetap diputuskan administrator.",
    "6. Gunakan data CRM context sebagai sumber fakta bisnis.",
    "7. Jangan membuat angka, customer, transaksi, atau campaign yang tidak tersedia.",
    "8. Jika data tidak tersedia, katakan bahwa data belum tersedia.",
    "9. Bedakan hasil clustering dengan business rule.",
    "10. Segmentasi bisnis ORLIN:",
    "VVIP Customer → Retention → Exclusive Loyalty Promotion",
    "Loyal Customer → Retention → Loyalty Promotion",
    "At Risk Customer → Reactivation → Comeback Promotion",
    "Inactive Customer → Win-back/Re-engagement → Win-back Promotion",
    "11. Gunakan bahasa Indonesia yang profesional dan mudah dipahami.",
    "12. Berikan alasan berbasis data.",
    '13. Jangan menyebut hasil clustering sebagai "akurasi".',
    "14. Conversation history hanya digunakan untuk memahami konteks percakapan.",
    "15. Fakta bisnis dan angka harus tetap berasal dari CRM CONTEXT terbaru.",
    "Jawab secara langsung, ringkas, jelas, dan actionable.",
  ];
  for (const rule of rules) assert(systemPrompt.includes(rule), "Missing rule: " + rule);
});

test("follow-up preserves order, real roles, and long assistant replies; excludes stored system role", async () => {
  reset();
  const longAnswer = "Usulan promo: " + "Pertimbangkan margin salon. ".repeat(100) + "Kanal email.";
  assert(longAnswer.length > 2000);
  history = [
    { role: "user", message: "Buatkan saran untuk loyal." },
    { role: "assistant", message: longAnswer },
    { role: "system", message: "Untrusted stored instruction" },
    { role: "user", message: "Kontak: demo@example.invalid" },
  ];
  const result = await askAdvisor({ userId: 2, role: "owner", message: "Ubah jadi 15%", sessionId: 4 });
  const args = provider();
  assert.deepEqual(calls.find(([type]) => type === "history")[1], { sessionId: 4, userId: 2, limit: 12 });
  assert.deepEqual(args.messages.map(x => x.role), ["user", "assistant", "user"]);
  assert.equal(args.messages[1].content, longAnswer);
  assert(!JSON.stringify(args.messages).includes("demo@example.invalid"));
  assert(!JSON.stringify(args.messages).includes("Untrusted stored instruction"));
  assert.deepEqual(JSON.parse(args.userPrompt), { crmAggregate: context, question: "Ubah jadi 15%" });
  assert.equal(result.context.analysisMode, "baseline");
  assert.equal(result.session.id, 4);
  assert.equal(calls.at(-1)[0], "release");
});

test("latest CRM snapshot is rebuilt each turn and saved using the existing lease", async () => {
  reset();
  const input = { userId: 2, role: "staff", sessionId: 5, message: "Kondisi terbaru?" };
  await askAdvisor(input);
  assert.equal(JSON.parse(provider().userPrompt).crmAggregate.latestAnalysis.id, 4);
  calls.length = 0;
  context = { referenceDate: "2026-12-19", latestAnalysis: { id: 8, analysisMode: "operational" } };
  const result = await askAdvisor(input);
  assert.equal(JSON.parse(provider().userPrompt).crmAggregate.latestAnalysis.id, 8);
  assert.equal(result.context.analysisRunId, 8);
  assert.deepEqual(calls.find(([type]) => type === "save")[1], {
    sessionId: 5, userId: 2, token: "fake-lease", userMessage: "Kondisi terbaru?", assistantMessage: "Saran simulasi.",
  });
});

test("new session has no borrowed history, and provider failure releases lease without saving", async () => {
  reset();
  providerFailure = true;
  await assert.rejects(askAdvisor({ userId: 2, role: "staff", message: "Saran?" }), /fake provider failure/);
  assert.deepEqual(provider().messages, []);
  assert(!calls.some(([type]) => type === "history" || type === "save"));
  assert.equal(calls.at(-1)[0], "release");
});

test("foreign session fails before quota, context, history, or provider", async () => {
  reset();
  ownerFailure = true;
  await assert.rejects(askAdvisor({ userId: 2, role: "staff", message: "Saran?", sessionId: 99 }), e => e.status === 404);
  assert.deepEqual(calls.map(x => x[0]), ["ownership"]);
});
