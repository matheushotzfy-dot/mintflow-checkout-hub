/**
 * Textos e dados da landing (foco: API Pix para quem integra).
 * Regra de ouro: só afirmar o que o produto faz hoje. A API pública de cobranças ainda NÃO está no ar
 * (a função `pix-api` foi removida até haver adquirente): ela aparece como prévia, sempre marcada "em breve".
 * Webhooks assinados existem e funcionam. Exemplos de código e de valores vêm de `integrations/docs/docsData.ts`
 * e de `webhookMeta.ts` (nunca copiados à mão), e toda peça com valores leva a etiqueta "Exemplo".
 */
import { EVENT_GROUPS, MAX_ENDPOINTS } from "@/components/integrations/webhookMeta";

export const NAV_LINKS = [
  { href: "#api", label: "API Pix" },
  { href: "#fluxo", label: "Fluxo Pix" },
  { href: "#webhooks", label: "Webhooks" },
  { href: "#produto", label: "Checkout e painel" },
  { href: "#seguranca", label: "Segurança" },
  { href: "#duvidas", label: "Dúvidas" },
] as const;

/** Situação de cada peça da integração. "soon" nunca pode virar "live" sem a função de servidor existir. */
export const AVAILABILITY = [
  { k: "Webhooks assinados", v: "Disponível", state: "live" },
  { k: "Chaves de API", v: "Disponível", state: "live" },
  { k: "API de cobranças Pix", v: "Em breve", state: "soon" },
] as const;

/** Regras da prévia da API (as mesmas de `CHARGE_PARAMS` na documentação). Valem quando a API abrir. */
export const API_FACTS = [
  ["Valor", "Em centavos, de R$ 1,00 a R$ 99.999,99"],
  ["Validade", "30 minutos por padrão, de 5 a 1.440"],
  ["Seu pedido", "external_id próprio; repetir devolve 409"],
  ["Repetição", "Idempotency-Key evita cobrança em dobro"],
  ["Chave", "Authorization: Bearer sk_live_"],
] as const;

export const EVENT_COUNT = EVENT_GROUPS.reduce((n, g) => n + g.events.length, 0);

/** Faixa logo abaixo do topo. Cada valor é uma regra que o produto aplica hoje. */
export const SPEC_STRIP = [
  { k: "Assinatura", v: "HMAC-SHA256", d: "Janela de 5 minutos" },
  { k: "Eventos", v: `${EVENT_COUNT} eventos`, d: "Pagamento, risco e saque" },
  { k: "Reentrega", v: "Até 5 tentativas", d: "10 s, 30 s, 2 min e 10 min" },
  { k: "Endpoints", v: `Até ${MAX_ENDPOINTS} por conta`, d: "Cada um com os seus eventos" },
  { k: "Mensalidade", v: "Não tem", d: "Cobrança por venda e por saque" },
] as const;

/**
 * O caminho de um Pix, na ordem em que acontece. Os valores e horários são os do exemplo de webhook da documentação
 * (`PAYMENT_EVENT_EXAMPLE`: R$ 197,00, líquido R$ 186,20, criado 21:08:05, aprovado 21:10:32).
 */
export const PIX_FLOW = [
  {
    n: "01",
    t: "Cobrança",
    d: "Você gera o Pix pelo checkout, pelo link de pagamento ou, quando abrir, pela API. Sai o QR Code e o copia e cola.",
    tag: "payment.created",
  },
  {
    n: "02",
    t: "Pago",
    d: "O cliente paga no app do banco e a venda passa para aprovada no painel.",
    tag: "payment.approved",
  },
  {
    n: "03",
    t: "Webhook assinado",
    d: "O evento vai para o seu endpoint com X-VetzPay-Signature. Se falhar, a entrega é tentada de novo.",
    tag: "POST /seu-endpoint",
  },
  {
    n: "04",
    t: "Saldo",
    d: "A venda vira lançamento no extrato. O que estiver retido aparece em A liberar, com o dia em que entra.",
    tag: "extrato",
  },
  {
    n: "05",
    t: "Saque",
    d: "Você pede o saque por Pix para a chave cadastrada, confirmando a senha. O resultado também vira evento.",
    tag: "payout.approved",
  },
] as const;

