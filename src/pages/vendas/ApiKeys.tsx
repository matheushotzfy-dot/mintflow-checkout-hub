/**
 * Credenciais de API: chaves para o sistema do vendedor falar com a VetzPay.
 * A chave secreta nasce na edge function `generate-api-key` e só aparece uma vez; o banco guarda o hash.
 * Pausar é reversível. Revogar é permanente (o banco recusa reativar) e exige confirmação.
 * Trocar cria uma chave nova com a antiga ainda valendo; só depois de o vendedor trocar no sistema dele é que revoga.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, BookOpenText, Hourglass, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Seo } from "@/components/Seo";
import { Badge, Bar, Code, Empty, Skel } from "@/components/integrations/vzi";
import { copyText } from "@/components/seller-ui/copy";
import { KeyNameDialog, SecretDialog, type KeyNameTarget, type RevealedKey, type SaveResult } from "@/components/integrations/KeyDialogs";
import { KeyList } from "@/components/integrations/KeyList";
import { MAX_API_KEYS, functionErrorMessage, keyState, nextKeyName, type ApiKeyRow } from "@/components/integrations/intMeta";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "@/components/seller-ui/confirm";

const COLUMNS = "id, name, public_key, secret_key_prefix, is_active, created_at, last_used_at, expires_at, revoked_at";

type Confirm = { kind: "revoke" | "delete"; key: ApiKeyRow } | null;

export default function ApiKeys() {
  const { user } = useAuth();
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [q, setQ] = useState("");
  const [nameTarget, setNameTarget] = useState<{ target: KeyNameTarget; id?: string; replaces?: ApiKeyRow } | null>(null);
  const [swapId, setSwapId] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<RevealedKey | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    const { data, error } = await supabase.from("api_keys").select(COLUMNS).eq("user_id", user.id).order("created_at", { ascending: false });
    if (error) { setLoadError(true); } else { setKeys((data ?? []) as ApiKeyRow[]); setLoadError(false); }
    setLoading(false);
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return term ? keys.filter((k) => k.name.toLowerCase().includes(term) || k.public_key.toLowerCase().includes(term)) : keys;
  }, [keys, q]);

  const full = keys.length >= MAX_API_KEYS;

  const saveName = async (name: string): Promise<SaveResult> => {
    const editing = nameTarget?.id;
    const replaces = nameTarget?.replaces;
    const { data, error } = await supabase.functions.invoke("generate-api-key", { body: editing ? { action: "rename", keyId: editing, name } : { action: "create", name } });
    if (error || !data?.success) return { ok: false, message: await functionErrorMessage(error, editing ? "Não foi possível renomear a chave." : "Não foi possível criar a chave.") };
    setNameTarget(null);
    if (editing) { toast.success("Nome atualizado."); }
    else {
      setRevealed({ name: data.data.name, public_key: data.data.public_key, secret_key: data.data.secret_key, replaces: replaces?.name });
      if (replaces) setSwapId(replaces.id);
    }
    await load();
    return { ok: true };
  };

  const toggle = async (k: ApiKeyRow) => {
    if (!user || busyId) return;
    const next = !k.is_active;
    setBusyId(k.id);
    const { error } = await supabase.from("api_keys").update({ is_active: next }).eq("id", k.id).eq("user_id", user.id);
    setBusyId(null);
    if (error) { toast.error(next ? "Não foi possível reativar a chave." : "Não foi possível pausar a chave."); return; }
    toast.success(next ? "Chave reativada." : "Chave pausada. Ela não autentica enquanto estiver assim.");
    await load();
  };

  const copyPublic = (k: ApiKeyRow) => { void copyText(k.public_key, "Chave pública copiada."); };

  const runConfirm = async () => {
    if (!confirm || !user) return;
    const { kind, key } = confirm;
    setConfirmBusy(true);
    if (kind === "revoke") {
      const { error } = await supabase.from("api_keys").update({ is_active: false, revoked_at: new Date().toISOString() }).eq("id", key.id).eq("user_id", user.id);
      setConfirmBusy(false);
      if (error) { toast.error("Não foi possível revogar a chave. Tente de novo."); return; }
      toast.success("Chave revogada.");
    } else {
      const { error } = await supabase.functions.invoke("generate-api-key", { body: { action: "delete", keyId: key.id } });
      setConfirmBusy(false);
      if (error) { toast.error(await functionErrorMessage(error, "Não foi possível excluir a chave.")); return; }
      toast.success("Chave excluída.");
    }
    setConfirm(null);
    if (swapId === key.id) setSwapId(null);
    await load();
  };

  const noRoom = () => toast.error(`Você já tem ${MAX_API_KEYS} chaves. Chaves revogadas e expiradas também contam: exclua uma da lista para criar outra.`);

  const newKey = () => {
    if (full) { noRoom(); return; }
    setNameTarget({ target: { mode: "create" } });
  };

  const swapKey = (k: ApiKeyRow) => {
    if (full) { noRoom(); return; }
    setNameTarget({ target: { mode: "replace", name: nextKeyName(k.name, keys.map((x) => x.name)), from: k.name }, replaces: k });
  };

  const empty = !loading && !loadError && keys.length === 0;

  return (
    <div className="vzi vzi-in space-y-6">
      <Seo title="Chaves de API | VetzPay" description="Crie e gerencie as chaves que conectam o seu sistema à VetzPay." path="/integracoes?tab=keys" noindex />

      <Bar
        title="Chaves de API"
        text="Cada chave tem uma parte pública, que identifica a conta, e uma secreta, que autoriza as chamadas. A secreta aparece inteira uma única vez."
        actions={
          <>
            <Link to="/integracoes?tab=api" className="vzi-btn" data-v="quiet"><BookOpenText />Documentação</Link>
            <button type="button" className="vzi-btn" data-v="primary" onClick={newKey}><Plus strokeWidth={2.4} />Nova chave</button>
          </>
        }
      />

      <aside className="vzi-notice" data-tone="cyan" aria-label="Situação da API">
        <Hourglass aria-hidden />
        <p className="min-w-0">
          <strong>A API de cobranças Pix ainda não está aberta.</strong>{" "}
          Suas chaves ficam guardadas e passam a valer quando ela abrir.{" "}
          <Link to="/integracoes?tab=api#cobrancas" className="vzi-link">Ver a prévia da API</Link>
        </p>
      </aside>

      {loadError ? (
        <section className="vzi-panel">
          <Empty icon={<AlertCircle aria-hidden />} title="Não foi possível carregar as chaves" text="Confira sua conexão e tente de novo. Suas chaves continuam salvas.">
            <button type="button" className="vzi-btn" onClick={() => { setLoading(true); void load(); }}>Tentar de novo</button>
          </Empty>
        </section>
      ) : loading ? (
        <div className="vzi-panel space-y-px" aria-busy="true">{Array.from({ length: 3 }, (_, i) => <Skel key={i} h={68} className="!rounded-none" />)}</div>
      ) : empty ? (
        <section className="vzi-panel">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-8 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center lg:gap-12">
            <div>
              <span className="vzi-label vzi-mono">nenhuma chave ainda</span>
              <h3 className="mt-2 text-[20px] font-semibold tracking-[-0.02em] text-foreground">Crie uma chave por sistema</h3>
              <p className="mt-2 max-w-[44ch] text-[13.5px] leading-relaxed text-muted-foreground">Uma para produção, outra para homologação. Se uma vazar, você revoga só ela e o resto continua funcionando.</p>
              <button type="button" className="vzi-btn mt-5" data-v="primary" onClick={newKey}><Plus strokeWidth={2.4} />Criar a primeira chave</button>
            </div>
            <dl className="vzi-params">
              <div><dt><b>pk_live_••••••••</b><small>pública</small></dt><dd>Identifica a sua conta. Pode aparecer em telas e registros.</dd></div>
              <div><dt><b>sk_live_••••••••</b><small><em>secreta</em></small></dt><dd>Autoriza as chamadas. Aparece inteira uma única vez, na hora de criar. Fica só no seu servidor.</dd></div>
            </dl>
          </div>
        </section>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <p className={cn("flex items-center gap-3 text-[12.5px]", full ? "text-warning" : "text-muted-foreground")}>
              <span aria-hidden className="vzi-meter" data-full={full || undefined}>
                {Array.from({ length: MAX_API_KEYS }, (_, i) => <i key={i} data-on={i < keys.length || undefined} />)}
              </span>
              <span className="vzi-mono">{keys.length}/{MAX_API_KEYS}</span>
              <span>{full ? "Limite atingido. Exclua uma chave para criar outra." : "chaves na conta, contando revogadas e vencidas"}</span>
            </p>
            {keys.length > 3 && (
              <label className="vzi-search sm:w-[280px]">
                <Search aria-hidden />
                <input type="search" aria-label="Buscar chave" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome ou chave pública" />
              </label>
            )}
          </div>
          {shown.length === 0 ? (
            <section className="vzi-panel">
              <Empty title="Nenhuma chave encontrada" text="Tente outro nome."><button type="button" className="vzi-btn" onClick={() => setQ("")}>Limpar busca</button></Empty>
            </section>
          ) : (
            <KeyList
              keys={shown} busyId={busyId} swapId={swapId}
              onCopy={copyPublic}
              onRename={(k) => setNameTarget({ target: { mode: "rename", name: k.name }, id: k.id })}
              onSwap={swapKey}
              onToggle={(k) => void toggle(k)}
              onRevoke={(k) => setConfirm({ kind: "revoke", key: k })}
              onDelete={(k) => setConfirm({ kind: "delete", key: k })}
              onDismissSwap={() => setSwapId(null)}
            />
          )}
        </div>
      )}

      {!loadError && (
        <div className="vzi-cols2">
          <section className="vzi-panel">
            <div className="vzi-panel-head"><h3>Regras das chaves</h3></div>
            <dl className="vzi-dl">
              <div><dt>Validade</dt><dd>90 dias a partir da criação. Perto de vencer, a linha oferece a troca.</dd></div>
              <div><dt>Limite</dt><dd>Até {MAX_API_KEYS} por conta, contando revogadas e vencidas.</dd></div>
              <div><dt>Pausar</dt><dd>Bloqueia a chave sem apagar. Dá para reativar.</dd></div>
              <div><dt>Revogar</dt><dd>Definitivo. A chave não volta a funcionar.</dd></div>
            </dl>
          </section>
          <section aria-label="Prévia de autenticação" className="min-w-0">
            <Code
              lang="bash"
              head={<span className="flex items-center gap-2">prévia · autenticação <Badge tone="idle" plain>Em breve</Badge></span>}
              code={`curl https://SEU-ENDERECO/v1/ping \\\n  -H "Authorization: Bearer sk_live_suachave"\n\n# ou, se preferir:\n#   -H "X-API-Key: sk_live_suachave"`}
            />
            <p className="mt-2 px-1 text-[12px] text-muted-foreground">A chave secreta vai só no seu servidor, nunca no navegador ou em app de celular.</p>
          </section>
        </div>
      )}

      <KeyNameDialog target={nameTarget?.target ?? null} taken={keys.map((k) => k.name)} onOpenChange={(o) => { if (!o) setNameTarget(null); }} onSave={saveName} />
      <SecretDialog value={revealed} onClose={() => setRevealed(null)} />

      <ConfirmDialog
        open={!!confirm} onOpenChange={(o) => { if (!o) setConfirm(null); }} busy={confirmBusy}
        title={confirm?.kind === "revoke" ? `Revogar "${confirm.key.name}"?` : `Excluir "${confirm?.key.name}"?`}
        confirmLabel={confirm?.kind === "revoke" ? "Revogar chave" : "Excluir chave"}
        description={confirm?.kind === "revoke"
          ? "A chave para de funcionar na hora e não pode ser reativada. Quem usa essa chave vai receber erro de autenticação. A chave continua na lista como revogada."
          : confirm && keyState(confirm.key) === "active"
            ? "A chave deixa de funcionar e some da lista. Quem usa essa chave vai receber erro de autenticação. Isso não pode ser desfeito."
            : "A chave some da lista. Isso não pode ser desfeito."}
        onConfirm={runConfirm}
      />
    </div>
  );
}
