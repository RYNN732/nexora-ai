import { useEffect, useRef } from "react";
import type { ProviderInfo } from "../lib/ai/registry";
import type { Mode } from "../lib/server/validate";

interface Props {
  value: string; onChange(v: string): void; onSend(): void; onStop(): void; busy: boolean;
  providers: ProviderInfo[]; model: string; onModel(m: string): void;
  mode: Mode; onMode(m: Mode): void; ready: boolean;
}

export function Composer(p: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [p.value]);

  return (
    <form className="composer" onSubmit={(e) => { e.preventDefault(); p.onSend(); }}>
      <textarea ref={ref} rows={1} value={p.value} aria-label="Mesajınız"
        placeholder="NEXORA'ya bir şey sorun…"
        onChange={(e) => p.onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); p.onSend(); }
        }} />
      <div className="tools">
        <button type="button" className={p.mode === "code" ? "chip on" : "chip"}
          aria-pressed={p.mode === "code"} onClick={() => p.onMode(p.mode === "code" ? "chat" : "code")}>
          {"</> Kod modu"}
        </button>
        <button type="button" className="chip" disabled title="Dosya yükleme Faz 5'te">Dosya</button>
        <button type="button" className="chip" disabled title="Görsel yükleme ve üretme Faz 3'te">Görsel</button>
        <select className="push" value={p.model} aria-label="Model" onChange={(e) => p.onModel(e.target.value)}>
          {p.providers.map((pr) => (
            <optgroup key={pr.id} label={pr.configured ? pr.label : `${pr.label} (anahtar yok)`}>
              {pr.models.map((m) => (
                <option key={m} value={`${pr.id}:${m}`} disabled={!pr.configured}>{m}</option>
              ))}
            </optgroup>
          ))}
        </select>
        {p.busy
          ? <button type="button" className="send" onClick={p.onStop} aria-label="Yanıtı durdur">■</button>
          : <button type="submit" className="send" disabled={!p.ready || !p.value.trim()} aria-label="Gönder">↑</button>}
      </div>
    </form>
  );
}
