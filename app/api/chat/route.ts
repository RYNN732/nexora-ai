import { providers } from "../../../lib/ai/registry";
import { ProviderError } from "../../../lib/ai/types";
import { rateLimited, sameOrigin } from "../../../lib/server/guard";
import { SYSTEM_PROMPTS } from "../../../lib/server/prompts";
import { validateChatBody } from "../../../lib/server/validate";

export const runtime = "nodejs";

const fail = (error: string, status: number) => Response.json({ error }, { status });
const publicMessage = (e: unknown) =>
  e instanceof ProviderError ? e.message : "Sağlayıcıya ulaşılamadı.";

export async function POST(req: Request) {
  // JSON zorunluluğu, siteler arası basit form isteklerini de engeller.
  if (!sameOrigin(req) || !req.headers.get("content-type")?.startsWith("application/json"))
    return fail("İstek reddedildi.", 403);
  if (rateLimited()) return fail("Çok fazla istek. Bir dakika sonra tekrar deneyin.", 429);

  const body = validateChatBody(await req.json().catch(() => null));
  if (typeof body === "string") return fail(body, 400);

  const provider = providers.find((p) => p.id === body.provider);
  if (!provider || !provider.models().includes(body.model)) return fail("Bilinmeyen model.", 400);
  if (!provider.isConfigured())
    return fail(`${provider.label} yapılandırılmamış. .env.local dosyasına ${provider.envKey} ekleyip sunucuyu yeniden başlatın.`, 503);

  const abort = new AbortController();
  req.signal.addEventListener("abort", () => abort.abort());
  const chunks = provider.stream({
    model: body.model, system: SYSTEM_PROMPTS[body.mode], messages: body.messages, signal: abort.signal,
  });

  // İlk parçayı beklemek, bağlantı hatalarını doğru HTTP koduyla döndürmeyi sağlar.
  let first: IteratorResult<string>;
  try {
    first = await chunks.next();
  } catch (e) {
    console.error("[chat]", e);
    return fail(publicMessage(e), 502);
  }

  // NDJSON: her satır {text} | {error} | {done}
  const encoder = new TextEncoder();
  const line = (o: object) => encoder.encode(JSON.stringify(o) + "\n");
  let pending: IteratorResult<string> | null = first;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const next = pending ?? (await chunks.next());
        pending = null;
        if (next.done) { controller.enqueue(line({ done: true })); controller.close(); }
        else controller.enqueue(line({ text: next.value }));
      } catch (e) {
        if (abort.signal.aborted) return;
        console.error("[chat]", e);
        controller.enqueue(line({ error: publicMessage(e) }));
        controller.close();
      }
    },
    cancel() { abort.abort(); },
  });

  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
