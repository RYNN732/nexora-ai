import { memo, useState, type ReactNode } from "react";

export function CopyButton({ text, label = "Kopyala" }: { text: string; label?: string }) {
  const [state, setState] = useState("");
  async function copy() {
    try { await navigator.clipboard.writeText(text); setState("Kopyalandı"); }
    catch { setState("Kopyalanamadı"); }
    setTimeout(() => setState(""), 1500);
  }
  return <button type="button" className="mini" onClick={copy}>{state || label}</button>;
}

const EXT: Record<string, string> = {
  python: "py", py: "py", javascript: "js", js: "js", typescript: "ts", ts: "ts", tsx: "tsx", jsx: "jsx",
  html: "html", css: "css", java: "java", c: "c", cpp: "cpp", "c++": "cpp", csharp: "cs", "c#": "cs",
  php: "php", sql: "sql", go: "go", rust: "rs", json: "json", bash: "sh",
};

function download(code: string, lang: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([code], { type: "text/plain" }));
  a.download = `kod.${EXT[lang.toLowerCase()] ?? "txt"}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// Sözdizimi renklendirme Faz 4'te gelecek.
function CodeBlock({ code, lang }: { code: string; lang: string }) {
  return (
    <div className="code">
      <div className="code-head">
        <span>{lang || "metin"}</span>
        <span>
          <CopyButton text={code} />
          <button type="button" className="mini" onClick={() => download(code, lang)}>İndir</button>
        </span>
      </div>
      <pre><code>{code}</code></pre>
    </div>
  );
}

// Tüm metin React düğümü olarak üretilir; ham HTML hiçbir zaman eklenmez.
function inline(text: string): ReactNode[] {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g).map((part, i) => {
    if (/^`[^`]+`$/.test(part)) return <code key={i}>{part.slice(1, -1)}</code>;
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={i}>{part.slice(2, -2)}</strong>;
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (link) return <a key={i} href={link[2]} target="_blank" rel="noopener noreferrer">{link[1]}</a>;
    return part;
  });
}

function blocks(source: string): ReactNode[] {
  const lines = source.split("\n");
  const out: ReactNode[] = [];
  const bullet = /^\s*[-*]\s+/, numbered = /^\s*\d+\.\s+/;
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const fence = line.match(/^\s*```(\S*)/);
    if (fence) {
      const code: string[] = [];
      for (i++; i < lines.length && !/^\s*```\s*$/.test(lines[i]); i++) code.push(lines[i]);
      i++;
      out.push(<CodeBlock key={out.length} lang={fence[1]} code={code.join("\n")} />);
      continue;
    }
    const heading = line.match(/^(#{1,4})\s+(.*)/);
    if (heading) { out.push(<h3 key={out.length}>{inline(heading[2])}</h3>); i++; continue; }
    const marker = bullet.test(line) ? bullet : numbered.test(line) ? numbered : null;
    if (marker) {
      const start = parseInt(line, 10) || 1;
      const items: ReactNode[] = [];
      while (i < lines.length && marker.test(lines[i]))
        items.push(<li key={items.length}>{inline(lines[i++].replace(marker, ""))}</li>);
      out.push(marker === bullet ? <ul key={out.length}>{items}</ul> : <ol key={out.length} start={start}>{items}</ol>);
      continue;
    }
    if (!line.trim()) { i++; continue; }
    const para = [line];
    for (i++; i < lines.length && lines[i].trim() && !/^(\s*```|#{1,4}\s)/.test(lines[i])
      && !bullet.test(lines[i]) && !numbered.test(lines[i]); i++) para.push(lines[i]);
    out.push(<p key={out.length}>{inline(para.join("\n"))}</p>);
  }
  return out;
}

export const Markdown = memo(function Markdown({ source }: { source: string }) {
  return <div className="md">{blocks(source)}</div>;
});
