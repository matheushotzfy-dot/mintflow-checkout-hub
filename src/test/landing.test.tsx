import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import {
  AVAILABILITY, CHECKOUT_FACTS, DELIVERY_FACTS, EVENT_COUNT, FAQ, FLOW_LOG, KEY_FACTS, NAV_LINKS, PANEL_FACTS, PIX_FLOW,
  SECURITY_POINTS, SPEC_STRIP, hasCompany,
} from "@/components/landing-vp/landingData";
import { LANDING_VERIFY } from "@/components/landing-vp/Sections";
import { highlightLine } from "@/components/landing-vp/Code";
import { VERIFY_SNIPPET } from "@/components/integrations/SignatureGuide";
import { ALL_EVENTS, MAX_ENDPOINTS } from "@/components/integrations/webhookMeta";
import { CHARGE_REQUEST, PAYMENT_EVENT_EXAMPLE } from "@/components/integrations/docs/docsData";
import { SiteNav } from "@/components/landing-vp/SiteNav";
import LandingPage from "@/pages/LandingPage";

const ALL_TEXT = JSON.stringify([FAQ, PIX_FLOW, FLOW_LOG, SPEC_STRIP, DELIVERY_FACTS, CHECKOUT_FACTS, PANEL_FACTS, SECURITY_POINTS, KEY_FACTS]).toLowerCase();

