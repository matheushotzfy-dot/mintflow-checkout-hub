import { CreditCard, FileText, QrCode } from "lucide-react";
import { cn } from "@/lib/utils";
import { initials, isPixMethod, type TxTone } from "./txMeta";
import "@/styles/vz-shell.css";

/** Status de venda: etiqueta pequena com ponto. Verde só para paga. */
export function StatusPill({ label, tone, className }: { label: string; tone: TxTone; className?: string }) {
  return <span data-tone={tone} className={cn("vzs-status", className)}>{label}</span>;
}

export function Avatar({ name, ok, size = 44 }: { name: string; ok?: boolean; size?: number }) {
  return (
    <span style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.32)) }} data-ok={ok || undefined} className="vzs-avatar">{initials(name)}</span>
  );
}

/** Ícone + nome do meio de pagamento (Pix em ciano). */
export function MethodMark({ method, className }: { method: string | null | undefined; className?: string }) {
  const m = (method || "").toLowerCase();
  const pix = isPixMethod(m);
  const card = m === "credit_card" || m === "card" || m.includes("cart");
  const Icon = pix ? QrCode : card ? CreditCard : FileText;
  const label = pix ? "Pix" : card ? "Cartão" : m === "boleto" ? "Boleto" : method || "—";
  return (
    <span className={cn("inline-flex items-center gap-2 text-[13px] font-medium text-foreground", className)}>
      <Icon className={cn("h-[15px] w-[15px]", pix ? "text-[hsl(var(--vz-cyan))]" : "text-muted-foreground")} />{label}
    </span>
  );
}
