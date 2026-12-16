# VetzPay: guia visual (vale para todas as telas)

A VetzPay é uma gateway com foco em **API Pix**. O visual não pode lembrar em nada a versão anterior (Vemprapay verde, menu lateral branco de 272px, tudo em pílula, cartão verde com guilloché). Layout novo de verdade, não só cor trocada.

## Identidade
- **Escuro por padrão** (`html.vp-noir` / `.dark`). O claro existe e precisa funcionar, mas o escuro é a vitrine.
- Tokens já definidos no fim de `src/index.css` (bloco "VETZPAY: identidade final"). Use SEMPRE os tokens (`hsl(var(--primary))`, `--card`, `--border`, `--muted-foreground`, `--vz-cyan`, `--success`...), nunca cor fixa de tema escuro.
  - Fundo escuro `#0B0B14`, cartões `--card`, linhas `--border` (1px).
  - **Violeta** (`--primary`, #7C5CFF no escuro) = ação principal, item ativo, marca.
  - **Ciano** (`--vz-cyan`) = só Pix, API, "ao vivo", código. Pouco.
  - **Verde** (`--success`) = só status pago/aprovado. Nunca como cor de marca.
- Fonte: **Geist** em tudo; **Geist Mono** para código, IDs, chaves, endpoints, payloads e rótulos técnicos pequenos. Dinheiro em Geist com `tabular-nums`.
- Logo: `src/components/VetzPayLogo.tsx` (`<VetzPayLogo size={28} />`, `withWordmark`).

## Linguagem de forma (o oposto da antiga)
- Raios: cartões/painéis **14px**, botões e campos **10px**, chips pequenos 6–8px. **Sem pílula** (rounded-full) em botão, filtro ou campo. Pílula só em avatar/ponto de status.
- Botões: altura 36–40px, peso 500–600, primário violeta sólido; secundário = fundo `--muted` com borda `--border`; terciário = texto.
- Painéis planos com borda 1px `--border`, sem sombra grande. Separação por linhas finas e espaçamento, não por caixas dentro de caixas.
- Títulos de página: 24–28px, peso 600, tracking -0.02em. Rótulos de seção em 12px maiúsculas com tracking 0.06em em `--muted-foreground` (ou mono 11px).
- Densidade de produto financeiro sério (estilo Stripe/Linear/Vercel): tabelas limpas, números alinhados à direita, ações discretas.
- Movimento curto (120–200ms), sem brilho, sem neon, sem glassmorphism, sem gradiente chamativo (um brilho violeta sutil no topo da página é o máximo).

## Regras técnicas (não quebrar o produto)
- **Só apresentação.** Não mude queries, RPCs, hooks de dados, validações, regras de dinheiro nem permissões. Leia `AGENTS.md` antes de mexer numa tela: ele explica as regras de cada uma e as armadilhas do CSS legado (`[class*="border"]` repinta borda, regras globais forçam raio em `button/input`, `box-shadow` zerado fora de diálogos, `.vp-cta` vence `hidden` etc.).
- **Não edite `src/index.css`.** Cada frente cria o próprio CSS em `src/styles/vz-<frente>.css` com prefixo próprio de classe (ex.: `.vzl-` landing, `.vza-` auth) e importa no componente de entrada da sua área. Para vencer regras legadas use seletores com `html` na frente e especificidade maior, como o legado faz.
- Não renomeie nem mude a API de componentes compartilhados que outra frente usa. O kit `src/components/seller-ui/*` e a casca do painel são da frente "Casca + Início".
- Textos só afirmam o que o produto faz de verdade (ver AGENTS.md). Nada de números, taxas, prazos ou depoimentos inventados.
- Português do Brasil, frases curtas.
- Antes de terminar: `npx tsc --noEmit -p tsconfig.app.json`, `npm run build` e os testes da sua área (`npx vitest run src/test/<arquivo>`). Se um teste quebrar só porque um texto/estrutura mudou de propósito, atualize o teste; se quebrar regra, conserte o código.
- Confira visualmente: `npx vite preview --host 127.0.0.1 --port <porta>` depois do build e screenshots com Playwright (python) em 1440×900 e 390×844, escuro e claro.
