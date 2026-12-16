/**
 * Peças das telas de Marketing no desenho da CoinPag (prefixo vzi-). Mesmas props das peças do kit do seller
 * que elas substituem nestas telas, para que as regras e os textos de cada tela continuem iguais.
 */
import type { ReactNode } from "react";
import type { TxTone } from "@/components/seller-ui/txMeta";
import { Badge, Empty, Kpis, SearchBox, Seg, toneOf } from "@/components/integrations/vzi";

export interface StatCell { label: string; value: ReactNode; sub?: ReactNode; featured?: boolean; meter?: number; loading?: boolean }

export function StatBand({ cells, label }: { cells: StatCell[]; label: string }) {
  return <Kpis label={label} cells={cells.map((c) => ({ label: c.label, value: c.value, sub: c.sub, loading: c.loading, dot: c.featured ? "violet" : undefined }))} />;
}

export function FilterPills<T extends string>({ value, options, onChange, label }: { value: T; options: Array<{ value: T; label: string; count?: number }>; onChange: (v: T) => void; label: string; className?: string }) {
  return <Seg value={value} options={options} onChange={onChange} label={label} />;
}

export function EmptyPanel({ icon, title, text, action }: { icon?: ReactNode; title: string; text: string; action?: ReactNode }) {
  return <Empty icon={icon} title={title} text={text}>{action}</Empty>;
}

export function SearchField({ value, onChange, placeholder, label, className }: { value: string; onChange: (v: string) => void; placeholder: string; label: string; className?: string }) {
  return <SearchBox value={value} onChange={onChange} placeholder={placeholder} label={label} className={className} />;
}

export function StatusPill({ label, tone, className }: { label: string; tone: TxTone; className?: string }) {
  return <Badge tone={tone === "ok" ? "ok" : toneOf(tone)} className={className}>{label}</Badge>;
}
