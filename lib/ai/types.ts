export type Role = "user" | "assistant";
export interface ChatMessage { role: Role; content: string }

export interface TextRequest {
  model: string;
  system: string;
  messages: ChatMessage[];
  signal?: AbortSignal;
}

/** Her metin sağlayıcısı bu arayüzü uygular. Görsel sağlayıcıları Faz 3'te ayrı arayüz olacak. */
export interface TextProvider {
  id: string;
  label: string;
  envKey: string;
  models(): string[];
  isConfigured(): boolean;
  stream(req: TextRequest): AsyncGenerator<string>;
}

export class ProviderError extends Error {
  constructor(message: string, public status = 502) { super(message); }
}
