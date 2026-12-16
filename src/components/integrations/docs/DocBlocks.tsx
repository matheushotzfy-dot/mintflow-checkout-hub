import { useState, type ReactNode } from "react";
import { Info, TriangleAlert } from "lucide-react";
import type { TxTone } from "@/components/seller-ui/txMeta";
import { cn } from "@/lib/utils";
import { Badge, Code, CopyButton, Highlight, guessLang, toneOf } from "../vzi";

/** Bloco de uma seção da documentação, ancorado pelo id para a navegação lateral. Separado por fio, sem cartão. */
export function DocSection({ id, n, title, status, intro, children }: { id: string; n?: number; title: string; status?: { label: string; tone: TxTone }; intro?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="vzi-doc">
      <header>
        {n !== undefined && <p className="vzi-doc-n" aria-hidden>{String(n).padStart(2, "0")} /</p>}
        <div className="vzi-doc-h mt-1">
          <h2 id={`${id}-title`}>{title}</h2>
          {status && <Badge tone={status.tone === "ok" ? "cyan" : status.tone === "wait" ? "idle" : toneOf(status.tone)}>{status.label}</Badge>}
        </div>
        {intro && <p className="vzi-doc-intro">{intro}</p>}
      </header>
      {children}
    </section>
  );
}

export function Sub({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="vzi-doc-sub">
      <h3>{title}</h3>
      {children}
    </div>
  );
}

/** Duas colunas no computador: texto e campos à esquerda, código à direita (estilo referência de API). */
export function Split({ children, code }: { children: ReactNode; code: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:gap-6">
      <div className="vzi-docsplit min-w-0 space-y-3">{children}</div>
      <div className="min-w-0 space-y-3 xl:sticky xl:top-4 xl:self-start">{code}</div>
    </div>
  );
}

export function Prose({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("vzi-prose", className)}>{children}</p>;
}

/** Trecho de código em linha. */
export function C({ children }: { children: ReactNode }) {
  return <code className="vzi-ic">{children}</code>;
}

export function CodeBlock({ code, label, toast = "Código copiado." }: { code: string; label?: string; toast?: string }) {
  return <Code code={code} label={label} toast={toast} head={<span>{label ?? "código"}</span>} />;
}

export interface CodeTab { id: string; label: string; code: string }

/** Exemplo em várias linguagens: as abas ficam no próprio cabeçalho do bloco. */
export function CodeTabs({ tabs, label }: { tabs: CodeTab[]; label: string }) {
  const [active, setActive] = useState(tabs[0]?.id);
  const current = tabs.find((t) => t.id === active) ?? tabs[0];
  if (!current) return null;
  return (
    <div className="vzi-code">
      <div className="vzi-code-head !pl-1">
        <div role="tablist" aria-label={label} className="vzi-code-tabs">
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={t.id === current.id} onClick={() => setActive(t.id)}>{t.label}</button>
          ))}
        </div>
        <CopyButton text={current.code} toast="Código copiado." />
      </div>
      <pre tabIndex={0} aria-label={current.label}><code><Highlight code={current.code} lang={guessLang(current.code, current.label)} /></code></pre>
    </div>
  );
}

export interface ParamRow { name: string; type?: string; required?: boolean; desc: ReactNode }

/** Lista de campos: no celular empilha, no computador vira duas colunas. */
export function ParamList({ rows, label, plain = false }: { rows: ParamRow[]; label: string; plain?: boolean }) {
  return (
    <dl aria-label={label} className="vzi-params">
      {rows.map((r) => (
        <div key={r.name}>
          <dt>
            <b data-plain={plain || undefined}>{r.name}</b>
            {(r.type || r.required !== undefined) && (
              <small>
                {r.type && <span>{r.type}</span>}
                {r.required !== undefined && (r.required ? <em>Obrigatório</em> : <span>Opcional</span>)}
              </small>
            )}
          </dt>
          <dd>{r.desc}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Uma rota da API em linha: método, caminho e o que faz. Várias juntas ficam num quadro só. */
export function Endpoint({ method, path, desc }: { method: "GET" | "POST" | "DELETE"; path: string; desc?: string }) {
  return (
    <div className="vzi-ep-line">
      <span className="vzi-method" data-m={method}>{method}</span>
      <code className="vzi-mono min-w-0 break-all">{path}</code>
      {desc && <span>{desc}</span>}
    </div>
  );
}

export function Note({ tone = "info", title, children }: { tone?: "info" | "warn" | "ok"; title?: string; children: ReactNode }) {
  const Icon = tone === "warn" ? TriangleAlert : Info;
  return (
    <div role="note" className="vzi-notice" data-tone={tone === "warn" ? "warn" : "cyan"}>
      <Icon aria-hidden />
      <div className="min-w-0">
        {title && <p className="font-semibold text-foreground">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}

/** Passos em sequência (a ordem importa). */
export function Steps({ items }: { items: Array<{ title: string; body: ReactNode }> }) {
  return (
    <ol className="vzi-steps-doc">
      {items.map((s, i) => (
        <li key={s.title}>
          <span aria-hidden>{i + 1}</span>
          <div className="min-w-0"><p>{s.title}</p><div>{s.body}</div></div>
        </li>
      ))}
    </ol>
  );
}
