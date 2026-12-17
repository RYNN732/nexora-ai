"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ProviderInfo } from "../lib/ai/registry";
import { defaultPrefs, load, makeTitle, save, toApiMessages, uid,
  type Conversation, type Message, type Prefs } from "../lib/client/storage";
import { streamChat } from "../lib/client/stream";
import type { Mode } from "../lib/server/validate";
import { Composer } from "./Composer";
import { CopyButton, Markdown } from "./Markdown";
import { SettingsDialog } from "./SettingsDialog";
import { Sidebar } from "./Sidebar";

const SUGGESTIONS: [string, Mode][] = [
  ["Python'da bağlı listeyi adım adım anlat", "code"],
  ["Bu hafta için bir ders çalışma planı hazırla", "chat"],
  ["SQL ile kütüphane veritabanı şeması tasarla", "code"],
  ["Bir oyun fikri için beyin fırtınası yapalım", "chat"],
];

const isPhone = () => window.matchMedia("(max-width: 760px)").matches;

export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [prefs, setPrefs] = useState<Prefs>(defaultPrefs);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [draft, setDraft] = useState("");
  const [newMode, setNewMode] = useState<Mode>("chat");
  const [editing, setEditing] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const [notice, setNotice] = useState("");
  const abort = useRef<AbortController | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  const active = conversations.find((c) => c.id === activeId) ?? null;
  const mode = active?.mode ?? newMode;
  const busy = busyId !== null;

  useEffect(() => {
    const stored = { ...defaultPrefs, ...load<Partial<Prefs>>("nexora.prefs", {}) };
    if (isPhone()) stored.sidebar = false;
    setPrefs(stored);
    setConversations(load<Conversation[]>("nexora.chats", []));
    setLoaded(true);
    fetch("/api/models")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setProviders(d.providers))
      .catch(() => setNotice("Model listesi alınamadı. Sunucuyu kontrol edin."));
  }, []);

  useEffect(() => {
    if (!loaded) return;
    document.documentElement.dataset.theme = prefs.theme;
    save("nexora.prefs", prefs);
  }, [prefs, loaded]);

  // Boştayken hemen yazılır; akış sırasında her parçada yazmak yerine sayfa kapanırken kaydedilir.
  const latest = useRef(conversations);
  latest.current = conversations;
  const persist = useCallback(() => {
    if (!save("nexora.chats", latest.current)) setNotice("Tarayıcı depolaması dolu; sohbetler kaydedilemiyor.");
  }, []);
  useEffect(() => {
    if (loaded && !busyId) persist();
  }, [conversations, loaded, busyId, persist]);
  useEffect(() => {
    if (!loaded) return;
    window.addEventListener("pagehide", persist);
    return () => window.removeEventListener("pagehide", persist);
  }, [loaded, persist]);

  // Seçili model kullanılamıyorsa yapılandırılmış ilk modele geç.
  const usable = providers.filter((p) => p.configured).flatMap((p) => p.models.map((m) => `${p.id}:${m}`));
  const model = usable.includes(prefs.model) ? prefs.model
    : usable[0] ?? (providers[0] ? `${providers[0].id}:${providers[0].models[0]}` : "");
  const ready = usable.length > 0;

  useEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [active?.messages]);

  const newChat = useCallback(() => {
    setActiveId(null); setDraft(""); setEditing(null); setNewMode("chat");
    if (isPhone()) setPrefs((p) => ({ ...p, sidebar: false }));
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "o") { e.preventDefault(); newChat(); }
      if (e.key === "Escape") abort.current?.abort();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [newChat]);

  const patch = (id: string, fn: (c: Conversation) => Conversation) =>
    setConversations((all) => all.map((c) => (c.id === id ? fn(c) : c)));

  async function run(conv: Conversation, history: Message[]) {
    const [provider, ...rest] = model.split(":");
    const reply: Message = { id: uid(), role: "assistant", content: "" };
    const next = { ...conv, updatedAt: Date.now(), messages: [...history, reply] };
    setConversations((all) => [next, ...all.filter((c) => c.id !== conv.id)]);
    setActiveId(conv.id);
    setBusyId(conv.id);
    stick.current = true;
    const controller = new AbortController();
    abort.current = controller;
    const update = (fn: (m: Message) => Message) =>
      patch(conv.id, (c) => ({ ...c, messages: c.messages.map((m) => (m.id === reply.id ? fn(m) : m)) }));
    try {
      await streamChat({ provider, model: rest.join(":"), mode: conv.mode, messages: toApiMessages(history) },
        controller.signal, (t) => update((m) => ({ ...m, content: m.content + t })));
    } catch (e) {
      const error = controller.signal.aborted ? "Yanıt durduruldu." : (e as Error).message;
      update((m) => ({ ...m, error }));
    } finally {
      setBusyId(null);
      abort.current = null;
    }
  }

  function send() {
    const text = draft.trim();
    if (!text || busy || !ready) return;
    const message: Message = { id: uid(), role: "user", content: text };
    const conv = active ?? { id: uid(), title: makeTitle(text), mode: newMode, updatedAt: 0, messages: [] };
    const at = editing ? conv.messages.findIndex((m) => m.id === editing) : -1;
    const kept = at >= 0 ? conv.messages.slice(0, at) : conv.messages;
    setDraft(""); setEditing(null);
    run(at === 0 ? { ...conv, title: makeTitle(text) } : conv, [...kept, message]);
  }

  function regenerate() {
    if (!active || busy || !ready) return;
    run(active, active.messages.slice(0, -1));
  }

  const setMode = (m: Mode) => (active ? patch(active.id, (c) => ({ ...c, mode: m })) : setNewMode(m));
  const hour = new Date().getHours();
  const greeting = hour < 5 ? "İyi geceler" : hour < 12 ? "Günaydın" : hour < 18 ? "İyi günler" : "İyi akşamlar";

  if (!loaded) return <div className="app" />;

  return (
    <div className="app">
      <Sidebar open={prefs.sidebar} conversations={conversations} activeId={activeId} name={prefs.name}
        onNew={newChat}
        onSelect={(id) => {
          setActiveId(id); setEditing(null); setDraft(""); stick.current = true;
          if (isPhone()) setPrefs((p) => ({ ...p, sidebar: false }));
        }}
        onDelete={(id) => {
          if (id === busyId) abort.current?.abort();
          setConversations((all) => all.filter((c) => c.id !== id));
          if (id === activeId) newChat();
        }}
        onSettings={() => setSettings(true)}
        onClose={() => setPrefs((p) => ({ ...p, sidebar: false }))} />

      <main>
        <header>
          {!prefs.sidebar && (
            <button className="mini" aria-label="Kenar çubuğunu aç"
              onClick={() => setPrefs((p) => ({ ...p, sidebar: true }))}>☰</button>
          )}
          <span>{active?.title ?? "Yeni sohbet"}</span>
          <button className="mini push" aria-label="Temayı değiştir"
            onClick={() => setPrefs((p) => ({ ...p, theme: p.theme === "dark" ? "light" : "dark" }))}>
            {prefs.theme === "dark" ? "☀" : "☾"}
          </button>
        </header>

        <div className="scroll" ref={scroller} onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}>
          <div className="column">
            {!active && (
              <section className="welcome">
                <h1>{greeting}{prefs.name ? `, ${prefs.name}` : ""}.</h1>
                <p>Bugün ne üzerinde çalışalım?</p>
                <div className="cards">
                  {SUGGESTIONS.map(([text, m]) => (
                    <button key={text} onClick={() => { setDraft(text); setNewMode(m); }}>{text}</button>
                  ))}
                </div>
              </section>
            )}
            {active?.messages.map((m, i) => {
              const last = i === active.messages.length - 1;
              const streaming = busyId === active.id && last;
              return (
                <article key={m.id} className={m.role}>
                  {m.role === "user" ? <div className="bubble">{m.content}</div> : <Markdown source={m.content} />}
                  {streaming && <span className="typing" aria-label="Yanıt yazılıyor" />}
                  {m.error && <div className="error" role="alert">{m.error}</div>}
                  {!streaming && (
                    <div className="actions">
                      {m.content && <CopyButton text={m.content} />}
                      {m.role === "user" && !busy && (
                        <button className="mini" onClick={() => { setDraft(m.content); setEditing(m.id); }}>Düzenle</button>
                      )}
                      {m.role === "assistant" && last && !busy && (
                        <button className="mini" onClick={regenerate} disabled={!ready}>Yeniden üret</button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>

        <div className="column dock">
          {providers.length > 0 && !ready && (
            <div className="error" role="alert">
              Henüz bağlı bir model yok. <code>.env.local</code> dosyasına <code>ANTHROPIC_API_KEY</code> veya{" "}
              <code>GEMINI_API_KEY</code> ekleyip sunucuyu yeniden başlatın.
            </div>
          )}
          {notice && <div className="error" role="alert">{notice}</div>}
          {editing && (
            <div className="muted">Mesaj düzenleniyor; sonrasındaki yanıtlar silinecek.{" "}
              <button className="mini" onClick={() => { setEditing(null); setDraft(""); }}>Vazgeç</button></div>
          )}
          <Composer value={draft} onChange={setDraft} onSend={send} onStop={() => abort.current?.abort()}
            busy={busy} ready={ready} providers={providers} model={model}
            onModel={(m) => setPrefs((p) => ({ ...p, model: m }))} mode={mode} onMode={setMode} />
          <small className="muted center">Enter: gönder · Shift+Enter: yeni satır · Esc: durdur · Ctrl+Shift+O: yeni sohbet</small>
        </div>
      </main>

      {settings && (
        <SettingsDialog prefs={prefs} providers={providers}
          onChange={(p) => setPrefs((old) => ({ ...old, ...p }))}
          onClear={() => { abort.current?.abort(); setConversations([]); newChat(); }}
          onClose={() => setSettings(false)} />
      )}
    </div>
  );
}
