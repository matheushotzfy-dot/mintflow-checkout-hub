import { cn } from "@/lib/utils";
import "@/styles/vz-shell.css";

export interface FilterOption<T extends string> { value: T; label: string; count?: number }

/** Filtro segmentado (uma opção ativa por vez), num trilho com fio. Rola na horizontal no celular. */
export function FilterPills<T extends string>({ value, options, onChange, label, className }: {
  value: T; options: FilterOption<T>[]; onChange: (v: T) => void; label: string; className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("vzs-seg", className)}>
      {options.map((o) => (
        <button key={o.value} type="button" className="vp-pill" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
          {o.count !== undefined && <span className="vzs-seg-count tabular-nums">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}