/** Registro de exemplo ao lado do fluxo. Mesmos dados do payload de exemplo da documentação. */
export const FLOW_LOG = [
  { at: "21:08:05", ev: "payment.created", note: "Pix de R$ 197,00 gerado" },
  { at: "21:10:32", ev: "payment.approved", note: "Pago. Líquido R$ 186,20" },
  { at: "21:10:32", ev: "webhook", note: "POST /webhooks/vetzpay, resposta 200" },
] as const;

/** Como a entrega dos webhooks funciona. Mesmas regras de `webhookMeta.ts` e do worker. */
export const DELIVERY_FACTS = [
  ["Assinatura", "HMAC-SHA256 de \"t.corpo\" com o segredo whsec_ do endpoint. Vale por 5 minutos."],
  ["Fila", "Os envios saem por uma fila processada a cada minuto."],
  ["Tentativas", "Até 5 por entrega, esperando 10 s, 30 s, 2 min e 10 min."],
  ["Repetidos", "Todas as tentativas levam o mesmo X-VetzPay-Delivery."],
  ["Resposta", "Status 2xx em até 10 segundos conta como entregue."],
  ["No painel", "Teste com qualquer evento, resposta de cada tentativa e reenvio."],
] as const;

/** Checkout pronto: o que a página de pagamento faz hoje. */
export const CHECKOUT_FACTS = [
  "Pix, cartão em até 12x e boleto, ligados por produto",
  "Até 5 order bumps por produto",
  "Cupons com limite de usos e validade",
  "Link de pagamento com valor fixo, sem cadastrar produto",
  "Pixels da Meta, Google Ads, TikTok e Kwai",
] as const;

/** Painel: o que o vendedor acompanha. */
export const PANEL_FACTS = [
  "Extrato com um lançamento por movimentação",
  "A liberar, com o dia em que cada parte entra no saldo",
  "Saque por Pix com senha, ou automático por valor",
  "Vendas em CSV e Excel, por período, status e produto",
  "Área de membros, coprodução e afiliados na mesma conta",
] as const;

/** Exemplo do checkout e do extrato (mesma venda do payload de exemplo). */
export const EXAMPLE = {
  product: "Curso de exemplo",
  amount: 197,
  net: 186.2,
  buyer: "Maria S.",
  payout: 1500,
} as const;

/** Controles que o painel aplica hoje, com o lugar onde o vendedor confere cada um. */
export const SECURITY_POINTS = [
  { t: "Identidade verificada", d: "Todo vendedor envia documentos antes de sacar. Sem aprovação, o dinheiro fica no saldo.", where: "Minha conta › Identidade" },
  { t: "Senha a cada saque", d: "Pedir saque, trocar a chave Pix ou ligar o saque automático pedem a senha na hora.", where: "Financeiro › Saques" },
  { t: "Extrato permanente", d: "Venda, taxa, divisão e saque viram lançamentos, um por movimentação.", where: "Início › Extrato" },
  { t: "Credenciais criptografadas", d: "Credenciais de integração ficam criptografadas e o painel só mostra a versão mascarada.", where: "Integrações › Apps" },
  { t: "Sessões e aparelhos", d: "Você vê o último acesso e desconecta os outros aparelhos num clique.", where: "Minha conta › Segurança" },
  { t: "Documento travado", d: "O CPF ou CNPJ fica criptografado e não muda depois do cadastro sem passar pela equipe.", where: "Minha conta › Perfil" },
] as const;

