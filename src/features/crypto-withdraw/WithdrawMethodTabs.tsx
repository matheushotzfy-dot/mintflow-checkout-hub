import { Link } from "react-router-dom";
import { Bitcoin, Zap } from "lucide-react";
import "@/styles/vz-financeiro.css";

export type WithdrawMethod = "pix" | "cripto";

const TABS = [
  { id: "pix" as const, label: "Pix", to: "/financeiro/saques", icon: Zap },
  { id: "cripto" as const, label: "Cripto (USDT)", to: "/financeiro/saques?tab=cripto", icon: Bitcoin },
];

/** Troca entre o saque por Pix e o saque em cripto. São links (cada um tem o seu endereço), não abas do Radix. */
export function WithdrawMethodTabs({ active }: { active: WithdrawMethod }) {
  return (
    <nav aria-label="Forma de saque" className="vzf-seg" style={{ justifySelf: "start" }}>
      {TABS.map((t) => (
        <Link key={t.id} to={t.to} aria-current={active === t.id ? "page" : undefined} className="vzf-seg-item">
          <t.icon aria-hidden />{t.label}
        </Link>
      ))}
    </nav>
  );
}
