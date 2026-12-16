import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import "@/styles/vz-shell.css";

/** Campo de busca de lista (36px, canto 10), com botão de limpar. */
export function SearchField({ value, onChange, placeholder, label, className }: {
  value: string; onChange: (v: string) => void; placeholder: string; label: string; className?: string;
}) {
  return (
    <label className={cn("relative block", className)}>
      <span className="sr-only">{label}</span>
      <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="vzs-search" />
      {value && (
        <button type="button" onClick={() => onChange("")} aria-label="Limpar busca" className="vzs-icon-btn !absolute right-1 top-1/2 !h-7 !w-7 -translate-y-1/2">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </label>
  );
}
