/**
 * Painel técnico ao lado do formulário (só no computador, a partir de 1024 px).
 * - Entrar: o aviso (webhook `payment.approved`) que o servidor do vendedor recebe quando um Pix é pago, no formato
 *   real do worker (cabeçalhos `X-CoinPag-*`, corpo `{event, created_at, data}`), com a etiqueta "Exemplo".
 * - Criar conta: a ficha do cadastro montada enquanto a pessoa digita (`buildAccountPreview`: documento só com o fim,
 *   senha só como força). Fica no navegador; é `aria-hidden` porque repete o formulário.
 * - Recuperar: as três etapas reais da recuperação, com a atual acesa.
 * Nada aqui lê dado do servidor.
 */
import type { ReactNode } from "react";
import { AFTER_SIGNUP, SIGNUP_STEPS, STEP_REASONS, type AccountPreview } from "./authModel";
import type { RecoveryStage } from "./RecoveryFlow";

export type ConsoleMode = "login" | "signup" | "recovery";

interface AuthConsoleProps {
  mode: ConsoleMode;
  step?: number;
  preview?: AccountPreview | null;
  recoveryStage?: RecoveryStage;
  className?: string;
}

/* ───────────────────────── janela de código ───────────────────────── */

type Tok = { t: "key" | "str" | "num" | "null" | "punct" | "head" | "plain"; v: string };
interface Line { toks: Tok[]; step?: number; indent?: number }

const k = (v: string): Tok => ({ t: "key", v: JSON.stringify(v) });
const s = (v: string): Tok => ({ t: "str", v: JSON.stringify(v) });
const n = (v: number): Tok => ({ t: "num", v: String(v) });
const p = (v: string): Tok => ({ t: "punct", v });

function Code({ lines, label }: { lines: Line[]; label?: string }) {
  return (
    <pre className="vza-pre" aria-label={label} tabIndex={label ? 0 : undefined}>
      {lines.map((line, i) => (
        <span key={i} className="vza-ln" data-step={line.step} style={{ ["--i" as string]: i, ["--ind" as string]: line.indent ?? 0 }}>
          <span className="vza-ln-n" aria-hidden="true">{i + 1}</span>
          <span className="vza-ln-c">
            {line.toks.length === 0 ? " " : line.toks.map((tok, j) => <span key={tok.t === "str" ? `${j}:${tok.v}` : j} data-t={tok.t}>{tok.v}</span>)}
          </span>
        </span>
      ))}
    </pre>
  );
}

function Window({ bar, chip, children, foot, hidden }: { bar: ReactNode; chip?: ReactNode; children: ReactNode; foot?: ReactNode; hidden?: boolean }) {
  return (
    <div className="vza-win" aria-hidden={hidden ? true : undefined} data-testid={hidden ? "account-preview" : undefined}>
      <div className="vza-win-bar">
        <span className="vza-win-path">{bar}</span>
        {chip && <span className="vza-win-chip">{chip}</span>}
      </div>
      {children}
      {foot && <div className="vza-win-foot">{foot}</div>}
    </div>
  );
}

/* ───────────────────────── entrar: um webhook de exemplo ───────────────────────── */

const WEBHOOK_LINES: Line[] = [
  { toks: [{ t: "head", v: "X-CoinPag-Event" }, p(": "), { t: "plain", v: "payment.approved" }] },
  { toks: [{ t: "head", v: "X-CoinPag-Signature" }, p(": "), { t: "plain", v: "t=1764018632,v1=9c41…e07b" }] },
  { toks: [{ t: "head", v: "Content-Type" }, p(": "), { t: "plain", v: "application/json" }] },
  { toks: [] },
  { toks: [p("{")] },
  { indent: 1, toks: [k("event"), p(": "), s("payment.approved"), p(",")] },
  { indent: 1, toks: [k("created_at"), p(": "), s("2026-11-24T21:10:32Z"), p(",")] },
  { indent: 1, toks: [k("data"), p(": {")] },
  { indent: 2, toks: [k("id"), p(": "), s("b4b1c1e0-9f6a-4a2c-8f7f-1e2d3c4b5a6d"), p(",")] },
  { indent: 2, toks: [k("status"), p(": "), s("completed"), p(",")] },
  { indent: 2, toks: [k("amount_cents"), p(": "), n(19700), p(",")] },
  { indent: 2, toks: [k("net_amount_cents"), p(": "), n(18620), p(",")] },
  { indent: 2, toks: [k("payment_method"), p(": "), s("pix"), p(",")] },
  { indent: 2, toks: [k("customer"), p(": { "), k("name"), p(": "), s("Maria Souza"), p(", … }")] },
  { indent: 1, toks: [p("}")] },
  { toks: [p("}")] },
];

