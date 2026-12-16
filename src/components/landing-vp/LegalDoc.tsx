import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { PublicShell } from "./Footer";
import "@/styles/vz-landing.css";

export interface LegalSection { id: string; title: string; content: string }

/** Texto com **negrito** e quebras de linha, como os termos já são escritos. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split("**").map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part))}
    </>
  );
}

/** Casca dos documentos legais: índice fixo ao lado e o texto em colunas legíveis. Só apresentação. */
export function LegalDoc({ title, updated, sections, intro, other }: {
  title: string;
  updated: string;
  sections: LegalSection[];
  intro?: ReactNode;
  other: { to: string; label: string };
}) {
  return (
    <PublicShell>
      <div className="vzl-wrap vzl-legal">
        <aside className="vzl-legal-toc" aria-label="Neste documento">
          <p className="vzl-label">Neste documento</p>
          <ol>
            {sections.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>)}
          </ol>
          <Link to={other.to} className="vzl-more">{other.label}</Link>
        </aside>
        <article className="vzl-legal-body">
          <header>
            <p className="vzl-label">Legal</p>
            <h1 className="vzl-h2 vzl-page-title">{title}</h1>
            <p className="vzl-legal-date">Última atualização: {updated}</p>
            {intro}
          </header>
          {sections.map((s) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-t`}>
              <h2 id={`${s.id}-t`}>{s.title}</h2>
              <div><Rich text={s.content} /></div>
            </section>
          ))}
        </article>
      </div>
    </PublicShell>
  );
}
