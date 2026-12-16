/**
 * Minha conta: perfil, identidade (verificação) e segurança numa só página.
 * Estrutura de "configurações": quem é a conta no topo, as três áreas num menu à esquerda (no celular, uma fileira)
 * e, à direita, blocos com o nome à esquerda e o conteúdo à direita.
 * A área vive na URL (`?tab=`), então cada uma pode ser linkada e o voltar do navegador funciona.
 * Os links antigos continuam valendo: `?tab=identidade&scrollTo=kyc` e `?focus=address`.
 */
import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { KeyRound, ScanFace, UserRound, type LucideIcon } from "lucide-react";
import { Seo } from "@/components/Seo";
import { useProfile } from "@/hooks/useProfile";
import { kycInfo, parseAccountTab, type AccountTab } from "@/components/account/accountMeta";
import { AccountHeader } from "@/components/account/IdentityCard";
import { ProfileTab } from "@/components/account/ProfileTab";
import { IdentityTab } from "@/components/account/IdentityTab";
import { SecurityTab } from "@/components/account/SecurityTab";
import "@/components/account/account.css";
import "@/styles/vz-conta.css";

const AREAS: { value: AccountTab; label: string; icon: LucideIcon; hint: string }[] = [
  { value: "perfil", label: "Perfil", icon: UserRound, hint: "Foto, dados, endereço e taxas" },
  { value: "identidade", label: "Identidade", icon: ScanFace, hint: "Verificação e saques" },
  { value: "seguranca", label: "Segurança", icon: KeyRound, hint: "Senha e aparelhos" },
];

export default function PerfilHub() {
  const [params, setParams] = useSearchParams();
  const { profile } = useProfile();
  const tab = parseAccountTab(params.get("tab"));
  const kyc = profile ? kycInfo(profile.account_status) : null;

  const go = (next: AccountTab) => setParams(next === "perfil" ? {} : { tab: next }, { replace: true });
  // Os avisos de chegada (?focus, ?scrollTo) valem uma vez: depois de usados saem da URL.
  const clear = useCallback((key: string) => {
    const next = new URLSearchParams(params);
    next.delete(key);
    setParams(next, { replace: true });
  }, [params, setParams]);
  const doneAddress = useCallback(() => clear("focus"), [clear]);
  const doneDocs = useCallback(() => clear("scrollTo"), [clear]);
  const current = AREAS.find((a) => a.value === tab)!;

  return (
    <div className="vzm vzm-acc">
      <Seo title="Minha conta | VetzPay" description="Seus dados, a verificação da conta e a segurança do acesso." path="/perfil" noindex />
      <header className="vzm-acc-head">
        <div className="min-w-0">
          <h1 className="vzm-h1">Minha conta</h1>
          <p className="vzm-lead">Seus dados, a verificação da conta e a segurança do acesso.</p>
        </div>
        <AccountHeader />
      </header>

      <div className="vzm-acc-body">
        <nav className="vzm-acc-nav" aria-label="Áreas da conta">
          {AREAS.map((a) => {
            const needs = a.value === "identidade" && kyc && kyc.key !== "approved";
            return (
              <button
                key={a.value}
                type="button"
                onClick={() => go(a.value)}
                aria-current={tab === a.value ? "page" : undefined}
                className="vzm-acc-link"
              >
                <a.icon aria-hidden />
                <span className="min-w-0">
                  <span className="vzm-acc-link-label">{a.label}</span>
                  <span className="vzm-acc-link-hint">{a.value === "identidade" && kyc ? kyc.label : a.hint}</span>
                </span>
                {needs && <span className="vzm-dot" data-tone={kyc.tone} aria-label="Precisa de atenção" />}
              </button>
            );
          })}
        </nav>

        <div className="vzm-acc-main" role="region" aria-label={current.label}>
          {tab === "perfil" && <ProfileTab spotlightAddress={params.get("focus") === "address"} onSpotlightDone={doneAddress} />}
          {tab === "identidade" && <IdentityTab scrollToDocs={params.get("scrollTo") === "kyc"} onScrolled={doneDocs} />}
          {tab === "seguranca" && <SecurityTab />}
        </div>
      </div>
    </div>
  );
}
