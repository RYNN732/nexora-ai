import assert from "node:assert/strict";
import { test } from "node:test";
import { POST } from "../app/api/chat/route";
import { anthropic } from "../lib/ai/anthropic";
import { gemini } from "../lib/ai/gemini";
import { readSSE } from "../lib/ai/sse";
import { makeTitle, toApiMessages } from "../lib/client/storage";
import { rateLimited } from "../lib/server/guard";
import { validateChatBody } from "../lib/server/validate";

// Testler gerçek API'ye bağlanmaz; yalnızca ağ katmanı taklit edilir.
const bytes = (text: string, size = 7) => {
  const data = new TextEncoder().encode(text);
  return new ReadableStream<Uint8Array>({
    start(c) { for (let i = 0; i < data.length; i += size) c.enqueue(data.slice(i, i + size)); c.close(); },
  });
};
const sse = (...events: object[]) => events.map((e) => `data: ${JSON.stringify(e)}\r\n\r\n`).join("");
const mockFetch = (body: string, status = 200) => {
  globalThis.fetch = async () => new Response(bytes(body), { status });
};
const collect = async (it: AsyncIterable<string>) => { let s = ""; for await (const x of it) s += x; return s; };
const request = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost:3000/api/chat", {
    method: "POST", body: JSON.stringify(body),
    headers: { "content-type": "application/json", host: "localhost:3000", ...headers },
  });
const good = { provider: "anthropic", model: "claude-sonnet-5-5", mode: "chat", messages: [{ role: "user", content: "selam" }] };
const delta = (text: string) => ({ type: "content_block_delta", delta: { type: "text_delta", text } });

test("SSE: bölünmüş Türkçe karakterler korunur", async () => {
  const out: string[] = [];
  for await (const d of readSSE(bytes("data: çğışöü\n\ndata: İ", 3))) out.push(d);
  assert.deepEqual(out, ["çğışöü", "İ"]);
});

test("Anthropic akışı ayrıştırılır; yarım akış hata verir", async () => {
  mockFetch(sse(delta("Mer"), delta("haba"), { type: "message_stop" }));
  assert.equal(await collect(anthropic.stream({ model: "m", system: "s", messages: [] })), "Merhaba");
  mockFetch(sse(delta("Mer")));
  await assert.rejects(collect(anthropic.stream({ model: "m", system: "s", messages: [] })), /koptu/);
});

test("Gemini akışı ayrıştırılır, düşünce parçaları atlanır", async () => {
  mockFetch(sse({ candidates: [{ content: { parts: [{ text: "x", thought: true }, { text: "Selam" }] }, finishReason: "STOP" }] }));
  assert.equal(await collect(gemini.stream({ model: "m", system: "s", messages: [] })), "Selam");
});

test("API: anahtar yoksa 503, yabancı origin 403, bozuk gövde 400", async () => {
  delete process.env.ANTHROPIC_API_KEY;
  const res = await POST(request(good));
  assert.equal(res.status, 503);
  assert.match((await res.json()).error, /ANTHROPIC_API_KEY/);
  assert.equal((await POST(request(good, { origin: "https://kotu.example" }))).status, 403);
  assert.equal((await POST(request({ ...good, messages: [] }))).status, 400);
});

test("API: akış NDJSON olarak döner; sağlayıcı hatası anahtarı sızdırmaz", async () => {
  process.env.ANTHROPIC_API_KEY = "test-gizli";
  mockFetch(sse(delta("A"), delta("B"), { type: "message_stop" }));
  const lines = (await (await POST(request(good))).text()).trim().split("\n").map((l) => JSON.parse(l));
  assert.deepEqual(lines, [{ text: "A" }, { text: "B" }, { done: true }]);
  mockFetch("test-gizli geçersiz", 401);
  const log = console.error; console.error = () => {};
  const res = await POST(request(good));
  console.error = log;
  const text = await res.text();
  assert.equal(res.status, 502);
  assert.ok(!text.includes("test-gizli"));
});

test("Doğrulama, başlık, mesaj birleştirme ve hız sınırı", () => {
  assert.equal(typeof validateChatBody({ ...good, messages: [{ role: "system", content: "x" }] }), "string");
  assert.equal(makeTitle("a".repeat(60)).length, 41);
  assert.deepEqual(toApiMessages([
    { id: "1", role: "user", content: "a" }, { id: "2", role: "assistant", content: "" }, { id: "3", role: "user", content: "b" },
  ]), [{ role: "user", content: "a\n\nb" }]);
  const t = Date.now() + 120_000;
  for (let i = 0; i < 20; i++) assert.equal(rateLimited(t), false);
  assert.equal(rateLimited(t), true);
});
