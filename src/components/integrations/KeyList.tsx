import { Copy, MoreHorizontal, Pause, Pencil, Play, Repeat2, ShieldOff, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SellerMenuItem, sellerMenuContent } from "@/components/seller-ui/menu";
import { cn } from "@/lib/utils";
import { KeyRing } from "./KeyRing";
import { Badge, toneOf } from "./vzi";
import { KEY_STATE, ago, dateShort, daysUntil, keyAttention, keyState, shortKey, type ApiKeyRow, type KeyState } from "./intMeta";

export interface KeyListProps {
  keys: ApiKeyRow[];
  busyId: string | null;
  /** Chave que acabou de ser substituída: a linha pergunta se já pode revogar. */
  swapId: string | null;
  onCopy: (k: ApiKeyRow) => void;
  onRename: (k: ApiKeyRow) => void;
  onSwap: (k: ApiKeyRow) => void;
  onToggle: (k: ApiKeyRow) => void;
  onRevoke: (k: ApiKeyRow) => void;
  onDelete: (k: ApiKeyRow) => void;
  onDismissSwap: () => void;
}

/** "há 8 h" durante a primeira semana; depois a data curta. */
function lastUsedText(iso: string | null): string {
  if (!iso) return "Nunca usada";
  return Date.now() - new Date(iso).getTime() < 8 * 86_400_000 ? ago(iso) : dateShort(iso);
}

function validity(k: ApiKeyRow, st: KeyState): { text: string; warn: boolean } {
  if (st === "revoked") return { text: k.revoked_at ? `Revogada em ${dateShort(k.revoked_at)}` : "Revogada em data não registrada", warn: false };
  if (!k.expires_at) return { text: "Sem data de validade", warn: false };
  const d = daysUntil(k.expires_at);
  if (d <= 0) return { text: `Expirou em ${dateShort(k.expires_at)}`, warn: true };
  return { text: `Até ${dateShort(k.expires_at)}`, warn: false };
}

/** As chaves numa tabela: nome, chave pública (copiável), começo da secreta, validade e ações. */
export function KeyList(p: KeyListProps) {
  return (
    <section className="vzi-panel" aria-label="Chaves de API">
      <div className="vzi-thead vzi-keys-cols" aria-hidden>
        <span>Nome</span><span>Chave pública</span><span>Secreta</span><span>Validade</span><span />
      </div>
      <ul>{p.keys.map((k) => <KeyRow key={k.id} k={k} {...p} />)}</ul>
    </section>
  );
}

function KeyRow({ k, ...p }: { k: ApiKeyRow } & KeyListProps) {
  const st = keyState(k);
  const meta = KEY_STATE[st];
  const val = validity(k, st);
  const attention = keyAttention(k);
  const swapping = p.swapId === k.id && st !== "revoked";

  return (
    <li className={cn("vzi-row", p.busyId === k.id && "opacity-60")}>
      <div className={cn("vzi-keys-grid", st === "revoked" && "vzi-quiet")}>
        <div className="min-w-0">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h3 className="min-w-0 truncate text-[14px] font-semibold text-foreground">{k.name}</h3>
            <Badge tone={st === "active" ? "ok" : toneOf(meta.tone)}>{meta.label}</Badge>
          </div>
          <p className="mt-1 text-[12.5px] text-muted-foreground">Criada em {dateShort(k.created_at)} · {lastUsedText(k.last_used_at)}</p>
        </div>

        <div className="col-start-2 row-start-1 justify-self-end lg:col-start-5"><RowMenu k={k} st={st} {...p} /></div>

        <div className="col-span-2 min-w-0 lg:col-span-1">
          <span className="vzi-cell-k">Chave pública</span>
          <button type="button" onClick={() => p.onCopy(k)} className="vzi-chip" aria-label={`Copiar a chave pública de ${k.name}`} title={k.public_key}>
            <span className="truncate">{shortKey(k.public_key)}</span><Copy aria-hidden />
          </button>
        </div>

        <div className="min-w-0">
          <span className="vzi-cell-k">Secreta</span>
          <span className="vzi-mono text-[12px] text-muted-foreground" title="Só o começo da chave secreta. Ela inteira aparece uma vez, na criação.">{k.secret_key_prefix}<span className="opacity-60">••••••</span></span>
        </div>

        <div className="min-w-0">
          <span className="vzi-cell-k">Validade</span>
          <KeyRing k={k} state={st} />
          <p className={cn("mt-1 text-[11.5px]", val.warn ? "text-destructive" : "text-muted-foreground")}>{val.text}</p>
        </div>
      </div>

      {swapping ? (
        <div className="vzi-strip" data-tone="violet">
          <p className="min-w-0 flex-1 basis-64">A chave nova já existe. Troque no seu sistema e depois revogue esta, para fechar a troca.</p>
          <div className="flex gap-2">
            <button type="button" className="vzi-btn" data-size="sm" onClick={p.onDismissSwap}>Depois</button>
            <button type="button" className="vzi-btn" data-size="sm" data-v="danger-solid" onClick={() => p.onRevoke(k)}>Revogar esta</button>
          </div>
        </div>
      ) : attention && (
        <div className="vzi-strip" data-tone={attention === "expired" ? "bad" : "warn"}>
          <p className="min-w-0 flex-1 basis-64">
            {attention === "expired" ? "Esta chave não autentica mais. Crie uma nova e troque no seu sistema." : "Esta chave vence logo. Crie a nova antes, para o seu sistema não ficar sem chave."}
          </p>
          <button type="button" className="vzi-btn" data-size="sm" onClick={() => p.onSwap(k)}><Repeat2 />Trocar chave</button>
        </div>
      )}
    </li>
  );
}

function RowMenu({ k, st, busyId, onCopy, onRename, onSwap, onToggle, onRevoke, onDelete }: { k: ApiKeyRow; st: KeyState } & KeyListProps) {
  const canToggle = st === "active" || st === "paused";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="vzi-btn" data-v="quiet" data-icon aria-label={`Ações da chave ${k.name}`} disabled={busyId === k.id}><MoreHorizontal /></button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" collisionPadding={16} className={cn(sellerMenuContent, "w-72")}>
        <SellerMenuItem icon={Copy} label="Copiar chave pública" onSelect={() => onCopy(k)} />
        <SellerMenuItem icon={Pencil} label="Renomear" onSelect={() => onRename(k)} />
        {st !== "revoked" && <SellerMenuItem icon={Repeat2} label="Trocar por uma nova" onSelect={() => onSwap(k)} />}
        {canToggle && <SellerMenuItem icon={st === "paused" ? Play : Pause} label={st === "paused" ? "Reativar chave" : "Pausar chave"} onSelect={() => onToggle(k)} />}
        <DropdownMenuSeparator className="my-1.5" />
        {st !== "revoked" && <SellerMenuItem icon={ShieldOff} destructive label="Revogar para sempre" onSelect={() => onRevoke(k)} />}
        <SellerMenuItem icon={Trash2} destructive label="Excluir da lista" onSelect={() => onDelete(k)} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