describe("dados da landing", () => {
  it("todas as perguntas têm resposta e nenhum texto promete o que o produto não prova", () => {
    expect(FAQ.length).toBeGreaterThanOrEqual(8);
    for (const f of FAQ) {
      expect(f.q.trim().endsWith("?")).toBe(true);
      expect(f.a.trim().length).toBeGreaterThan(30);
    }
    for (const banned of ["75%", "24/7", "24h", "instantâneo", "instantânea", "exclusiv", "antifraude", "imediat", "mesmo instante", "uptime", "99,9%"]) {
      expect(ALL_TEXT).not.toContain(banned.toLowerCase());
    }
  });

  it("a API de cobranças aparece como em breve, nunca como disponível", () => {
    const api = AVAILABILITY.find((a) => a.k.includes("API de cobranças"));
    expect(api?.state).toBe("soon");
    expect(api?.v).toBe("Em breve");
    expect(AVAILABILITY.find((a) => a.k === "Webhooks assinados")?.state).toBe("live");
    expect(FAQ[0].a).toMatch(/^Ainda não/);
  });

  it("os números escritos são os do produto", () => {
    expect(EVENT_COUNT).toBe(ALL_EVENTS.length);
    const spec = (k: string) => SPEC_STRIP.find((s) => s.k === k);
    expect(spec("Eventos")?.v).toBe(`${ALL_EVENTS.length} eventos`);
    expect(spec("Endpoints")?.v).toContain(String(MAX_ENDPOINTS));
    expect(spec("Reentrega")?.d).toBe("10 s, 30 s, 2 min e 10 min");
    expect(DELIVERY_FACTS.find(([k]) => k === "Tentativas")?.[1]).toBe("Até 5 por entrega, esperando 10 s, 30 s, 2 min e 10 min.");
    expect(DELIVERY_FACTS.find(([k]) => k === "Assinatura")?.[1]).toContain("5 minutos");
  });

  it("o registro de exemplo usa os mesmos dados do payload da documentação", () => {
    const payload = JSON.parse(PAYMENT_EVENT_EXAMPLE);
    expect(payload.data.amount_cents).toBe(19700);
    expect(FLOW_LOG[0].note).toContain("R$ 197,00");
    expect(FLOW_LOG[1].note).toContain("R$ 186,20");
    expect(payload.data.net_amount_cents).toBe(18620);
    for (const step of PIX_FLOW.filter((s) => s.tag.includes("."))) expect(ALL_EVENTS).toContain(step.tag);
  });

  it("não repete âncoras no menu", () => {
    const hrefs = NAV_LINKS.map((l) => l.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});

describe("realce de código", () => {
  it("pinta chave de JSON, string e número sem perder texto", () => {
    const { container } = render(<pre>{highlightLine('  "amount_cents": 4990, "pix": "x"', "json")}</pre>);
    expect(container.textContent).toBe('  "amount_cents": 4990, "pix": "x"');
    expect(container.querySelector(".vzl-t-k")?.textContent).toBe('"amount_cents"');
    expect(container.querySelector(".vzl-t-n")?.textContent).toBe("4990");
    expect(container.querySelector(".vzl-t-s")?.textContent).toBe('"x"');
  });

  it("pinta variável de PHP e flag de curl", () => {
    const php = render(<pre>{highlightLine("$t = $parts['t'] ?? '';", "php")}</pre>);
    expect(php.container.querySelector(".vzl-t-v")?.textContent).toBe("$t");
    const sh = render(<pre>{highlightLine('  -H "Content-Type: application/json" \\', "bash")}</pre>);
    expect(sh.container.querySelector(".vzl-t-f")?.textContent).toBe("-H");
  });
});

function renderPage() {
  return render(<HelmetProvider><MemoryRouter><LandingPage /></MemoryRouter></HelmetProvider>);
}

describe("página", () => {
  it("cada link do menu aponta para uma seção que existe", () => {
    const { container } = renderPage();
    for (const l of NAV_LINKS) expect(container.querySelector(l.href), `seção ${l.href}`).not.toBeNull();
  });

  it("é sempre escura e libera o scroll enquanto está montada", () => {
    const root = document.documentElement;
    root.classList.remove("vp-noir");
    const { unmount } = renderPage();
    expect(root.classList.contains("vp-noir")).toBe(true);
    expect(root.classList.contains("vx-scroll")).toBe(true);
    unmount();
    expect(root.classList.contains("vp-noir")).toBe(false);
    expect(root.classList.contains("vx-scroll")).toBe(false);
  });

  it("tem um único h1, títulos sem ponto final e nada de número inventado", () => {
    const { container } = renderPage();
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    const titles = [...container.querySelectorAll("h1, h2")].map((h) => (h.textContent ?? "").trim());
    expect(titles).toEqual([
      "Pix por API, do QR Code ao saque",
      "Uma chamada, um Pix",
      "Do QR Code ao saque",
      "Eventos assinados no seu servidor",
      "Checkout e painel na mesma conta",
      "Controles que você confere no painel",
      "Perguntas frequentes",
      "Abra a conta e ligue o primeiro webhook",
    ]);
    for (const t of titles) expect(/[.!]$/.test(t), t).toBe(false);
    expect(container.textContent).not.toMatch(/75%|99,9%|clientes satisfeitos|depoimento/i);
  });

  it("o topo traz o emblema animado, sem imagem para baixar e sem promessa de prazo", () => {
    const { container } = renderPage();
    const hero = container.querySelector(".vzl-hero") as HTMLElement;
    const emblem = within(hero).getByRole("img", { name: /Emblema da VetzPay/ });
    expect(emblem.querySelectorAll(".vze-piece")).toHaveLength(4);
    expect(hero.querySelectorAll("img")).toHaveLength(0);
    expect(hero.textContent).not.toMatch(/segundo|na hora|instant/i);
  });

  it("a seção da API mostra a prévia da cobrança Pix marcada como em breve", () => {
    const { container } = renderPage();
    const hero = container.querySelector(".vzl-hero") as HTMLElement;
    const api = container.querySelector("#api") as HTMLElement;
    expect(api.textContent).toContain("Em breve");
    expect(api.textContent).toContain("A API ainda não está aberta");
    const preview = within(api).getByRole("group", { name: /Prévia da API de cobranças Pix \(em breve\)/ });
    expect(preview.textContent).toContain("/v1/pix/charges");
    expect(preview.textContent).toContain("Prévia, em breve");
    expect(preview.querySelector("svg")).not.toBeNull(); // QR Code
    const tabs = within(preview).getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["Requisição", "Resposta"]);
    expect(preview.querySelector('[role="tabpanel"]:not([hidden])')?.textContent).toBe(CHARGE_REQUEST + "\n");
    fireEvent.click(tabs[1]);
    expect(preview.querySelector('[role="tabpanel"]:not([hidden])')?.textContent).toContain('"copy_paste"');
    const avail = within(hero).getByLabelText("O que já está disponível");
    expect(avail.textContent).toContain("API de cobranças PixEm breve");
    expect(within(hero).getByRole("link", { name: "Ler a documentação" }).getAttribute("href")).toBe("/documentacao");
  });

  it("o fluxo segue a ordem do dinheiro, com o evento de cada passo", () => {
    const { container } = renderPage();
    const steps = [...container.querySelectorAll("#fluxo .vzl-flow li")];
    expect(steps.map((li) => li.querySelector("h3")?.textContent)).toEqual(["Cobrança", "Pago", "Webhook assinado", "Saldo", "Saque"]);
    expect(container.querySelector("#fluxo")!.textContent).toContain("Exemplo");
  });

  it("webhooks mostram payload, conferência em três linguagens e todos os eventos do produto", () => {
    const { container } = renderPage();
    const hooks = container.querySelector("#webhooks") as HTMLElement;
    const tabs = within(hooks).getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["Payload", "Node.js", "Python", "PHP"]);
    const shown = () => [...hooks.querySelectorAll('[role="tabpanel"]')].filter((p) => !(p as HTMLElement).hidden);
    expect(shown()[0].textContent).toContain('"payment.approved"');
    fireEvent.click(tabs[1]);
    expect(shown()).toHaveLength(1);
    expect(shown()[0].textContent).toContain("timingSafeEqual");
    fireEvent.keyDown(tabs[1], { key: "ArrowRight" });
    expect(tabs[2].getAttribute("aria-selected")).toBe("true");
    expect(shown()[0].textContent).toContain("compare_digest");
    expect(LANDING_VERIFY).toBe(VERIFY_SNIPPET);
    for (const key of ALL_EVENTS) expect(hooks.textContent).toContain(key);
    for (const h of ["X-VetzPay-Signature", "X-VetzPay-Event", "X-VetzPay-Delivery", "X-VetzPay-Timestamp"]) expect(hooks.textContent).toContain(h);
    expect(hooks.textContent).not.toMatch(/mesmo instante|na hora/);
  });

  it("cada controle de segurança diz onde se confere, e as chaves avisam que ainda não autenticam", () => {
    renderPage();
    const list = screen.getByRole("list", { name: "Controles de segurança" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(SECURITY_POINTS.length);
    for (const p of SECURITY_POINTS) expect(list.textContent).toContain(p.where);
    expect(document.querySelector(".vzl-keys")!.textContent).toContain("passam a autenticar quando a API de cobranças abrir");
  });

  it("toda peça com valores avisa que é exemplo", () => {
    const { container } = renderPage();
    for (const layer of container.querySelectorAll(".vzl-layer")) expect(layer.textContent).toContain("Exemplo");
  });

  it("lista as perguntas em detalhes nativos", () => {
    const { container } = renderPage();
    expect(container.querySelectorAll(".vzl-faq details")).toHaveLength(FAQ.length);
  });

  it("o rodapé aponta para as páginas legais, a documentação e o status", () => {
    const { container } = renderPage();
    const foot = container.querySelector("footer")!;
    const hrefs = [...foot.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(expect.arrayContaining(["/termos-de-uso", "/politica-de-privacidade", "/documentacao", "/status", "#duvidas"]));
    expect(within(foot).getByRole("button", { name: "Preferências de cookies" })).toBeTruthy();
  });
});

describe("menu no celular", () => {
  const nav = (onLogin = () => {}, onSignup = () => {}) => render(<MemoryRouter><SiteNav onLogin={onLogin} onSignup={onSignup} /></MemoryRouter>);

  it("abre, fecha com Escape e informa o estado para leitores de tela", () => {
    nav();
    const btn = screen.getByRole("button", { name: "Abrir menu" });
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(btn);
    expect(screen.getByRole("button", { name: "Fechar menu" }).getAttribute("aria-expanded")).toBe("true");
    expect(document.getElementById("vzl-menu")).not.toBeNull();
    expect(document.documentElement.classList.contains("vzl-menu-open")).toBe(true);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(document.getElementById("vzl-menu")).toBeNull();
    expect(document.documentElement.classList.contains("vzl-menu-open")).toBe(false);
  });

  it("os botões chamam entrar e abrir conta", () => {
    const onLogin = vi.fn();
    const onSignup = vi.fn();
    nav(onLogin, onSignup);
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    fireEvent.click(screen.getByRole("button", { name: "Abrir conta" }));
    expect(onLogin).toHaveBeenCalledTimes(1);
    expect(onSignup).toHaveBeenCalledTimes(1);
  });
});

describe("empresa", () => {
  it("sem razão social e CNPJ preenchidos, nada de empresa aparece", () => {
    expect(hasCompany()).toBe(false);
    const { container } = renderPage();
    expect(container.querySelector("footer")!.textContent).not.toContain("CNPJ");
  });

  it("só considera a empresa preenchida com razão social e CNPJ", () => {
    expect(hasCompany({ legalName: "Empresa Exemplo Ltda", cnpj: "", city: null, email: null, whatsapp: null })).toBe(false);
    expect(hasCompany({ legalName: "Empresa Exemplo Ltda", cnpj: "00.000.000/0001-00", city: null, email: null, whatsapp: null })).toBe(true);
  });
});
