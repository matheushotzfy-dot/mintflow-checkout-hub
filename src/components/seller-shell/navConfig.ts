import type { LucideIcon } from "lucide-react";
import {
  Home, Receipt, Wallet, Package, Megaphone, Code2, Link2, TicketPercent, Users, Repeat,
  ArrowDownToLine, Landmark, Percent, KeyRound, Webhook, Puzzle, BookOpenText, LayoutTemplate, PlayCircle,
  Trophy, UserRound, LifeBuoy, Scale,
} from "lucide-react";

export interface SellerNavLink {
  title: string; desc: string; url: string; icon: LucideIcon;
  /** Recurso ainda desativado: aparece no menu como "Em breve" e não abre. */
  soon?: boolean;
  /** Tela que a seção abre quando o endereço não diz qual (ex.: `/integracoes` sem `?tab=` é Apps). */
  fallback?: boolean;
}
export interface SellerNavSection {
  id: string;
  label: string;
  /** Nome curto para a barra do topo (padrão: `label`). */
  short?: string;
  /** Seção técnica (API): ganha o destaque em ciano na barra do topo. */
  tech?: boolean;
  url: string;
  icon: LucideIcon;
  /** Prefixos de rota que marcam esta aba como ativa. */
  match: string[];
  links?: SellerNavLink[];
}

/**
 * Telas desligadas a pedido do dono (2026-12-03): não aparecem em nenhum menu, na busca nem nas abas, e o endereço
 * leva para a tela ao lado (as rotas de `App.tsx` repetem este mapa, e o teste `legacy-routes` confere). Para religar uma: tire daqui, devolva o link em
 * `SELLER_NAV` e a rota em `App.tsx`. As páginas e as regras de Assinaturas continuam no código.
 */
export const SELLER_OFF_ROUTES: Record<string, string> = {
  "/vendas/assinaturas": "/vendas",
  "/financeiro/antecipacao": "/financeiro/saques",
  "/financeiro/notas": "/financeiro/saques",
};

/**
 * Fonte única da navegação do seller (barra do topo, barra da seção, celular e busca).
 * A ordem é a do topo: o foco do produto é a API Pix, então "API" vem logo depois do dinheiro.
 */
export const SELLER_NAV: SellerNavSection[] = [
  { id: "home", label: "Início", url: "/dashboard", icon: Home, match: ["/dashboard"] },
  {
    id: "sales", label: "Vendas", url: "/vendas", icon: Receipt, match: ["/vendas$", "/vendas/link-pagamento", "/vendas/disputas"],
    links: [
      { title: "Todas as vendas", desc: "Extrato de pedidos e status", url: "/vendas", icon: Receipt },
      { title: "Link de pagamento", desc: "Cobre por Pix ou cartão", url: "/vendas/link-pagamento", icon: Link2 },
      { title: "Disputas", desc: "Contestações e a sua defesa", url: "/vendas/disputas", icon: Scale },
    ],
  },
  {
    id: "money", label: "Financeiro", url: "/financeiro/saques", icon: Wallet, match: ["/financeiro"],
    links: [
      { title: "Saldo e saques", desc: "Transfira para sua conta", url: "/financeiro/saques", icon: ArrowDownToLine },
      { title: "Taxas", desc: "Seu plano de tarifas", url: "/financeiro/taxas", icon: Percent },
      { title: "Dados bancários", desc: "Chaves Pix e contas", url: "/financeiro/config", icon: Landmark },
    ],
  },
  {
    id: "apps", label: "API e integrações", short: "API", tech: true, url: "/integracoes?tab=keys", icon: Code2, match: ["/integracoes"],
    links: [
      { title: "Credenciais de API", desc: "Chaves de acesso", url: "/integracoes?tab=keys", icon: KeyRound },
      { title: "Webhooks", desc: "Eventos da sua conta", url: "/integracoes?tab=webhooks", icon: Webhook },
      { title: "Documentação", desc: "Guia de integração", url: "/integracoes?tab=api", icon: BookOpenText },
      { title: "Apps", desc: "Conecte ferramentas", url: "/integracoes?tab=apps", icon: Puzzle, fallback: true },
    ],
  },
  {
    id: "products", label: "Produtos", url: "/vendas/produtos", icon: Package, match: ["/vendas/produtos", "/vendas/conteudo", "/vendas/checkout"],
    links: [
      { title: "Meus produtos", desc: "Catálogo e aprovação", url: "/vendas/produtos", icon: Package },
      { title: "Checkouts", desc: "Aparência das páginas de pagamento", url: "/vendas/checkout", icon: LayoutTemplate },
      { title: "Área de membros", desc: "Cursos e conteúdo", url: "/vendas/conteudo", icon: PlayCircle },
    ],
  },
  {
    id: "growth", label: "Marketing", url: "/vendas/cupons", icon: Megaphone, match: ["/vendas/cupons", "/vendas/afiliados", "/vendas/coproducoes", "/marketplace"],
    links: [
      { title: "Cupons", desc: "Descontos e campanhas", url: "/vendas/cupons", icon: TicketPercent },
      { title: "Afiliados", desc: "Quem vende por você", url: "/vendas/afiliados", icon: Users },
      { title: "Coproduções", desc: "Divisão automática", url: "/vendas/coproducoes", icon: Repeat },
    ],
  },
];

