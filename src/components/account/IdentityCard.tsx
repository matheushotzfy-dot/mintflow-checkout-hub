import { useRef, useState } from "react";
import { Camera, Copy, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { StatusPill } from "@/components/seller-ui/tx";
import { initials } from "@/components/seller-ui/txMeta";
import { copyText } from "@/components/seller-ui/copy";
import { friendlyError } from "@/lib/friendlyError";
import {
  AVATAR_TYPES, MAX_AVATAR_RAW, avatarPath, documentLabel, formatDay, kycInfo, memberFor, sellerTypeLabel, validateAvatarFile, versionedUrl,
} from "./accountMeta";
import { squareAvatarBlob } from "./avatarImage";
import { useSalesCounts } from "./useAccountData";
import { Block, Chip, Fact } from "./parts";

const AVATAR_BUCKET = "product-images";
const AVATAR_FILES = ["jpg", "png", "webp"];

/** Envio e remoção da foto (mesmo caminho e regras de antes). */
function useAvatar() {
  const { user } = useAuth();
  const { profile, updateProfile } = useProfile();
  const input = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const name = profile?.full_name?.trim() || "Sem nome";
  const status = kycInfo(profile?.account_status);
  const hasPhoto = !!profile?.avatar_url;

  const pick = () => { setProblem(null); input.current?.click(); };

  const change = async (file: File) => {
    if (!user?.id || busyRef.current) return;
    const bad = validateAvatarFile(file);
    if (bad) { setProblem(bad); return; }
    busyRef.current = true; setBusy("save"); setProblem(null);
    try {
      let body: Blob = file;
      let mime: string = file.type;
      const square = await squareAvatarBlob(file);
      if (square) { body = square; mime = "image/jpeg"; }
      else if (file.size > MAX_AVATAR_RAW) throw new Error("Não conseguimos reduzir essa foto. Escolha uma menor que 4 MB.");
      const path = avatarPath(user.id, mime);
      const up = await supabase.storage.from(AVATAR_BUCKET).upload(path, body, { upsert: true, contentType: mime });
      if (up.error) throw up.error;
      const url = versionedUrl(supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl, Date.now());
      const { error } = await supabase.from("profiles").update({ avatar_url: url }).eq("user_id", user.id);
      if (error) throw error;
      updateProfile({ avatar_url: url });
      toast.success("Foto atualizada");
      // Uma foto só por conta: apaga as de outro formato que sobraram (falha aqui não importa).
      const ext = path.split(".").pop();
      void supabase.storage.from(AVATAR_BUCKET).remove(AVATAR_FILES.filter((e) => e !== ext).map((e) => `${user.id}/avatar.${e}`));
    } catch (e) {
      setProblem(friendlyError(e, "Não foi possível enviar a foto. Tente de novo."));
    } finally {
      busyRef.current = false; setBusy(null);
    }
  };

  const remove = async () => {
    if (!user?.id || busyRef.current) return;
    busyRef.current = true; setBusy("remove"); setProblem(null);
    try {
      const { error } = await supabase.from("profiles").update({ avatar_url: null }).eq("user_id", user.id);
      if (error) throw error;
      updateProfile({ avatar_url: null });
      toast.success("Foto removida");
      void supabase.storage.from(AVATAR_BUCKET).remove(AVATAR_FILES.map((e) => `${user.id}/avatar.${e}`));
    } catch (e) {
      setProblem(friendlyError(e, "Não foi possível remover a foto agora."));
    } finally {
      busyRef.current = false; setBusy(null);
    }
  };

  return { user, profile, input, busy, problem, name, status, hasPhoto, pick, change, remove };
}

function Avatar({ src, name, busy, size }: { src: string | null | undefined; name: string; busy: boolean; size: "sm" | "lg" }) {
  return (
    <span className="vzm-avatar" data-size={size} aria-hidden={!src}>
      {src ? <img src={src} alt="Sua foto de perfil" /> : <span aria-hidden>{initials(name)}</span>}
      {busy && <span className="vzm-avatar-veil" role="status"><Loader2 className="h-5 w-5 animate-spin" aria-label="Enviando a foto" /></span>}
    </span>
  );
}

/** Topo de Minha conta: quem é a conta, em uma linha (foto, nome, e-mail, situação e o ID para copiar). */
export function AccountHeader() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const name = profile?.full_name?.trim() || "Sem nome";
  const status = kycInfo(profile?.account_status);
  return (
    <div className="vzm-who" aria-label="Sua conta">
      <Avatar src={profile?.avatar_url} name={name} busy={false} size="sm" />
      <div className="min-w-0">
        <p className="vzm-who-name">{name}</p>
        <p className="vzm-who-mail">{profile?.email || user?.email || "—"}</p>
      </div>
      <div className="vzm-who-tags">
        {profile && <StatusPill tone={status.tone} label={status.label} />}
        {user?.id && (
          <button type="button" className="vzm-id" onClick={() => void copyText(user.id, "ID da conta copiado")} title="Copiar o ID da conta" aria-label="Copiar o ID da conta">
            <span>ID</span>{user.id.slice(0, 8)}<Copy aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}

/** Bloco da foto de perfil. */
export function PhotoBlock() {
  const a = useAvatar();
  return (
    <Block id="account-photo" title="Foto de perfil" subtitle="Aparece no topo do painel. JPG, PNG ou WebP; recortamos em quadrado.">
      <div className="vzm-photo">
        <Avatar src={a.profile?.avatar_url} name={a.name} busy={a.busy === "save"} size="lg" />
        <div className="vzm-photo-side">
          <input ref={a.input} type="file" accept={AVATAR_TYPES.join(",")} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void a.change(f); }} />
          <div className="vzm-actions">
            <button type="button" onClick={a.pick} disabled={a.busy !== null} className="vp-ghost">
              <Camera className="h-4 w-4" aria-hidden />{a.hasPhoto ? "Trocar foto" : "Adicionar foto"}
            </button>
            {a.hasPhoto && (
              <button type="button" onClick={() => void a.remove()} disabled={a.busy !== null} className="vzm-text-btn">
                {a.busy === "remove" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="h-4 w-4" aria-hidden />}Remover
              </button>
            )}
          </div>
          {a.problem && <p role="alert" className="vzm-error-text">{a.problem}</p>}
        </div>
      </div>
    </Block>
  );
}

/** Bloco com os fatos da conta (tipo, documento, tempo de casa, vendas). */
export function FactsBlock() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const sales = useSalesCounts(user?.id);
  return (
    <Block id="account-facts" title="Sobre a conta" subtitle="Dados do cadastro. O documento não muda depois de cadastrado.">
      <dl className="vzm-facts">
        <Fact label="Tipo de conta">
          {sellerTypeLabel(profile?.seller_type, profile?.document_type)}
          {profile?.nickname && <Chip className="ml-2">@{profile.nickname}</Chip>}
        </Fact>
        <Fact label="Documento"><span className="block truncate font-mono text-[13.5px]">{documentLabel(profile)}</span></Fact>
        <Fact label="Na plataforma há" sub={`Desde ${formatDay(profile?.created_at)}`}>{memberFor(profile?.created_at)}</Fact>
        <Fact label="Vendas aprovadas" sub={sales.isError ? "Não foi possível carregar" : sales.data ? `${sales.data.last30.toLocaleString("pt-BR")} nos últimos 30 dias` : undefined}>
          {sales.isLoading ? <span className="vp-skel block h-5 w-12" /> : sales.isError ? "—" : <span className="vp-num">{(sales.data?.total ?? 0).toLocaleString("pt-BR")}</span>}
        </Fact>
      </dl>
    </Block>
  );
}
