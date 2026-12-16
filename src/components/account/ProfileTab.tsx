import { useProfile } from "@/hooks/useProfile";
import { EmptyPanel } from "@/components/seller-ui/EmptyPanel";
import { AddressPanel } from "./AddressPanel";
import { FeesPanel } from "./FeesPanel";
import { FactsBlock, PhotoBlock } from "./IdentityCard";
import { PersonalPanel } from "./PersonalPanel";

/** Aba Perfil: foto, dados, endereço, taxas e os fatos da conta, um bloco embaixo do outro. */
export function ProfileTab({ spotlightAddress, onSpotlightDone }: { spotlightAddress: boolean; onSpotlightDone: () => void }) {
  const { profile, loading, error, refresh } = useProfile();

  if (loading) {
    return (
      <div className="vzm-blocks" aria-busy="true" aria-label="Carregando o perfil">
        {[0, 1, 2].map((i) => (
          <div key={i} className="vzm-block" aria-hidden>
            <div className="vzm-block-head"><span className="vp-skel block h-4 w-28" /><span className="vp-skel mt-2 block h-3 w-44" /></div>
            <div className="vzm-block-body"><span className="vp-skel block h-24 w-full" /></div>
          </div>
        ))}
      </div>
    );
  }
  if (!profile) {
    return (
      <div className="vzm-panel">
        <EmptyPanel
          title={error ? "Não conseguimos carregar o seu perfil" : "Perfil não encontrado"}
          text={error ? "Confira a conexão e tente de novo." : "Sua conta não tem um perfil criado. Fale com o suporte para regularizar."}
          action={error ? <button type="button" className="vp-cta" onClick={() => void refresh()}>Tentar de novo</button> : undefined}
        />
      </div>
    );
  }

  return (
    <div className="vzm-blocks">
      <PhotoBlock />
      <PersonalPanel />
      <AddressPanel spotlight={spotlightAddress} onSpotlightDone={onSpotlightDone} />
      <FeesPanel />
      <FactsBlock />
    </div>
  );
}
