import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, MessageSquarePlus, Search, ShieldCheck, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CATEGORY_ICON } from './categoryIcons';
import { CATEGORIES, FAQ_ITEMS, POPULAR_FAQ, searchFaq, type CategoryId, type FaqItem, type SupportTicket } from './supportModel';

export interface SupportHomeProps {
  firstName: string | null;
  /** A lista de chamados, que fica ao lado das respostas (no celular, logo abaixo do topo). */
  side: ReactNode;
  /** Com chamado em aberto, no celular a lista vem antes das respostas. */
  hasOpen: boolean;
  unread: SupportTicket[];
  onOpenTicket: (id: string) => void;
  onNew: (prefill?: { category?: CategoryId; subject?: string }) => void;
}

const TOPICS = CATEGORIES.filter((c) => c.id !== 'other');

/**
 * Central de ajuda: busca, os assuntos numa fileira de abas e as respostas do assunto escolhido (ou as mais procuradas).
 * O caminho para a equipe fica no fim de cada resultado, já com o assunto, para o chamado chegar no lugar certo.
 */
export function SupportHome({ firstName, side, hasOpen, unread, onOpenTicket, onNew }: SupportHomeProps) {
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState<CategoryId | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const searching = query.trim().length > 0;
  const picked = TOPICS.find((c) => c.id === topic) ?? null;

  const items: FaqItem[] = useMemo(() => {
    if (searching) return searchFaq(FAQ_ITEMS, query, topic);
    if (topic) return FAQ_ITEMS.filter((i) => i.category === topic);
    return POPULAR_FAQ.map((id) => FAQ_ITEMS.find((i) => i.id === id)).filter((i): i is FaqItem => !!i);
  }, [query, topic, searching]);

  const title = searching ? (items.length ? `Respostas para “${query.trim()}”` : `Nada respondido sobre “${query.trim()}”`) : picked ? picked.label : 'Mais procuradas';
  const newest = unread[0];

  return (
    <div className="sp-home" data-open={hasOpen || undefined}>
      {newest && (
        <div role="status" className="sp-attention">
          <span className="sp-dot" aria-hidden />
          <p className="min-w-0 flex-1">
            {unread.length === 1 ? <>A equipe respondeu <b>“{newest.subject}”</b></> : `A equipe respondeu ${unread.length} chamados seus.`}
          </p>
          <button type="button" className="vp-cta" onClick={() => onOpenTicket(newest.id)}>Ver resposta</button>
        </div>
      )}

      <section aria-labelledby="sp-hero-title" className="sp-hero">
        <p className="vzm-eyebrow">Central de ajuda</p>
        <h1 id="sp-hero-title" className="sp-hero-title">Como podemos ajudar{firstName ? `, ${firstName}` : ''}?</h1>
        <p className="sp-hero-sub">Busque a sua dúvida ou escolha um assunto. Se não resolver, a equipe responde por aqui.</p>

        <label className="sp-search">
          <Search aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="sr-only">Buscar nas respostas</span>
          <input type="search" value={query} placeholder="Ex.: saque não caiu, trocar chave Pix, webhook" autoComplete="off"
            onChange={(e) => { setQuery(e.target.value); setOpen(null); }} />
          {searching && <button type="button" className="sp-icon" aria-label="Limpar busca" onClick={() => setQuery('')}><X className="h-4 w-4" /></button>}
        </label>
      </section>

      {side && <div className="sp-home-side">{side}</div>}

      <div role="group" aria-label="Assuntos" className="sp-topics">
        {TOPICS.map((c) => {
          const Icon = CATEGORY_ICON[c.id];
          const active = topic === c.id;
          return (
            <button key={c.id} type="button" className="sp-topic" aria-pressed={active} title={c.examples} onClick={() => { setTopic(active ? null : c.id); setOpen(null); }}>
              <Icon aria-hidden />
              <span>{c.label}</span>
            </button>
          );
        })}
      </div>

      <section aria-labelledby="sp-answers-title" className="sp-answers">
        <div className="sp-answers-head">
          <h2 id="sp-answers-title">{title}</h2>
          {(picked || searching) && (
            <button type="button" className="vzm-text-btn" onClick={() => { setTopic(null); setQuery(''); setOpen(null); }}>Ver as mais procuradas</button>
          )}
        </div>
        {picked && !searching && <p className="sp-answers-sub">{picked.examples}</p>}

        {items.length > 0 && (
          <ul className="sp-faq">
            {items.map((item) => {
              const expanded = open === item.id;
              return (
                <li key={item.id}>
                  <button type="button" className="sp-faq-q" aria-expanded={expanded} aria-controls={`faq-${item.id}`} onClick={() => setOpen(expanded ? null : item.id)}>
                    <span>{item.q}</span>
                    <ChevronDown aria-hidden />
                  </button>
                  {expanded && (
                    <div id={`faq-${item.id}`} className="sp-faq-a">
                      <p>{item.a}</p>
                      {item.link && <Link to={item.link.to} className="vp-ghost">{item.link.label}</Link>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <div className={cn('sp-contact', items.length === 0 && 'sp-contact-alone')}>
          <span className="sp-contact-icon" aria-hidden><MessageSquarePlus /></span>
          <div className="min-w-0 flex-1">
            <p className="sp-contact-title">{items.length === 0 ? 'Fale com a equipe sobre isso' : 'Não resolveu?'}</p>
            <p className="sp-contact-sub">
              {picked ? `Abra um chamado de ${picked.label.toLowerCase()}. A resposta chega aqui e você é avisado.` : 'Abra um chamado. A resposta chega aqui e você é avisado.'}
            </p>
          </div>
          <button type="button" className="vp-cta shrink-0"
            onClick={() => onNew(picked || searching ? { category: picked?.id ?? 'other', subject: searching ? query.trim().slice(0, 100) : undefined } : undefined)}>
            Abrir chamado
          </button>
        </div>

        <p className="sp-safe">
          <ShieldCheck aria-hidden />
          A equipe nunca pede senha, código de verificação ou chave secreta.
        </p>
      </section>
    </div>
  );
}
