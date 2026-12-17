import { useEffect } from "react";
import type { ProviderInfo } from "../lib/ai/registry";
import type { Prefs } from "../lib/client/storage";

interface Props {
  prefs: Prefs; providers: ProviderInfo[];
  onChange(p: Partial<Prefs>): void; onClear(): void; onClose(): void;
}

export function SettingsDialog({ prefs, providers, onChange, onClear, onClose }: Props) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Ayarlar" onClick={(e) => e.stopPropagation()}>
        <div className="brand"><strong>Ayarlar</strong><button className="mini push" onClick={onClose}>Kapat</button></div>
        <label>Adınız
          <input className="field" autoFocus value={prefs.name} maxLength={40}
            onChange={(e) => onChange({ name: e.target.value })} />
        </label>
        <label>Tema
          <select className="field" value={prefs.theme} onChange={(e) => onChange({ theme: e.target.value as Prefs["theme"] })}>
            <option value="dark">Koyu</option><option value="light">Açık</option>
          </select>
        </label>
        <h4>Yapay zeka sağlayıcıları</h4>
        {providers.map((p) => (
          <div key={p.id} className="status">
            <span>{p.label}</span>
            <span>{p.configured ? "● Anahtar tanımlı" : `○ ${p.envKey} eksik`}</span>
          </div>
        ))}
        <p className="muted">
          Güvenlik için anahtarlar tarayıcıdan girilmez. Proje klasöründeki <code>.env.local</code> dosyasına
          ekleyip sunucuyu yeniden başlatın. Anahtarın geçerliliği ilk mesajda sınanır.
        </p>
        <p className="muted">Sohbetler yalnızca bu tarayıcıda saklanır.</p>
        <button className="chip" onClick={() => confirm("Tüm sohbetler silinsin mi?") && onClear()}>Tüm sohbetleri sil</button>
      </div>
    </div>
  );
}
