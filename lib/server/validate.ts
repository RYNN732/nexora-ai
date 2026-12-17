import type { ChatMessage } from "../ai/types";

export const LIMITS = { messages: 100, charsPerMessage: 100_000, totalChars: 400_000 };
export type Mode = "chat" | "code";
export interface ChatBody { provider: string; model: string; mode: Mode; messages: ChatMessage[] }

export function validateChatBody(input: unknown): ChatBody | string {
  const b = input as Partial<ChatBody> | null;
  if (!b || typeof b.provider !== "string" || typeof b.model !== "string") return "Sağlayıcı ve model gerekli.";
  if (b.mode !== "chat" && b.mode !== "code") return "Geçersiz mod.";
  if (!Array.isArray(b.messages) || !b.messages.length) return "Mesaj listesi boş.";
  if (b.messages.length > LIMITS.messages) return "Sohbet çok uzadı. Yeni bir sohbet başlatın.";
  let total = 0;
  const messages: ChatMessage[] = [];
  for (const m of b.messages) {
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string" || !m.content.trim())
      return "Geçersiz mesaj.";
    if (m.content.length > LIMITS.charsPerMessage) return "Mesaj çok uzun.";
    total += m.content.length;
    messages.push({ role: m.role, content: m.content });
  }
  if (total > LIMITS.totalChars) return "Sohbet çok uzadı. Yeni bir sohbet başlatın.";
  if (messages[messages.length - 1].role !== "user") return "Son mesaj kullanıcıdan olmalı.";
  return { provider: b.provider, model: b.model, mode: b.mode, messages };
}
