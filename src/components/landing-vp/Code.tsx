/**
 * Blocos de código da landing: realce leve feito aqui (sem biblioteca), abas acessíveis e botão de copiar.
 * O realce é por linha e só pinta strings, chaves de JSON, números, comentários e palavras reservadas.
 */
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

export type Lang = "json" | "bash" | "js" | "py" | "php";

const KEYWORDS: Record<Lang, string[]> = {
  json: ["true", "false", "null"],
  bash: ["curl"],
  js: ["import", "from", "export", "function", "const", "let", "return", "if", "new", "true", "false", "null"],
  py: ["import", "from", "def", "return", "if", "and", "or", "not", "in", "for", "True", "False", "None"],
  php: ["if", "exit", "true", "false", "null", "return"],
};

function tokenRegex(lang: Lang) {
  const parts: Array<[string, string]> = [
    ["vzl-t-c", lang === "js" || lang === "php" ? String.raw`\/\/[^\n]*` : lang === "py" ? String.raw`#[^\n]*` : String.raw`(?<=^|\s)#\s[^\n]*`],
    ["vzl-t-k", String.raw`"(?:[^"\\\n]|\\.)*"(?=\s*:)`],
    ["vzl-t-s", String.raw`"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|\x60(?:[^\x60\\\n]|\\.)*\x60`],
    ["vzl-t-n", String.raw`\b\d+(?:\.\d+)?\b`],
    ["vzl-t-w", String.raw`\b(?:${KEYWORDS[lang].join("|")})\b`],
  ];
  if (lang === "bash") parts.push(["vzl-t-f", String.raw`(?<=\s)-{1,2}[A-Za-z][\w-]*`]);
  if (lang === "php") parts.push(["vzl-t-v", String.raw`\$[A-Za-z_]\w*`]);
  return { re: new RegExp(parts.map(([, p]) => `(${p})`).join("|"), "g"), classes: parts.map(([c]) => c) };
}

export function highlightLine(line: string, lang: Lang): ReactNode[] {
  const { re, classes } = tokenRegex(lang);
  const out: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(line))) {
    if (m[0] === "") { re.lastIndex++; continue; }
    if (m.index > last) out.push(line.slice(last, m.index));
    const group = m.slice(1).findIndex((g) => g !== undefined);
    out.push(<span key={i++} className={classes[group]}>{m[0]}</span>);
    last = m.index + m[0].length;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

export function CodeBody({ code, lang, numbered = true }: { code: string; lang: Lang; numbered?: boolean }) {
  return (
    <pre className="vzl-pre" data-numbered={numbered ? "" : undefined} tabIndex={0}>
      <code>
        {code.split("\n").map((line, i) => (
          <span key={i} className="vzl-ln">{line ? highlightLine(line, lang) : " "}{"\n"}</span>
        ))}
      </code>
    </pre>
  );
}

export function CopyButton({ text, label = "Copiar código" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  const timer = useRef<number>();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setDone(false), 1600);
    } catch {
      setDone(false);
    }
  };
  return (
    <button type="button" className="vzl-copy" onClick={() => void copy()} aria-label={done ? "Copiado" : label}>
      {done ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
      <span>{done ? "Copiado" : "Copiar"}</span>
    </button>
  );
}

export interface CodeTab { id: string; label: string; lang: Lang; code: string }

/** Janela de código com abas (padrão WAI-ARIA: setas trocam a aba, só a ativa entra no Tab). */
export function CodeTabs({ tabs, label, head, initial = 0 }: { tabs: CodeTab[]; label: string; head?: ReactNode; initial?: number }) {
  const [active, setActive] = useState(initial);
  const base = useId().replace(/:/g, "");
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!dir && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const next = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : (active + dir + tabs.length) % tabs.length;
    setActive(next);
    refs.current[next]?.focus();
  };
  const current = tabs[active];
  return (
    <div className="vzl-win">
      <div className="vzl-win-bar">
        {head}
        <div role="tablist" aria-label={label} className="vzl-tabs">
          {tabs.map((t, i) => (
            <button
              key={t.id}
              ref={(el) => { refs.current[i] = el; }}
              type="button"
              role="tab"
              id={`${base}-t-${t.id}`}
              aria-selected={i === active}
              aria-controls={`${base}-p-${t.id}`}
              tabIndex={i === active ? 0 : -1}
              className="vzl-tab"
              onClick={() => setActive(i)}
              onKeyDown={onKey}
            >
              {t.label}
            </button>
          ))}
        </div>
        <CopyButton text={current.code} />
      </div>
      {tabs.map((t, i) => (
        <div key={t.id} role="tabpanel" id={`${base}-p-${t.id}`} aria-labelledby={`${base}-t-${t.id}`} hidden={i !== active} className="vzl-win-body">
          {i === active && <CodeBody code={t.code} lang={t.lang} />}
        </div>
      ))}
    </div>
  );
}
