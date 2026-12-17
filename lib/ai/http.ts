import { ProviderError } from "./types";

export function envList(name: string, fallback: string[]): string[] {
  const items = (process.env[name] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return items.length ? items : fallback;
}

export async function postStream(label: string, url: string, headers: Record<string, string>,
  body: unknown, signal?: AbortSignal): Promise<ReadableStream<Uint8Array>> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok || !res.body) {
    // Ayrıntı yalnızca sunucu günlüğüne yazılır.
    console.error(`[${label}] HTTP ${res.status}: ${(await res.text().catch(() => "")).slice(0, 500)}`);
    const reason =
      res.status === 401 || res.status === 403 ? "API anahtarı reddedildi." :
      res.status === 404 ? "Model bulunamadı." :
      res.status === 429 ? "Kota veya hız sınırı aşıldı." :
      "Sağlayıcı isteği kabul etmedi.";
    throw new ProviderError(`${label}: ${reason} (HTTP ${res.status})`);
  }
  return res.body;
}
