const hits: number[] = [];

/** Tek kullanıcılı yerel kurulum için bellek içi, genel hız sınırı. */
export function rateLimited(now = Date.now(), max = 20, windowMs = 60_000): boolean {
  while (hits.length && now - hits[0] >= windowMs) hits.shift();
  if (hits.length >= max) return true;
  hits.push(now);
  return false;
}

/** Başka sitelerin tarayıcınız üzerinden API anahtarınızı harcamasını engeller. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try { return new URL(origin).host === req.headers.get("host"); } catch { return false; }
}
