import { useState } from "react";
import type { Conversation } from "../lib/client/storage";

const SOON = [
  ["Görsel Stüdyo", "Faz 3"], ["Kod Stüdyo", "Faz 4"], ["Dosya Analizi", "Faz 5"], ["Kayıtlı Projeler", "Faz 5"],
];

interface Props {
  open: boolean; conversations: Conversation[]; activeId: string | null; name: string;
  onNew(): void; onSelect(id: string): void; onDelete(id: string): void; onSettings(): void; onClose(): void;
}

export function Sidebar(p: Props) {
  const [query, setQuery] = useState("");
  const q = query.toLocaleLowerCase("tr");
  const list = p.conversations
    .filter((c) => !q || [c.title, ...c.messages.map((m) => m.content)].some((t) => t.toLocaleLowerCase("tr").includes(q)))
    .sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <aside className={p.open ? "sidebar open" : "sidebar"}>
      <div className="brand">
        <span className="logo">N</span><strong>NEXORA AI</strong>
        <button className="mini push" onClick={p.onClose} aria-label="Kenar çubuğunu kapat">⟨</button>
      </div>
      <button className="primary" onClick={p.onNew}>＋ Yeni sohbet</button>
      <input className="field" placeholder="Sohbetlerde ara" aria-label="Sohbetlerde ara"
        value={query} onChange={(e) => setQuery(e.target.value)} />
      <nav>
        {SOON.map(([label, phase]) => (
          <button key={label} className="item" disabled title={`${label} henüz hazır değil (${phase})`}>
            <span>{label}</span><small>{phase}</small>
          </button>
        ))}
      </nav>
      <div className="history">
        <small>Son sohbetler</small>
        {list.length === 0 && <p className="muted">{query ? "Sonuç yok." : "Henüz sohbet yok."}</p>}
        {list.map((c) => (
          <div key={c.id} className={c.id === p.activeId ? "row active" : "row"}>
            <button className="item" onClick={() => p.onSelect(c.id)}><span>{c.title}</span></button>
            <button className="mini del" aria-label={`Sil: ${c.title}`}
              onClick={() => confirm(`"${c.title}" silinsin mi?`) && p.onDelete(c.id)}>✕</button>
          </div>
        ))}
      </div>
      <button className="item" onClick={p.onSettings}><span>⚙ Ayarlar</span></button>
      <div className="user"><span className="logo">{(p.name[0] ?? "?").toLocaleUpperCase("tr")}</span>
        <span>{p.name || "Yerel kullanıcı"}</span></div>
    </aside>
  );
}
