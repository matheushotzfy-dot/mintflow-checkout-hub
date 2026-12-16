/**
 * Peças visuais da área de desenvolvedores e do marketing (prefixo vzi-, CSS em src/styles/vz-integracoes.css).
 * Só apresentação: nada aqui lê ou grava dados.
 */
import "@/styles/vz-integracoes.css";
import { Fragment, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { copyText } from "@/components/seller-ui/copy";
import type { TxTone } from "@/components/seller-ui/txMeta";
import { cn } from "@/lib/utils";

export type VziTone = "ok" | "warn" | "bad" | "idle" | "violet" | "cyan";

/** Tons do kit (StatusPill) para os tons da área. */
export const toneOf = (t: TxTone | string): VziTone =>
  t === "ok" ? "ok" : t === "wait" ? "warn" : t === "alert" ? "bad" : t === "info" ? "violet" : "idle";

export function Badge({ tone = "idle", children, plain, className }: { tone?: VziTone; children: ReactNode; plain?: boolean; className?: string }) {
  return <span className={cn("vzi-badge", className)} data-tone={tone} data-plain={plain || undefined}>{children}</span>;
}

/* ── Destaque de sintaxe sóbrio ─────────────────────────────────────── */
type Tok = [cls: string | null, text: string];

const KW = new Set([
  "import", "from", "export", "const", "let", "var", "function", "return", "if", "else", "await", "async", "new", "def", "class",
  "try", "catch", "except", "throw", "raise", "for", "in", "of", "and", "or", "not", "is", "echo", "use", "public", "private", "fn",
]);
const LIT = new Set(["true", "false", "null", "undefined", "None", "True", "False", "nil"]);

const RE = /(\/\/[^\n]*|#(?![\[{])[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|(-?\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)|([{}[\](),.:;=<>+\-*/!&|?%]+)/g;

/** Quebra o código em pedaços coloridos. JSON: a chave (texto seguido de ":") fica na cor de chave. */
export function tokenize(code: string, lang?: string): Tok[] {
  const out: Tok[] = [];
  let last = 0;
  const isShell = lang === "bash" || lang === "http";
  RE.lastIndex = 0;
  for (let m = RE.exec(code); m; m = RE.exec(code)) {
    if (m.index > last) out.push([null, code.slice(last, m.index)]);
    const [text, com, str, num, word, pun] = m;
    if (com) {
      // "#" só é comentário em Python, shell e PHP; no resto (ex.: URLs com âncora) é texto.
      if (com.startsWith("#") && !(lang === "python" || isShell || lang === "php")) out.push([null, text]);
      else out.push(["vzi-tc", text]);
    } else if (str) {
      const after = code.slice(m.index + text.length).match(/^\s*:/);
      out.push([after && (lang === "json" || !lang) ? "vzi-tk" : "vzi-ts", text]);
    } else if (num) out.push(["vzi-tn", text]);
    else if (word) out.push([LIT.has(word) ? "vzi-tl" : KW.has(word) && !isShell ? "vzi-tw" : null, text]);
    else if (pun) out.push(["vzi-tp", text]);
    else out.push([null, text]);
    last = m.index + text.length;
  }
  if (last < code.length) out.push([null, code.slice(last)]);
  return out;
}

export function Highlight({ code, lang }: { code: string; lang?: string }) {
  const toks = tokenize(code, lang);
  return <>{toks.map(([cls, t], i) => (cls ? <span key={i} className={cls}>{t}</span> : <Fragment key={i}>{t}</Fragment>))}</>;
}

/** Adivinha a linguagem pelo rótulo ou pelo começo do código. */
export function guessLang(code: string, label?: string): string | undefined {
  const l = (label ?? "").toLowerCase();
  if (l.includes("python")) return "python";
  if (l.includes("php")) return "php";
  if (l.includes("node") || l.includes("javascript")) return "js";
  if (l.includes("curl")) return "bash";
  const c = code.trimStart();
  if (c.startsWith("{") || c.startsWith("[")) return "json";
  if (c.startsWith("curl")) return "bash";
  if (c.startsWith("<?php")) return "php";
  if (/^(import|from) \w/.test(c) && c.includes("def ")) return "python";
  return undefined;
}

export function CopyButton({ text, toast = "Copiado.", label = "Copiar", className }: { text: string; toast?: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  const run = async () => { if (await copyText(text, toast)) { setDone(true); window.setTimeout(() => setDone(false), 1600); } };
  return (
    <button type="button" className={cn("vzi-copy", className)} onClick={() => { void run(); }}>
      {done ? <><Check aria-hidden />Copiado</> : <><Copy aria-hidden />{label}</>}
    </button>
  );
}

/** Bloco de código com cabeçalho (rótulo e copiar) e destaque. */
export function Code({ code, label, lang, toast = "Código copiado.", head, wrap, maxHeight, className }: {
  code: string; label?: string; lang?: string; toast?: string; head?: ReactNode; wrap?: boolean; maxHeight?: number; className?: string;
}) {
  const l = lang ?? guessLang(code, label);
  return (
    <div className={cn("vzi-code", className)} data-wrap={wrap || undefined}>
      <div className="vzi-code-head">
        {head ?? <span>{label ?? "código"}</span>}
        <CopyButton text={code} toast={toast} />
      </div>
      <pre tabIndex={0} aria-label={label} style={maxHeight ? { maxHeight } : undefined}><code><Highlight code={code} lang={l} /></code></pre>
    </div>
  );
}

/** Estado vazio da área: ícone pequeno, título, texto e ações. */
export function Empty({ icon, title, text, children }: { icon?: ReactNode; title: string; text?: ReactNode; children?: ReactNode }) {
  return (
    <div className="vzi-empty">
      {icon}
      <b>{title}</b>
      {text && <p>{text}</p>}
      {children && <div>{children}</div>}
    </div>
  );
}

/** Barra de seção: título pequeno, descrição e ações à direita. */
export function Bar({ title, text, actions, as: H = "h2" }: { title: ReactNode; text?: ReactNode; actions?: ReactNode; as?: "h1" | "h2" }) {
  return (
    <div className="vzi-bar">
      <div className="min-w-0">
        <H>{title}</H>
        {text && <p>{text}</p>}
      </div>
      {actions && <div className="vzi-bar-actions">{actions}</div>}
    </div>
  );
}

export function Skel({ h, className }: { h: number; className?: string }) {
  return <div className={cn("vzi-skel", className)} style={{ height: h }} />;
}

export interface KpiCell { label: ReactNode; value: ReactNode; sub?: ReactNode; loading?: boolean; dot?: VziTone | "live" }

/** Faixa de números da página: células separadas por fio, número em Geist com tabular-nums. */
export function Kpis({ cells, label }: { cells: KpiCell[]; label: string }) {
  return (
    <dl className="vzi-kpis" aria-label={label} data-n={cells.length}>
      {cells.map((c, i) => (
        <div key={i}>
          <dt>{c.dot && <span className="vzi-dot" data-tone={c.dot === "violet" ? "violet" : c.dot} aria-hidden />}{c.label}</dt>
          <dd>{c.loading ? <Skel h={26} className="w-24" /> : c.value}</dd>
          {c.sub && <dd>{c.sub}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** Segmentado (filtro de poucas opções). */
export function Seg<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: Array<{ value: T; label: string; count?: number }>; label: string }) {
  return (
    <div className="vzi-seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}{o.count !== undefined && <span>{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Campo de busca da área. */
export function SearchBox({ value, onChange, label, placeholder, className }: { value: string; onChange: (v: string) => void; label: string; placeholder?: string; className?: string }) {
  return (
    <label className={cn("vzi-search", className)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <input type="search" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </label>
  );
}
