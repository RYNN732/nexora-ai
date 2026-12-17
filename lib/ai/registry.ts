import { anthropic } from "./anthropic";
import { gemini } from "./gemini";
import type { TextProvider } from "./types";

/** Yeni sağlayıcı eklemek için TextProvider uygulayıp bu listeye eklemek yeterli. */
export const providers: TextProvider[] = [anthropic, gemini];

export const listModels = () => providers.map((p) => ({
  id: p.id, label: p.label, envKey: p.envKey, configured: p.isConfigured(), models: p.models(),
}));

export type ProviderInfo = ReturnType<typeof listModels>[number];
