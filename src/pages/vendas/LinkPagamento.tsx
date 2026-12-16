import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Archive, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Seo } from "@/components/Seo";
import { SectionTabs } from "@/components/seller-ui/SectionTabs";
import { useConfirm } from "@/components/seller-ui/confirm";
import { VzvFigures, VzvHead, VzvPager, VzvPanel, VzvSearch, VzvTabs } from "@/components/vendas-ui";
import { PaymentLinkDialog } from "@/features/payment-links/PaymentLinkDialog";
import { PaymentLinkList } from "@/features/payment-links/PaymentLinkList";
import type { PaymentLink, PaymentLinkDraft, PaymentLinkPage, PaymentLinkPermissions, PaymentLinkStatus } from "@/features/payment-links/types";

const PAGE_SIZE = 20;
const DEFAULT_PERMISSIONS: PaymentLinkPermissions = { accept_pix: false, accept_card: false, accept_boleto: false };

export default function LinkPagamento() {
  const { user } = useAuth();
  const [pageData, setPageData] = useState<PaymentLinkPage>({ items: [], filtered_total: 0, total: 0, revenue: 0, clicks: 0, uses: 0, active: 0 });
  const [permissions, setPermissions] = useState<PaymentLinkPermissions>(DEFAULT_PERMISSIONS);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentLink | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState<PaymentLinkStatus>("all");
  const [page, setPage] = useState(1);
  const requestRef = useRef(0);
  const { ask, dialog: confirmDialog } = useConfirm();

  const load = useCallback(async () => {
    if (!user) return;
    const requestId = ++requestRef.current;
    setLoading(true);
    const { data, error } = await supabase.rpc("get_my_payment_links_page", { _search: debouncedSearch || null, _status: status, _page: page, _page_size: PAGE_SIZE });
    if (requestId !== requestRef.current) return;
    if (error) toast.error("Não foi possível carregar seus links");
    else setPageData(data as unknown as PaymentLinkPage);
    setLoading(false);
  }, [debouncedSearch, page, status, user]);

  useEffect(() => { const timer = window.setTimeout(() => { setDebouncedSearch(search.trim()); setPage(1); }, 300); return () => window.clearTimeout(timer); }, [search]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!user) return;
    void supabase.from("profiles").select("pix_enabled, credit_card_enabled, boleto_enabled").eq("user_id", user.id).maybeSingle().then(({ data, error }) => {
      if (error || !data) { toast.error("Não foi possível validar os métodos liberados"); return; }
      setPermissions({ accept_pix: data.pix_enabled, accept_card: data.credit_card_enabled, accept_boleto: data.boleto_enabled });
    });
  }, [user]);

  const uploadCover = async (file: File) => {
    if (!user) throw new Error("Sessão expirada");
    const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${user.id}/${crypto.randomUUID()}.${extension}`;
    const { error } = await supabase.storage.from("payment-link-covers").upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw new Error("Falha ao enviar a capa");
    return { path, publicUrl: supabase.storage.from("payment-link-covers").getPublicUrl(path).data.publicUrl };
  };

  const save = async (draft: PaymentLinkDraft, coverFile: File | null) => {
    if (!user) return;
    setBusy(true);
    let uploadedPath: string | null = null;
    try {
      const uploaded = coverFile ? await uploadCover(coverFile) : null;
      uploadedPath = uploaded?.path ?? null;
      const payload = { title: draft.title.trim(), description: draft.description.trim() || null, amount: Number(draft.amount), slug: draft.slug, cover_url: uploaded?.publicUrl ?? editing?.cover_url ?? null, accept_pix: permissions.accept_pix && draft.accept_pix, accept_card: permissions.accept_card && draft.accept_card, accept_boleto: permissions.accept_boleto && draft.accept_boleto, max_uses: draft.max_uses ? Number(draft.max_uses) : null, expires_at: draft.expires_at ? new Date(draft.expires_at).toISOString() : null, pix_expiration_minutes: Number(draft.pix_expiration_minutes), instructions: draft.instructions.trim() || null, redirect_url: draft.redirect_url.trim() || null };
      const result = editing ? await supabase.from("payment_links").update(payload).eq("id", editing.id).eq("user_id", user.id).select("id").maybeSingle() : await supabase.from("payment_links").insert({ ...payload, user_id: user.id } as never).select("id").maybeSingle();
      if (result.error) throw result.error;
      toast.success(editing ? "Link atualizado" : "Link criado");
      setDialogOpen(false); setEditing(null); await load();
    } catch (error) {
      if (uploadedPath) await supabase.storage.from("payment-link-covers").remove([uploadedPath]);
      throw new Error(error instanceof Error ? error.message : "Não foi possível salvar o link");
    } finally { setBusy(false); }
  };

  const mutateLink = async (link: PaymentLink, patch: Partial<PaymentLink>, success: string) => {
    if (!user) return;
    const { data, error } = await supabase.from("payment_links").update(patch).eq("id", link.id).eq("user_id", user.id).select("id").maybeSingle();
    if (error || !data) { toast.error(error?.message || "A alteração não foi aplicada"); return; }
    toast.success(success); await load();
  };

  const remove = async (link: PaymentLink) => {
    if (!user) return;
    const archive = link.current_uses > 0;
    const ok = await ask(archive
      ? { title: "Arquivar este link?", description: `"${link.title}" já recebeu pagamentos. Ele sai da lista e deixa de aceitar novos, mas o histórico continua guardado.`, confirmLabel: "Arquivar link", tone: "warning", icon: <Archive className="h-5 w-5" /> }
      : { title: "Remover este link?", description: `"${link.title}" deixa de existir e quem tiver o endereço não consegue mais abrir.`, confirmLabel: "Remover link" });
    if (!ok) return;
    if (archive) { await mutateLink(link, { archived_at: new Date().toISOString(), is_active: false }, "Link arquivado"); return; }
    const { data, error } = await supabase.from("payment_links").delete().eq("id", link.id).eq("user_id", user.id).select("id").maybeSingle();
    if (error || !data) { toast.error(error?.message || "Não foi possível remover o link"); return; }
    toast.success("Link removido"); await load();
  };

  const copy = async (link: PaymentLink) => {
    try { await navigator.clipboard.writeText(`${window.location.origin}/pl/${link.slug}`); setCopiedId(link.id); toast.success("Link copiado"); window.setTimeout(() => setCopiedId((id) => id === link.id ? null : id), 1800); }
    catch { toast.error("Não foi possível copiar o link"); }
  };

  const conversion = pageData.clicks > 0 ? (pageData.uses / pageData.clicks) * 100 : 0;
  const filters = useMemo(() => [{ value: "all", label: "Todos" }, { value: "active", label: "Ativos" }, { value: "paused", label: "Pausados" }, { value: "expired", label: "Expirados" }, { value: "blocked", label: "Bloqueados" }, { value: "archived", label: "Arquivados" }] as { value: PaymentLinkStatus; label: string }[], []);
  const openCreate = () => { setEditing(null); setDialogOpen(true); };
  const clearFilters = () => { setStatus("all"); setSearch(""); setPage(1); };
  const firstLoad = loading && pageData.total === 0;

  const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  return (
    <div className="vzv-page vp-fade">
      <Seo title="Links de Pagamento | VetzPay" description="Crie e gerencie links de pagamento avulsos." path="/vendas/link-pagamento" noindex />
      {confirmDialog}
      <PaymentLinkDialog open={dialogOpen} busy={busy} permissions={permissions} editing={editing} onOpenChange={(open) => { setDialogOpen(open); if (!open) setEditing(null); }} onSubmit={save} />

      <SectionTabs section="sales" />
      <VzvHead
        trail="Vendas / Links"
        title="Links de pagamento"
        sub="Um endereço /pl/ com valor fixo para cobrar por Pix ou cartão sem montar produto. Cada link mostra cliques, pagamentos e receita."
        actions={<button type="button" className="vzv-btn vzv-btn--primary" onClick={openCreate}><Plus />Criar link</button>}
      />

      <VzvFigures
        label="Resumo dos links"
        items={[
          { label: "Receita nos links", lead: true, loading: firstLoad, value: brl(Number(pageData.revenue)), note: "Aprovada em todos os seus links" },
          { label: "Cliques", loading: firstLoad, value: Number(pageData.clicks).toLocaleString("pt-BR"), note: "Visitas às páginas dos links" },
          { label: "Pagamentos", loading: firstLoad, value: Number(pageData.uses).toLocaleString("pt-BR"), meter: conversion, note: pageData.clicks > 0 ? `${conversion.toFixed(1).replace(".", ",")}% dos cliques pagaram` : "Sem cliques ainda" },
          { label: "Links ativos", loading: firstLoad, value: `${pageData.active} de ${pageData.total}`, note: "Prontos para receber" },
        ]}
      />

      <VzvPanel label="Meus links">
        <div className="vzv-panel-bar">
          <VzvTabs label="Filtrar links por situação" value={status} options={filters} onChange={(v) => { setStatus(v); setPage(1); }} />
        </div>
        <div className="vzv-toolbar">
          <VzvSearch label="Buscar links" value={search} onChange={setSearch} placeholder="Título ou endereço do link" />
          {pageData.filtered_total > 0 && <span className="vzv-toolbar-count vzv-lg-only">{pageData.filtered_total.toLocaleString("pt-BR")} {pageData.filtered_total === 1 ? "link" : "links"}</span>}
        </div>
        <PaymentLinkList
          links={pageData.items}
          loading={loading}
          hasAny={pageData.total > 0}
          copiedId={copiedId}
          onCopy={copy}
          onEdit={(link) => { setEditing(link); setDialogOpen(true); }}
          onToggle={(link) => { void mutateLink(link, { is_active: !link.is_active }, link.is_active ? "Link pausado" : "Link ativado"); }}
          onRemove={(link) => { void remove(link); }}
          onCreate={openCreate}
          onClearFilters={clearFilters}
        />
        {pageData.filtered_total > PAGE_SIZE && <VzvPager page={page} pageSize={PAGE_SIZE} total={pageData.filtered_total} onPage={setPage} loading={loading} />}
      </VzvPanel>
    </div>
  );
}