/** Chaves de API, como a função `generate-api-key` as cria hoje. */
export const KEY_FACTS = [
  ["Formato", "pk_live_ pública e sk_live_ secreta"],
  ["Segredo", "Aparece inteiro uma única vez"],
  ["No banco", "Só o hash, nunca a chave"],
  ["Validade", "90 dias, com troca sem parar a integração"],
  ["Limite", "5 chaves por conta"],
] as const;

export const FAQ = [
  {
    q: "A API de cobranças Pix já está aberta?",
    a: "Ainda não. A documentação mostra a prévia do endpoint de criar cobrança e o formato da resposta, marcada como em breve. Webhooks e chaves de API já funcionam no painel; as chaves passam a autenticar quando a API abrir.",
  },
  {
    q: "O que dá para integrar hoje?",
    a: "Webhooks assinados com HMAC-SHA256 para cobranças, pagamentos, reembolsos, chargebacks e saques, com teste e reenvio pelo painel. E os apps UTMify, Z-API, Notazz e Spedy, conectados sem programar.",
  },
  {
    q: "Como confiro que o webhook veio da VetzPay?",
    a: "Cada envio traz o cabeçalho X-VetzPay-Signature com t (a hora em segundos) e v1, o HMAC-SHA256 de \"t.corpo\" feito com o segredo whsec_ do endpoint. Recalcule com o corpo exatamente como chegou, compare em tempo constante e recuse se t tiver mais de 5 minutos.",
  },
  {
    q: "E se o meu servidor estiver fora do ar?",
    a: "A entrega é tentada até 5 vezes, esperando 10 s, 30 s, 2 min e 10 min. Todas as tentativas usam o mesmo X-VetzPay-Delivery, então guarde esse ID para ignorar repetidos. No painel você vê a resposta de cada tentativa e reenvia as que falharam.",
  },
  {
    q: "Quanto custa?",
    a: "Abrir a conta é grátis e não tem mensalidade. Você paga uma taxa por venda aprovada, que muda conforme a forma de pagamento, e uma taxa fixa por saque. Os valores ficam no painel, em Financeiro, na página Taxas, antes da primeira venda.",
  },
  {
    q: "Quando o dinheiro chega ao saldo?",
    a: "A venda aprovada vira lançamento no extrato. Se uma parte ficar retida, ela aparece em A liberar com o dia em que entra no saldo. Do saldo você pede o saque por Pix para a chave cadastrada, confirmando a senha.",
  },
  {
    q: "Preciso ter CNPJ?",
    a: "Não. A conta abre com CPF ou com CNPJ. Nos dois casos ela passa por uma verificação de identidade com envio de documentos, e o saque só é processado depois que a verificação é aprovada.",
  },
  {
    q: "Tem checkout pronto para quem não quer programar?",
    a: "Tem. Cada produto tem a própria página de pagamento com Pix, cartão em até 12x e boleto, cupons, até 5 order bumps e pixels de anúncio. Para cobrar sem cadastrar produto, há o link de pagamento com valor fixo.",
  },
  {
    q: "Como sei se os pagamentos estão no ar?",
    a: "A página de status confere, a partir do seu navegador, o servidor, o login e se os pagamentos e os saques estão funcionando, em configuração ou pausados pela equipe.",
  },
  {
    q: "Como falo com o suporte?",
    a: "Pelo painel, abrindo um chamado. A resposta chega na mesma conversa e a equipe marca quando o assunto foi resolvido.",
  },
] as const;

/**
 * Quem está por trás da plataforma. Só aparece na página quando razão social e CNPJ estiverem preenchidos:
 * enquanto estiverem vazios, a linha da empresa no rodapé fica escondida (nunca inventar dado de empresa).
 */
export const COMPANY: {
  legalName: string | null;
  cnpj: string | null;
  city: string | null;
  email: string | null;
  whatsapp: string | null;
} = {
  legalName: null,
  cnpj: null,
  city: null,
  email: null,
  whatsapp: null,
};

export const hasCompany = (c = COMPANY) => !!(c.legalName?.trim() && c.cnpj?.trim());

export const brl = (n: number) => `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
