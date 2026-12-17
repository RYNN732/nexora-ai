import type { Mode } from "../server/validate";

export interface Message { id: string; role: "user" | "assistant"; content: string; error?: string }
export interface Conversation { id: string; title: string; mode: Mode; updatedAt: number; messages: Message[] }
export interface Prefs { theme: "dark" | "light"; name: string; model: string; sidebar: boolean }

export const defaultPrefs: Prefs = { theme: "dark", name: "", model: "", sidebar: true };

export function load<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; }
  catch { return fallback; }
}
export function save(key: string, value: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** İlk mesajdan başlık üretir (yapay zeka çağrısı yapmaz). */
export function makeTitle(text: string): string {
  const clean = text.replace(/```[\s\S]*?```/g, " kod ").replace(/\s+/g, " ").trim();
  return clean.length > 40 ? clean.slice(0, 40).trimEnd() + "…" : clean || "Yeni sohbet";
}

/** Hatalı/boş yanıtlar modele gönderilmez; ardışık aynı roller birleştirilir. */
export function toApiMessages(messages: Message[]) {
  const out: { role: Message["role"]; content: string }[] = [];
  for (const m of messages) {
    if (!m.content.trim()) continue;
    const last = out[out.length - 1];
    if (last?.role === m.role) last.content += "\n\n" + m.content;
    else out.push({ role: m.role, content: m.content });
  }
  return out;
}
