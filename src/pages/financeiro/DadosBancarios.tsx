import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useBankAccounts, usePixKeys, useInvalidateAll } from "@/hooks/useQueryData";
import { Building2, Plus, Trash2, User, Mail, Phone, Hash, Shuffle, Landmark, LockKeyhole, PiggyBank } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FinEmpty, FinHead, FinNote, FinPage } from "@/components/financeiro/vz";
import { ConfirmDialog } from "@/components/seller-ui/confirm";
import { BankCombobox } from "@/components/ui/bank-combobox";
import { toast } from "sonner";
import {
  bankAccountSchema,
  pixKeySchema,
  flattenZodErrors,
  type FieldErrors,
} from "@/lib/validation";
import { friendlyError } from "@/lib/friendlyError";
import { ReauthenticationDialog } from "@/components/security/ReauthenticationDialog";
import { detectPixKeyType, displayPixKey, formatPixKey, maskAccount, maskAgency, maskDocument } from "@/lib/financial-input";
import { getPixKeyMeta } from "@/components/financeiro/WithdrawDestinationPicker";
import { SectionTabs } from "@/components/seller-ui/SectionTabs";

const MAX_PIX_KEYS = 3;

const PIX_TYPES = [
  { value: "cpf" as const, label: "CPF", description: "Documento pessoal", icon: User },
  { value: "cnpj" as const, label: "CNPJ", description: "Documento empresarial", icon: Hash },
  { value: "email" as const, label: "E-mail", description: "Endereço cadastrado", icon: Mail },
  { value: "phone" as const, label: "Telefone", description: "Celular com DDD", icon: Phone },
  { value: "random" as const, label: "Aleatória", description: "Chave gerada", icon: Shuffle },
];

const PIX_PLACEHOLDER: Record<string, string> = {
  cpf: "000.000.000-00",
  cnpj: "00.000.000/0000-00",
  email: "voce@email.com",
  phone: "(00) 00000-0000",
  random: "Cole a chave aleatória",
};

const PIX_HINT: Record<string, string> = {
  cpf: "Só números; formatamos para você.",
  cnpj: "Só números; formatamos para você.",
  email: "O e-mail que está cadastrado como chave no seu banco.",
  phone: "Celular com DDD, o mesmo cadastrado como chave.",
  random: "Cole a chave aleatória que o seu banco gerou.",
};

const ACCOUNT_TYPES = [
  { value: "corrente" as const, label: "Conta corrente", description: "Movimentação diária", icon: Landmark },
  { value: "poupanca" as const, label: "Poupança", description: "Conta de rendimento", icon: PiggyBank },
];

type PixForm = { key_type: "cpf" | "cnpj" | "email" | "phone" | "random"; key_value: string };
type BankForm = {
  bank_name: string; bank_code: string; agency: string; account_number: string;
  account_type: "corrente" | "poupanca"; holder_name: string; holder_document: string;
};

