import { envList, postStream } from "./http";
import { readSSE } from "./sse";
import { ProviderError, type TextProvider } from "./types";

export const gemini: TextProvider = {
  id: "gemini",
  label: "Google Gemini",
  envKey: "GEMINI_API_KEY",
  models: () => envList("GEMINI_MODELS", ["gemini-3.8-flash"]),
  isConfigured: () => Boolean(process.env.GEMINI_API_KEY),
  async *stream({ model, system, messages, signal }) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
    const body = await postStream(this.label, url, { "x-goog-api-key": process.env.GEMINI_API_KEY! }, {
      systemInstruction: { parts: [{ text: system }] },
      contents: messages.map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      })),
    }, signal);
    let reason: string | undefined;
    for await (const data of readSSE(body)) {
      const chunk = JSON.parse(data);
      if (chunk.error || chunk.promptFeedback?.blockReason)
        throw new ProviderError("Gemini isteği engelledi veya hata döndürdü.");
      const candidate = chunk.candidates?.[0];
      for (const part of candidate?.content?.parts ?? [])
        if (part.text && !part.thought) yield part.text as string;
      reason = candidate?.finishReason ?? reason;
    }
    if (!reason) throw new ProviderError("Gemini bağlantısı yanıt tamamlanmadan koptu.");
    if (reason === "MAX_TOKENS") yield "\n\n_(Yanıt uzunluk sınırında kesildi.)_";
    else if (reason !== "STOP") yield `\n\n_(Yanıt erken sonlandı: ${reason})_`;
  },
};