/** Atalhos fixos do rodapé do menu lateral. */
export const SELLER_EXTRA: Array<{ url: string; label: string; icon: LucideIcon }> = [
  { url: "/premiacoes", label: "Premiações", icon: Trophy },
  { url: "/perfil", label: "Minha conta", icon: UserRound },
  { url: "/suporte", label: "Suporte", icon: LifeBuoy },
];

export function isSectionActive(pathname: string, section: SellerNavSection): boolean {
  return section.match.some((m) => (m.endsWith("$") ? pathname === m.slice(0, -1) : pathname === m || pathname.startsWith(m + "/") || pathname === m));
}

/** Qual aba de baixo está acesa. "Vendas" é só o extrato de vendas: Produtos, Marketing e o resto moram em "Mais". */
export function mobileTabActive(pathname: string, tabPath: string): boolean {
  if (tabPath === "/dashboard") return pathname === "/dashboard";
  if (tabPath === "/vendas") return pathname === "/vendas";
  if (tabPath === "/vendas/link-pagamento") return pathname.startsWith("/vendas/link-pagamento");
  if (tabPath === "/financeiro/saques") return pathname.startsWith("/financeiro") && !pathname.startsWith("/financeiro/taxas");
  return pathname === tabPath;
}


/** Seção da página aberta (ou nula fora das seções, ex.: Minha conta, Suporte). */
export function activeSection(pathname: string): SellerNavSection | null {
  return SELLER_NAV.find((s) => isSectionActive(pathname, s)) ?? null;
}

/**
 * Qual tela da seção está aberta. Compara caminho e `?tab=`: a mesma página pode trazer outros parâmetros
 * (`?venda=`, `?search=`) sem deixar de ser a tela; sem `?tab=` vale a tela marcada como `fallback`.
 */
export function activeLinkUrl(pathname: string, search: string, section: SellerNavSection | null): string | null {
  if (!section?.links) return null;
  const tab = new URLSearchParams(search).get("tab");
  const same = section.links.filter((l) => !l.soon && l.url.split("?")[0] === pathname);
  const hit = same.find((l) => (new URLSearchParams(l.url.split("?")[1] ?? "").get("tab") ?? null) === tab)
    ?? (tab === null ? same.find((l) => l.fallback) : undefined)
    ?? (same.length === 1 ? same[0] : undefined);
  if (hit) return hit.url;
  // Telas filhas (ex.: /vendas/produtos/123/editar) acendem a tela-mãe.
  const parent = section.links.filter((l) => !l.soon && l.url !== "/vendas" && pathname.startsWith(l.url.split("?")[0] + "/"));
  return parent[0]?.url ?? null;
}
