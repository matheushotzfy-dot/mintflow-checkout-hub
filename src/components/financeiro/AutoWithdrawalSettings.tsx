/**
 * Saque automático: uma linha clicável (estado atual) que abre o diálogo para ligar/desligar, valor alvo e chave Pix.
 * Salvar passa pela senha (`sensitive-financial-action`, ação `configure_auto_withdraw`).
 */
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useKycStatus } from "@/hooks/useKycStatus";
import { usePixKeys } from "@/hooks/useQueryData";
import { toast } from "sonner";
import { Zap, Loader2, ShieldAlert, ChevronRight, PlusCircle } from "lucide-react";
import { getPixKeyMeta } from "@/components/financeiro/WithdrawDestinationPicker";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FinStatus } from "@/components/financeiro/vz";
import { maskBRL, parseBRL, toMaskedBRL } from "@/components/seller-ui/money";
import { ReauthenticationDialog } from "@/components/security/ReauthenticationDialog";
import { friendlyError } from "@/lib/friendlyError";
import { displayPixKey } from "@/lib/financial-input";

type Config = {
  id: string;
  user_id: string;
  enabled: boolean;
  target_amount: number | null;
  pix_key_id: string | null;
};

const MIN = 50;
const MAX = 10000;
const fmt = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

export default function AutoWithdrawalSettings() {
  const { user } = useAuth();
  const kyc = useKycStatus();
  const { data: pixKeys = [] } = usePixKeys();
  const [config, setConfig] = useState<Config | null>(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reauthOpen, setReauthOpen] = useState(false);

  // form state
  const [enabled, setEnabled] = useState(false);
  const [amountStr, setAmountStr] = useState("");
  const [pixKeyId, setPixKeyId] = useState("");

  const kycOk = kyc.approved;
  const activeKeys = useMemo(
    () => (pixKeys as Array<{ id: string; key_type: string; key_value?: string | null; key_value_masked?: string | null }>),
    [pixKeys]
  );

  useEffect(() => {
    if (!user?.id) return;
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("seller_auto_withdraw")
        .select("id, user_id, enabled, target_amount, pix_key_id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (data) setConfig(data as Config);
      setLoading(false);
    })();
  }, [user?.id]);

  // hydrate form when opening
  useEffect(() => {
    if (!open) return;
    setEnabled(config?.enabled ?? false);
    setAmountStr(toMaskedBRL(Number(config?.target_amount ?? 0)));
    setPixKeyId(config?.pix_key_id || (activeKeys.length === 1 ? activeKeys[0].id : ""));
  }, [open, config, activeKeys]);

  const amountNum = parseBRL(amountStr);
  const amountError = amountStr && (amountNum < MIN || amountNum > MAX)
    ? `Entre ${fmt(MIN)} e ${fmt(MAX)}`
    : "";
  const formValid = amountNum >= MIN && amountNum <= MAX && !!pixKeyId;
  const canSave = !saving && (enabled ? formValid : true);

  const selectedKey = activeKeys.find(k => k.id === (config?.pix_key_id || ""));
  const visibleKey = (k?: typeof selectedKey) => k ? displayPixKey(k.key_value, k.key_type, k.key_value_masked) : "";

  function handleSave() {
    if (!user?.id || !canSave) return;
    setReauthOpen(true);
  }

  async function confirmSave(password: string) {
    if (!user?.id || !canSave) return;
    setSaving(true);
    const payload = {
      enabled,
      target_amount: enabled ? amountNum : (config?.target_amount ?? MIN),
      pix_key_id: enabled ? pixKeyId : (config?.pix_key_id ?? null),
    };
    const { data, error } = await supabase.functions.invoke("sensitive-financial-action", {
      body: { action: "configure_auto_withdraw", password, payload },
    });
    setSaving(false);
    if (error || !data?.success) {
      toast.error(data?.error || friendlyError(error, "Não foi possível salvar a configuração"));
      return;
    }
    setConfig((current) => ({
      id: current?.id ?? "pending-refresh",
      user_id: user.id,
      enabled: payload.enabled,
      target_amount: payload.target_amount,
      pix_key_id: payload.pix_key_id,
    }));
    setReauthOpen(false);
    setOpen(false);
    toast.success(enabled ? "Saque automático ativado" : "Saque automático desativado");
  }

  const isActive = !!config?.enabled;

  return (
    <>
      <ReauthenticationDialog
        open={reauthOpen}
        busy={saving}
        title="Autorizar saque automático"
        description="Digite sua senha atual para confirmar esta configuração financeira."
        onOpenChange={setReauthOpen}
        onConfirm={confirmSave}
      />
      <button type="button" onClick={() => setOpen(true)} disabled={loading} className="vzf-auto">
        <span className="vzf-glyph" data-tone="brand" aria-hidden><Zap /></span>
        <span className="vzf-row-main">
          <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
            <b style={{ fontSize: 14.5, fontWeight: 600, whiteSpace: "normal" }}>Saque automático</b>
            {isActive ? <FinStatus tone="ok">Ligado</FinStatus> : <FinStatus tone="idle">Desligado</FinStatus>}
          </span>
          <small style={{ marginTop: 4, fontSize: 12.5, lineHeight: 1.45 }}>
            {isActive
              ? `${fmt(Number(config?.target_amount || 0))} na chave ${selectedKey ? getPixKeyMeta(selectedKey.key_type).label : ""} ${visibleKey(selectedKey)}`.replace(/\s+/g, " ").trim()
              : "Pede o saque sozinho ao atingir um valor"}
          </small>
        </span>
        <ChevronRight aria-hidden />
      </button>

      <Dialog open={open} onOpenChange={(o) => { if (!saving) setOpen(o); }}>
        <DialogContent className="vzf-dialog">
          <div className="vzf-dialog-head">
            <DialogTitle asChild><h2>Saque automático</h2></DialogTitle>
            <DialogDescription>Pede o saque sozinho quando o saldo disponível chega no valor alvo.</DialogDescription>
          </div>
          <form className="flex min-h-0 flex-1 flex-col" noValidate onSubmit={(e) => { e.preventDefault(); handleSave(); }}>
            <div className="vzf-dialog-body">
              {!kycOk && (
                <div className="vzf-note" data-tone="warn">
                  <ShieldAlert aria-hidden />
                  <div className="vzf-note-body"><p style={{ color: "hsl(var(--foreground))" }}>O saque só é processado depois que a sua verificação for aprovada.</p></div>
                </div>
              )}

              <label className="vzf-choice" style={{ cursor: "pointer" }} htmlFor="auto-withdraw-enabled">
                <span className="vzf-glyph" data-tone="brand" aria-hidden><Zap /></span>
                <span className="vzf-row-main">
                  <b>{enabled ? "Automação ligada" : "Automação desligada"}</b>
                  <small>{enabled ? "Os saques serão criados sozinhos." : "Ligue para escolher o valor e a chave."}</small>
                </span>
                <Switch id="auto-withdraw-enabled" checked={enabled} onCheckedChange={setEnabled} aria-label="Ligar o saque automático" />
              </label>

              {enabled && (
                <>
                  <div className="vzf-field">
                    <label className="vzf-field-label" htmlFor="auto-withdraw-amount">Valor alvo <em>de {fmt(MIN)} a {fmt(MAX)}</em></label>
                    <div className="vzf-amount" data-invalid={amountError ? "true" : undefined}>
                      <span aria-hidden>R$</span>
                      <input
                        id="auto-withdraw-amount" type="text" inputMode="numeric" autoComplete="off" autoFocus
                        value={amountStr} onChange={(e) => setAmountStr(maskBRL(e.target.value))}
                        placeholder="1.500,00" aria-invalid={!!amountError} aria-describedby="auto-withdraw-amount-msg"
                        className="vzf-amount-input"
                      />
                    </div>
                    <div className="vzf-quick" style={{ gridTemplateColumns: "repeat(5, minmax(0, 1fr))" }}>
                      {[500, 1000, 2500, 5000, 10000].map((v) => (
                        <button key={v} type="button" className="vzf-btn" data-size="sm" aria-pressed={amountNum === v} data-tone={amountNum === v ? "primary" : undefined} onClick={() => setAmountStr(toMaskedBRL(v))}>
                          {v >= 1000 ? `${v / 1000} mil` : v}
                        </button>
                      ))}
                    </div>
                    {amountError
                      ? <p id="auto-withdraw-amount-msg" role="alert" className="vzf-hint" data-tone="error">{amountError}</p>
                      : <span id="auto-withdraw-amount-msg" className="sr-only">Valor entre {fmt(MIN)} e {fmt(MAX)}</span>}
                  </div>

                  <div className="vzf-field">
                    <span className="vzf-field-label">Chave Pix que recebe {activeKeys.length > 0 && <em>{activeKeys.length} {activeKeys.length === 1 ? "chave" : "chaves"}</em>}</span>
                    {activeKeys.length === 0 ? (
                      <div className="vzf-note">
                        <PlusCircle aria-hidden />
                        <div className="vzf-note-body"><p>Cadastre uma chave Pix em Dados bancários para ligar o saque automático.</p></div>
                      </div>
                    ) : (
                      <div className="vzf-choices" role="radiogroup" aria-label="Chave Pix que recebe">
                        {activeKeys.map((k) => {
                          const meta = getPixKeyMeta(k.key_type);
                          return (
                            <button key={k.id} type="button" role="radio" aria-checked={pixKeyId === k.id} className="vzf-choice" onClick={() => setPixKeyId(k.id)}>
                              <span className="vzf-radio" aria-hidden />
                              <span className="vzf-glyph" data-tone="pix" aria-hidden><meta.icon /></span>
                              <span className="vzf-row-main"><small>{meta.label}</small><b className="vzf-mono">{displayPixKey(k.key_value, k.key_type, k.key_value_masked)}</b></span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {formValid
                      ? <p className="vzf-hint" style={{ marginTop: 4 }}>Quando o seu saldo disponível chegar a <b className="vzf-num" style={{ color: "hsl(var(--foreground))" }}>{fmt(amountNum)}</b>, um saque desse valor é pedido sozinho para a chave escolhida.</p>
                      : activeKeys.length > 0 && <p className="vzf-hint">Escolha a chave e informe o valor para salvar.</p>}
                  </div>
                </>
              )}
            </div>

            <div className="vzf-dialog-foot">
              <button type="button" onClick={() => setOpen(false)} disabled={saving} className="vzf-btn" data-tone="quiet">Cancelar</button>
              <button type="submit" disabled={!canSave} className="vzf-btn" data-tone="primary">
                {saving ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : null}
                {enabled ? "Salvar configuração" : "Salvar"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
