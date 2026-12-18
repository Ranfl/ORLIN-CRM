const GroqModule = require("groq-sdk");
const Groq = GroqModule.default || GroqModule;
const { config, redact } = require("../utils/advisorPolicy");
const { httpError } = require("../utils/account");
async function createChatCompletion({ systemPrompt, messages, userPrompt }) {
  const c = config();
  try {
    const client = new Groq({
      apiKey: process.env.GROQ_API_KEY,
      timeout: 25000,
      maxRetries: 0,
    });
    const completion = await client.chat.completions.create({
      model: c.model,
      messages: [
        { role: "system", content: systemPrompt },
        ...(messages || []),
        { role: "user", content: userPrompt },
      ],
      temperature: c.temperature,
      max_completion_tokens: c.tokens,
      stream: false,
    });
    const answer = completion?.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim())
      throw httpError(502, "AI Advisor tidak menghasilkan respons.");
    return {
      answer: redact(answer.trim()).slice(0, 12000),
      model: completion.model || c.model,
      usage: {
        promptTokens: completion.usage?.prompt_tokens || 0,
        completionTokens: completion.usage?.completion_tokens || 0,
        totalTokens: completion.usage?.total_tokens || 0,
      },
    };
  } catch (e) {
    const status = Number(e.status);
    console.error("[AI] Provider request failed", {
      status: Number.isInteger(status) ? status : null,
    });
    if (status === 429)
      throw httpError(
        429,
        "Batas penggunaan AI sedang tercapai. Silakan coba kembali.",
      );
    if (status >= 500 || !status)
      throw httpError(
        503,
        "Layanan AI sedang tidak tersedia. Coba lagi nanti.",
      );
    throw httpError(
      502,
      "Layanan AI menolak permintaan atau respons tidak valid.",
    );
  }
}
module.exports = { createChatCompletion };
