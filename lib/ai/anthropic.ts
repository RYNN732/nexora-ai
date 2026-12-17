import { envList, postStream } from "./http";
import { readSSE } from "./sse";
import { ProviderError, type TextProvider } from "./types";

export const anthropic: TextProvider = {
  id: "anthropic",
  label: "Anthropic Claude",
  envKey: "ANTHROPIC_API_KEY",
  models: () => envList("ANTHROPIC_MODELS", ["claude-sonnet-5-5", "claude-haiku-5-5"]),
  isConfigured: () => Boolean(process.env.ANTHROPIC_API_KEY),
  async *stream({ model, system, messages, signal }) {
    const body = await postStream(this.label, "https://api.anthropic.com/v1/messages",
      { "x-api-key": process.env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01" },
      { model, system, messages, max_tokens: 8192, stream: true }, signal);
    let finished = false;
    for await (const data of readSSE(body)) {
      const event = JSON.parse(data);
      if (event.type === "content_block_delta" && event.delta?.type === "text_delta") yield event.delta.text;
      else if (event.type === "message_delta" && event.delta?.stop_reason === "max_tokens")
        yield "\n\n_(Yanıt uzunluk sınırında kesildi.)_";
      else if (event.type === "message_delta" && event.delta?.stop_reason === "refusal")
        yield "\n\n_(Model bu isteği yanıtlamayı reddetti.)_";
      else if (event.type === "message_stop") finished = true;
      else if (event.type === "error") throw new ProviderError("Anthropic akışı hata ile sonlandı.");
    }
    if (!finished) throw new ProviderError("Anthropic bağlantısı yanıt tamamlanmadan koptu.");
  },
};