export default function DadosBancarios() {
  const { user } = useAuth();
  const { data: accounts = [] } = useBankAccounts();
  const { data: pixKeys = [] } = usePixKeys();
  const invalidateAll = useInvalidateAll();

  const [pixOpen, setPixOpen] = useState(false);
  const [bankOpen, setBankOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reauthOpen, setReauthOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<{ action: string; payload: Record<string, unknown>; onSuccess: () => void } | null>(null);
  const [toRemove, setToRemove] = useState<{ kind: "pix" | "bank"; id: string; name: string } | null>(null);

  const [pixForm, setPixForm] = useState<PixForm>({ key_type: "cpf", key_value: "" });
  const [pixErrors, setPixErrors] = useState<FieldErrors<PixForm>>({});

  const [bankForm, setBankForm] = useState<BankForm>({
    bank_name: "", bank_code: "", agency: "", account_number: "",
    account_type: "corrente", holder_name: "", holder_document: "",
  });
  const [bankErrors, setBankErrors] = useState<FieldErrors<BankForm>>({});

  const handleAddPix = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const parsed = pixKeySchema.safeParse(pixForm);
    if (!parsed.success) {
      const errs = flattenZodErrors<PixForm>(parsed.error);
      setPixErrors(errs);
      toast.error(Object.values(errs)[0] || "Verifique os campos");
      return;
    }
    setPixErrors({});
    setPendingAction({
      action: "add_pix_key",
      payload: { key_type: parsed.data.key_type, key_value: parsed.data.key_value.trim() },
      onSuccess: () => {
        toast.success("Chave Pix adicionada");
        setPixForm({ key_type: "cpf", key_value: "" });
        setPixOpen(false);
        invalidateAll(["pix_keys"]);
      },
    });
    setReauthOpen(true);
  };

  const handleDeletePix = (id: string) => {
    if (!user) return;
    setPendingAction({ action: "delete_pix_key", payload: { id }, onSuccess: () => {
      toast.success("Chave removida");
      invalidateAll(["pix_keys"]);
    } });
    setReauthOpen(true);
  };

  const handleAddBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const parsed = bankAccountSchema.safeParse(bankForm);
    if (!parsed.success) {
      const errs = flattenZodErrors<BankForm>(parsed.error);
      setBankErrors(errs);
      toast.error(Object.values(errs)[0] || "Verifique os campos");
      return;
    }
    setBankErrors({});
    setPendingAction({
      action: "add_bank_account",
      payload: {
      bank_name: parsed.data.bank_name,
      bank_code: parsed.data.bank_code || null,
      agency: parsed.data.agency,
      account_number: parsed.data.account_number,
      account_type: parsed.data.account_type,
      holder_name: parsed.data.holder_name,
      holder_document: parsed.data.holder_document.replace(/\D/g, ""),
      },
      onSuccess: () => {
        toast.success("Conta bancária adicionada");
        setBankForm({ bank_name: "", bank_code: "", agency: "", account_number: "", account_type: "corrente", holder_name: "", holder_document: "" });
        setBankOpen(false);
        invalidateAll(["bank_accounts"]);
      },
    });
    setReauthOpen(true);
  };

  const handleDeleteBank = (id: string) => {
    if (!user) return;
    setPendingAction({ action: "delete_bank_account", payload: { id }, onSuccess: () => {
      toast.success("Conta removida");
      invalidateAll(["bank_accounts"]);
    } });
    setReauthOpen(true);
  };

  // Remover pede duas confirmações: esta (o que será removido) e depois a senha.
  const confirmRemove = () => {
    if (!toRemove) return;
    if (toRemove.kind === "pix") handleDeletePix(toRemove.id);
    else handleDeleteBank(toRemove.id);
    setToRemove(null);
  };

  const confirmSensitiveAction = async (currentPassword: string) => {
    if (!pendingAction) return;
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("sensitive-financial-action", {
      body: { action: pendingAction.action, password: currentPassword, payload: pendingAction.payload },
    });
    setBusy(false);
    if (error || !data?.success) {
      toast.error(data?.error || friendlyError(error, "Não foi possível concluir a operação"));
      return;
    }
    pendingAction.onSuccess();
    setPendingAction(null);
    setReauthOpen(false);
  };

  const clearPixError = (field: keyof PixForm) => {
    if (pixErrors[field]) setPixErrors((p) => ({ ...p, [field]: undefined }));
  };
  const clearBankError = (field: keyof BankForm) => {
    if (bankErrors[field]) setBankErrors((p) => ({ ...p, [field]: undefined }));
  };

  const pixFull = pixKeys.length >= MAX_PIX_KEYS;

  const initials = (name: string) => name.replace(/[^\p{L}\p{N} ]/gu, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "—";

  return (
    <FinPage>
      <ReauthenticationDialog
        open={reauthOpen}
        busy={busy}
        onOpenChange={(open) => { setReauthOpen(open); if (!open) setPendingAction(null); }}
        onConfirm={confirmSensitiveAction}
      />
      <SectionTabs section="money" />
      <FinHead
        crumb="Financeiro / Dados bancários"
        title="Dados bancários"
        sub="As chaves Pix que recebem os seus saques e as contas que você guarda. Qualquer mudança aqui pede a sua senha."
      />

      {/* Chaves Pix: três vagas fixas, cheias ou livres */}
      <section className="vzf-section" aria-label="Chaves Pix">
        <div className="vzf-section-head">
          <h2>
            Chaves Pix
            <span className="vzf-meter" aria-hidden>{Array.from({ length: MAX_PIX_KEYS }, (_, i) => <i key={i} data-on={i < pixKeys.length ? "true" : undefined} />)}</span>
            <span className="vzf-count">{pixKeys.length} de {MAX_PIX_KEYS}</span>
          </h2>
          <button type="button" onClick={() => setPixOpen(true)} disabled={pixFull} className="vzf-btn" data-tone="primary"><Plus aria-hidden />Nova chave</button>
        </div>
        <ul className="vzf-slots" style={{ margin: 0, padding: 0, listStyle: "none" }}>
          {pixKeys.map((pk, i) => {
            const meta = getPixKeyMeta(pk.key_type);
            const shownKey = displayPixKey(pk.key_value, pk.key_type, (pk as { key_value_masked?: string | null }).key_value_masked);
            return (
              <li key={pk.id} className="vzf-slot">
                <div className="vzf-slot-top">
                  <span className="vzf-glyph" data-tone="pix" aria-hidden><meta.icon /></span>
                  <span className="vzf-label">Chave {String(i + 1).padStart(2, "0")}</span>
                  <button type="button" aria-label={`Remover chave ${meta.label}`} onClick={() => setToRemove({ kind: "pix", id: pk.id, name: shownKey })} className="vzf-btn" data-tone="quiet" data-icon="" data-size="sm">
                    <Trash2 aria-hidden />
                  </button>
                </div>
                <div className="vzf-slot-key">
                  <small>{meta.label}</small>
                  <b>{shownKey}</b>
                </div>
              </li>
            );
          })}
          {Array.from({ length: Math.max(0, MAX_PIX_KEYS - pixKeys.length) }, (_, i) => (
            <li key={`free-${i}`} style={{ display: "grid" }}>
              <button type="button" className="vzf-slot-add" onClick={() => setPixOpen(true)}>
                <span className="vzf-glyph" aria-hidden><Plus /></span>
                <span><b>{i === 0 ? (pixKeys.length === 0 ? "Cadastrar a primeira chave" : "Adicionar chave") : "Vaga livre"}</b>{i === 0 ? "CPF, CNPJ, e-mail, telefone ou aleatória." : "Cabe mais uma chave aqui."}</span>
              </button>
            </li>
          ))}
        </ul>
        {pixFull && <p className="vzf-hint">Você chegou ao limite de {MAX_PIX_KEYS} chaves. Remova uma para cadastrar outra.</p>}
      </section>

      {/* Contas bancárias */}
      <section className="vzf-section" aria-label="Contas bancárias">
        <div className="vzf-section-head">
          <h2>Contas bancárias <span className="vzf-count">{accounts.length}</span></h2>
          <button type="button" onClick={() => setBankOpen(true)} className="vzf-btn"><Plus aria-hidden />Nova conta</button>
        </div>
        <div className="vzf-panel">
          {accounts.length === 0 ? (
            <FinEmpty icon={<Building2 />} title="Nenhuma conta bancária ainda" text="Guarde os dados da conta em que você recebe. Os saques continuam saindo por Pix."
              action={<button type="button" onClick={() => setBankOpen(true)} className="vzf-btn">Cadastrar conta</button>} />
          ) : (
            <ul className="vzf-bank-grid" style={{ margin: 0, padding: 0, listStyle: "none" }}>
              {accounts.map((acc) => (
                <li key={acc.id} className="vzf-bank">
                  <span className="vzf-bank-mark" aria-hidden>{initials(acc.bank_name)}</span>
                  <div className="vzf-bank-cell">
                    <b>{acc.bank_name}{acc.is_primary && <span className="vzf-tag">Principal</span>}</b>
                    <small>{acc.account_type === "poupanca" ? "Poupança" : "Conta corrente"}</small>
                  </div>
                  <div className="vzf-bank-cell" data-wide="">
                    <small>Agência e conta</small>
                    <b className="vzf-mono">{acc.agency} · {(acc as { account_number_masked?: string | null }).account_number_masked ?? "••••"}</b>
                  </div>
                  <div className="vzf-bank-cell" data-wide="">
                    <small>Titular</small>
                    <b>{acc.holder_name}</b>
                  </div>
                  <button type="button" aria-label={`Remover conta ${acc.bank_name}`} onClick={() => setToRemove({ kind: "bank", id: acc.id, name: acc.bank_name })} className="vzf-btn" data-tone="quiet" data-icon="" data-size="sm">
                    <Trash2 aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <FinNote icon={<LockKeyhole aria-hidden />} title="Os saques saem só por Pix">
        A conta bancária fica guardada como referência. Para receber, mantenha ao menos uma chave Pix no seu nome ou no da sua empresa.
      </FinNote>

      {/* Nova chave Pix */}
      <Dialog open={pixOpen} onOpenChange={(o) => { setPixOpen(o); if (!o) setPixErrors({}); }}>
        <DialogContent className="vzf-dialog">
          <div className="vzf-dialog-head">
            <DialogTitle asChild><h2>Nova chave Pix</h2></DialogTitle>
            <DialogDescription>Escolha o tipo e digite a chave. Vamos pedir sua senha para salvar.</DialogDescription>
          </div>
          <form onSubmit={handleAddPix} noValidate className="flex min-h-0 flex-1 flex-col">
            <div className="vzf-dialog-body">
              <div className="vzf-field">
                <span className="vzf-field-label">Tipo de chave</span>
                <div role="radiogroup" aria-label="Tipo de chave" className="vzf-types">
                  {PIX_TYPES.map((t) => (
                    <button key={t.value} type="button" role="radio" aria-checked={pixForm.key_type === t.value} className="vzf-type" onClick={() => { setPixForm({ ...pixForm, key_type: t.value }); clearPixError("key_value"); }}>
                      <t.icon aria-hidden />{t.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="vzf-field">
                <label className="vzf-field-label" htmlFor="pix-key-input">Chave</label>
                <input
                  id="pix-key-input"
                  className="vzf-input vzf-mono"
                  value={pixForm.key_value}
                  autoFocus
                  spellCheck={false}
                  onChange={(e) => {
                    // Tipo escolhido manualmente como aleatória/e-mail é respeitado:
                    // nunca troca para celular/CPF ao colar ou digitar.
                    const locked = pixForm.key_type === "random" || pixForm.key_type === "email";
                    const detected = locked ? null : detectPixKeyType(e.target.value);
                    const nextType = detected ?? pixForm.key_type;
                    setPixForm({ key_type: nextType, key_value: formatPixKey(e.target.value, nextType) });
                    clearPixError("key_value");
                  }}
                  placeholder={PIX_PLACEHOLDER[pixForm.key_type]}
                  inputMode={pixForm.key_type === "email" || pixForm.key_type === "random" ? "text" : "numeric"}
                  autoComplete={pixForm.key_type === "email" ? "email" : pixForm.key_type === "phone" ? "tel" : "off"}
                  aria-invalid={pixErrors.key_value ? true : undefined}
                  aria-describedby="pix-key-input-msg"
                />
                <p id="pix-key-input-msg" className="vzf-hint" data-tone={pixErrors.key_value ? "error" : undefined}>{pixErrors.key_value || PIX_HINT[pixForm.key_type]}</p>
              </div>
            </div>
            <div className="vzf-dialog-foot">
              <button type="button" className="vzf-btn" data-tone="quiet" onClick={() => setPixOpen(false)} disabled={busy}>Cancelar</button>
              <button type="submit" disabled={busy} className="vzf-btn" data-tone="primary">{busy ? "Adicionando…" : "Adicionar chave Pix"}</button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Nova conta bancária */}
      <Dialog open={bankOpen} onOpenChange={(o) => { setBankOpen(o); if (!o) setBankErrors({}); }}>
        <DialogContent className="vzf-dialog" data-size="lg">
          <div className="vzf-dialog-head">
            <DialogTitle asChild><h2>Nova conta bancária</h2></DialogTitle>
            <DialogDescription>Use uma conta no seu nome ou da sua empresa. Vamos pedir sua senha para salvar.</DialogDescription>
          </div>
          <form onSubmit={handleAddBank} noValidate className="flex min-h-0 flex-1 flex-col">
            <div className="vzf-dialog-body">
              <BankField id="bank-name" label="Banco" error={bankErrors.bank_name}>
                <BankCombobox
                  id="bank-name"
                  bankName={bankForm.bank_name}
                  bankCode={bankForm.bank_code}
                  onSelect={(b) => {
                    setBankForm({ ...bankForm, bank_name: b.name, bank_code: b.code });
                    clearBankError("bank_name");
                    clearBankError("bank_code");
                  }}
                  onBankNameChange={(name) => {
                    setBankForm((f) => ({ ...f, bank_name: name }));
                    clearBankError("bank_name");
                  }}
                  invalid={!!bankErrors.bank_name}
                />
              </BankField>
              <div className="vzf-two">
                <BankField id="bank-agency" label="Agência" error={bankErrors.agency}>
                  <input
                    id="bank-agency" className="vzf-input vzf-mono"
                    value={bankForm.agency}
                    onChange={(e) => { setBankForm({ ...bankForm, agency: maskAgency(e.target.value) }); clearBankError("agency"); }}
                    placeholder="0001" inputMode="numeric" maxLength={7}
                    aria-invalid={bankErrors.agency ? true : undefined} aria-describedby="bank-agency-msg"
                  />
                </BankField>
                <BankField id="bank-account" label="Conta" error={bankErrors.account_number}>
                  <input
                    id="bank-account" className="vzf-input vzf-mono"
                    value={bankForm.account_number}
                    onChange={(e) => { setBankForm({ ...bankForm, account_number: maskAccount(e.target.value) }); clearBankError("account_number"); }}
                    placeholder="12345-6" inputMode="numeric" maxLength={18}
                    aria-invalid={bankErrors.account_number ? true : undefined} aria-describedby="bank-account-msg"
                  />
                </BankField>
              </div>
              <div className="vzf-field">
                <span className="vzf-field-label">Tipo de conta</span>
                <div className="vzf-two" role="radiogroup" aria-label="Tipo de conta">
                  {ACCOUNT_TYPES.map((t) => (
                    <button key={t.value} type="button" role="radio" aria-checked={bankForm.account_type === t.value} className="vzf-choice" onClick={() => setBankForm({ ...bankForm, account_type: t.value })}>
                      <span className="vzf-radio" aria-hidden />
                      <span className="vzf-row-main"><b>{t.label}</b><small>{t.description}</small></span>
                    </button>
                  ))}
                </div>
              </div>
              <BankField id="bank-holder" label="Nome do titular" error={bankErrors.holder_name}>
                <input
                  id="bank-holder" className="vzf-input"
                  value={bankForm.holder_name}
                  onChange={(e) => { setBankForm({ ...bankForm, holder_name: e.target.value }); clearBankError("holder_name"); }}
                  autoComplete="name"
                  aria-invalid={bankErrors.holder_name ? true : undefined} aria-describedby="bank-holder-msg"
                />
              </BankField>
              <BankField id="bank-document" label="CPF ou CNPJ do titular" error={bankErrors.holder_document} hint="Tem que ser o mesmo documento da conta bancária.">
                <input
                  id="bank-document" className="vzf-input vzf-mono"
                  value={bankForm.holder_document}
                  onChange={(e) => { setBankForm({ ...bankForm, holder_document: maskDocument(e.target.value) }); clearBankError("holder_document"); }}
                  placeholder="000.000.000-00" inputMode="numeric" maxLength={18}
                  aria-invalid={bankErrors.holder_document ? true : undefined} aria-describedby="bank-document-msg"
                />
              </BankField>
            </div>
            <div className="vzf-dialog-foot">
              <button type="button" className="vzf-btn" data-tone="quiet" onClick={() => setBankOpen(false)} disabled={busy}>Cancelar</button>
              <button type="submit" disabled={busy} className="vzf-btn" data-tone="primary">{busy ? "Salvando…" : "Salvar conta bancária"}</button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirmar remoção */}
      <ConfirmDialog
        open={!!toRemove}
        onOpenChange={(o) => { if (!o) setToRemove(null); }}
        title={toRemove?.kind === "pix" ? "Remover esta chave Pix?" : "Remover esta conta bancária?"}
        description="Na próxima etapa vamos pedir a sua senha para concluir."
        confirmLabel="Remover"
        cancelLabel="Manter"
        onConfirm={confirmRemove}
      >
        <p className="vzf-mono mt-3 break-all rounded-[10px] bg-muted px-3.5 py-2.5 text-[13px] text-foreground">{toRemove?.name}</p>
      </ConfirmDialog>
    </FinPage>
  );
}

function BankField({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="vzf-field">
      <label className="vzf-field-label" htmlFor={id}>{label}</label>
      {children}
      {(error || hint) && <p id={`${id}-msg`} className="vzf-hint" data-tone={error ? "error" : undefined}>{error || hint}</p>}
    </div>
  );
}
