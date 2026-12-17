/** /api/chat uç noktasından gelen NDJSON akışını okur. */
export async function streamChat(body: unknown, signal: AbortSignal, onText: (t: string) => void): Promise<void> {
  const res = await fetch("/api/chat", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal,
  });
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? `Sunucu hatası (HTTP ${res.status})`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop()!;
    for (const raw of lines) {
      if (!raw) continue;
      const msg = JSON.parse(raw);
      if (msg.error) throw new Error(msg.error);
      if (msg.done) return;
      onText(msg.text);
    }
  }
  throw new Error("Bağlantı yanıt tamamlanmadan koptu.");
}
