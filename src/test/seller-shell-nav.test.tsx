import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { SELLER_NAV, activeLinkUrl, activeSection } from "@/components/seller-shell/navConfig";

vi.mock("@/hooks/useSupportUnread", () => ({ useSupportUnread: () => 2 }));
vi.mock("@/hooks/useSignOut", () => ({ useSignOut: () => vi.fn() }));
vi.mock("@/hooks/useTheme", () => ({ useTheme: () => ({ theme: "dark", toggleTheme: vi.fn() }) }));
vi.mock("@/lib/routePrefetch", () => ({ prefetchRoute: () => {} }));

import { SellerTopbar } from "@/components/seller-shell/SellerTopbar";

function Where() { const l = useLocation(); return <p data-testid="where">{l.pathname + l.search}</p>; }
const setup = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <SellerTopbar unread={0} onOpenNotifications={() => {}} onOpenSearch={() => {}} kycApproved balance={10} hidden={false} onToggleHidden={() => {}} />
    <Where />
  </MemoryRouter>,
);

describe("navegação do topo do seller", () => {
  it("marca a seção da página e mostra as telas dela na barra de baixo", () => {
    setup("/financeiro/taxas");
    const sections = screen.getByRole("navigation", { name: "Seções" });
    expect(within(sections).getByRole("link", { name: "Financeiro" })).toHaveAttribute("aria-current", "page");
    expect(within(sections).getByRole("link", { name: "Início" })).not.toHaveAttribute("aria-current");
    const sub = screen.getByRole("navigation", { name: "Telas de Financeiro" });
    expect(within(sub).getByRole("link", { name: "Taxas" })).toHaveAttribute("aria-current", "page");
    expect(within(sub).getByRole("link", { name: "Saldo e saques" })).not.toHaveAttribute("aria-current");
  });

  it("a API vem logo depois do dinheiro e abre nas credenciais", () => {
    setup("/dashboard");
    const names = within(screen.getByRole("navigation", { name: "Seções" })).getAllByRole("link").map((a) => a.textContent);
    expect(names.slice(0, 4)).toEqual(["Início", "Vendas", "Financeiro", "API"]);
    fireEvent.click(screen.getByRole("link", { name: "API" }));
    expect(screen.getByTestId("where").textContent).toBe("/integracoes?tab=keys");
    expect(within(screen.getByRole("navigation", { name: "Telas de API e integrações" })).getByRole("link", { name: "Credenciais de API" })).toHaveAttribute("aria-current", "page");
  });

  it("atalhos fixos: suporte com as respostas novas", () => {
    setup("/dashboard");
    const quick = screen.getByRole("navigation", { name: "Atalhos" });
    expect(within(quick).getByRole("link", { name: /Suporte/ })).toHaveAttribute("href", "/suporte");
    expect(within(quick).getByLabelText("2 respostas novas")).toBeInTheDocument();
  });
});

describe("qual tela da seção está aberta", () => {
  const apps = SELLER_NAV.find((s) => s.id === "apps")!;
  it("compara caminho e ?tab=, e sem tab vale a tela padrão", () => {
    expect(activeLinkUrl("/integracoes", "?tab=webhooks", apps)).toBe("/integracoes?tab=webhooks");
    expect(activeLinkUrl("/integracoes", "", apps)).toBe("/integracoes?tab=apps");
    expect(activeLinkUrl("/integracoes", "?tab=keys&x=1", apps)).toBe("/integracoes?tab=keys");
  });
  it("outros parâmetros não apagam a tela, e telas filhas acendem a mãe", () => {
    const sales = SELLER_NAV.find((s) => s.id === "sales")!;
    expect(activeLinkUrl("/vendas", "?venda=abc", sales)).toBe("/vendas");
    const products = activeSection("/vendas/produtos/123/editar")!;
    expect(products.id).toBe("products");
    expect(activeLinkUrl("/vendas/produtos/123/editar", "", products)).toBe("/vendas/produtos");
    expect(activeSection("/perfil")).toBeNull();
  });
});