function LoginConsole() {
  return (
    <>
      <div className="vza-side-copy">
        <h2>Cada Pix pago vira um aviso no seu servidor.</h2>
        <p>Webhooks assinados com HMAC-SHA256, novas tentativas automáticas e o histórico de cada entrega no painel.</p>
      </div>
      <Window
        bar={<><b>POST</b> https://sua-loja.com/webhooks/coinpag</>}
        chip="Exemplo"
        foot={<><span className="vza-dot" aria-hidden="true" />Valores em centavos: 19700 é R$ 197,00.</>}
      >
        <Code lines={WEBHOOK_LINES} label="Exemplo de aviso payment.approved" />
      </Window>
    </>
  );
}

/* ───────────────────────── criar conta: a ficha do cadastro ───────────────────────── */

function val(v: string): Tok { return v ? s(v) : { t: "null", v: "null" }; }

function signupLines(pv: AccountPreview | null | undefined): Line[] {
  const cnpj = pv?.accountType === "cnpj";
  const rows: Array<[string, Tok, number]> = [
    ["nome", val(pv?.fullName ?? ""), 1],
    ["apelido", val(pv?.nickname ?? ""), 1],
    ["email", val(pv?.email ?? ""), 1],
    ["whatsapp", val(pv?.phone ?? ""), 1],
    ["tipo", s(cnpj ? "pessoa_juridica" : "pessoa_fisica"), 2],
    ...(cnpj ? [["razao_social", val(pv?.companyName ?? ""), 2] as [string, Tok, number]] : []),
    [cnpj ? "cnpj" : "cpf", val(pv?.documentMasked ?? ""), 2],
    ["vende", val(pv?.segmentLabel ?? ""), 3],
    ["faturamento", val(pv?.revenueLabel ?? ""), 3],
    ["conheceu_por", val(pv?.referralLabel ?? ""), 3],
    ["senha", pv?.passwordLabel ? s(`•••••••• (${pv.passwordLabel.toLowerCase()})`) : { t: "null", v: "null" }, 4],
  ];
  return [
    { toks: [p("{")] },
    ...rows.map(([key, tok, step], i) => ({ indent: 1, step, toks: [k(key), p(": "), tok, ...(i < rows.length - 1 ? [p(",")] : [])] })),
    { toks: [p("}")] },
  ];
}

function SignupConsole({ step, preview }: { step: number; preview?: AccountPreview | null }) {
  const current = Math.min(Math.max(step, 1), SIGNUP_STEPS.length);
  const created = !!preview?.created;
  const final = current === SIGNUP_STEPS.length;
  const reason = STEP_REASONS[current - 1];
  const chip = created ? "Conta criada" : preview?.ready ? "Dados completos" : `Etapa ${current} de ${SIGNUP_STEPS.length}`;
  return (
    <>
      <div className="vza-side-copy">
        <h2>{created ? "Falta só confirmar o e-mail." : "Sua conta, enquanto você preenche."}</h2>
        <p>{created ? "Depois de confirmar, entre com o e-mail e a senha que você criou." : "Prévia no seu navegador. Nada é enviado antes de você tocar em Criar conta."}</p>
      </div>
      <div className="vza-win-wrap" data-step={created ? 0 : current}>
        <Window hidden bar={<>cadastro<span className="vza-win-dim">.json</span></>} chip={chip}>
          <Code lines={signupLines(preview)} />
        </Window>
      </div>
      {!created && (
        final ? (
          <div className="vza-side-after">
            <p className="vza-side-label">Depois de criar a conta</p>
            <ol className="vza-seq vza-seq-sm" aria-label="Depois de criar a conta">
              {AFTER_SIGNUP.map((item, i) => (
                <li key={item.title}><span aria-hidden="true">{i + 1}</span><p><strong>{item.title}</strong> {item.text}</p></li>
              ))}
            </ol>
          </div>
        ) : (
          <div className="vza-side-after">
            <p className="vza-side-reason">{reason.title}</p>
            <p className="vza-side-text">{reason.text}</p>
          </div>
        )
      )}
    </>
  );
}

/* ───────────────────────── recuperar: as três etapas ───────────────────────── */

const RECOVERY_STEPS: Array<{ stage: RecoveryStage; title: string; text: string }> = [
  { stage: "email", title: "Código no e-mail", text: "6 números, enviados para o e-mail da conta. Não dizemos se o e-mail tem conta." },
  { stage: "code", title: "Nova senha", text: "8 ou mais caracteres, com maiúscula, minúscula e número." },
  { stage: "done", title: "Todos os aparelhos saem", text: "A troca encerra a sessão em todos os aparelhos conectados, inclusive este." },
];

function RecoveryConsole({ stage = "email" }: { stage?: RecoveryStage }) {
  const at = RECOVERY_STEPS.findIndex((r) => r.stage === stage);
  return (
    <>
      <div className="vza-side-copy">
        <h2>Recuperação por código, em três etapas.</h2>
        <p>Quem troca a senha precisa do código que chegou no e-mail da conta.</p>
      </div>
      <ol className="vza-track" aria-label="Etapas da recuperação">
        {RECOVERY_STEPS.map((r, i) => (
          <li key={r.stage} data-state={i < at ? "done" : i === at ? "now" : "todo"} aria-current={i === at ? "step" : undefined}>
            <span className="vza-track-n" aria-hidden="true">{i + 1}</span>
            <div>
              <p className="vza-track-title">{r.title}</p>
              <p className="vza-track-text">{r.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}

export function AuthConsole({ mode, step = 1, preview, recoveryStage, className }: AuthConsoleProps) {
  return (
    <aside className={className ? `vza-side ${className}` : "vza-side"} aria-label="Sobre esta etapa">
      <div className="vza-side-inner" key={mode}>
        {mode === "login" && <LoginConsole />}
        {mode === "signup" && <SignupConsole step={step} preview={preview} />}
        {mode === "recovery" && <RecoveryConsole stage={recoveryStage} />}
      </div>
    </aside>
  );
}

export default AuthConsole;
