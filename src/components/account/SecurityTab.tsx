import { useState, type FormEvent } from "react";
import { Check, Eye, EyeOff, Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { formatDayTime, passwordChangeError, passwordChecks, passwordProblem } from "./accountMeta";
import { Block, ErrorLine, Field } from "./parts";
import { ConfirmDialog } from "@/components/seller-ui/confirm";

const RULES: { key: keyof ReturnType<typeof passwordChecks>; label: string }[] = [
  { key: "length", label: "8 caracteres ou mais" },
  { key: "upper", label: "Uma letra maiúscula" },
  { key: "lower", label: "Uma letra minúscula" },
  { key: "digit", label: "Um número" },
];

function PasswordInput({ show, onToggle, ...rest }: { show: boolean; onToggle: () => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  return (
    <div className="relative">
      <input {...rest} type={show ? "text" : "password"} className="vp-field" style={{ paddingRight: 44 }} maxLength={72} />
      <button type="button" onClick={onToggle} aria-label={show ? "Esconder a senha" : "Mostrar a senha"} aria-pressed={show} className="vzm-eye">
        {show ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
      </button>
    </div>
  );
}

/** Aba Segurança: trocar a senha e desconectar outros aparelhos. Tudo passa pelo login do próprio usuário. */
export function SecurityTab() {
  const { user } = useAuth();
  const { profile } = useProfile();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [shown, setShown] = useState(false);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [others, setOthers] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const checks = passwordChecks(next);
  const issue = passwordProblem(current, next, again);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setTouched(true);
    if (issue) { setProblem(null); return; }
    const email = user?.email;
    if (!email) { setProblem("Sua sessão expirou. Entre de novo para trocar a senha."); return; }
    setBusy(true); setProblem(null);
    try {
      // Confere a senha atual antes de trocar: quem pegou o computador aberto não consegue trocar a senha.
      const login = await supabase.auth.signInWithPassword({ email, password: current });
      if (login.error) throw login.error;
      const { error } = await supabase.auth.updateUser({ password: next });
      if (error) throw error;
      try { await supabase.auth.signOut({ scope: "others" }); } catch { /* a senha já mudou; os outros aparelhos expiram sozinhos */ }
      setCurrent(""); setNext(""); setAgain(""); setTouched(false); setShown(false);
      toast.success("Senha alterada. Os outros aparelhos foram desconectados.");
    } catch (err) {
      setProblem(passwordChangeError(err));
    } finally {
      setBusy(false);
    }
  };

  const leaveOthers = async () => {
    if (leaving) return;
    setLeaving(true);
    const { error } = await supabase.auth.signOut({ scope: "others" });
    setLeaving(false); setOthers(false);
    if (error) toast.error("Não foi possível desconectar agora. Tente de novo.");
    else toast.success("Os outros aparelhos foram desconectados");
  };

  return (
    <div className="vzm-blocks">
      <Block id="account-password" title="Trocar a senha" subtitle="Pedimos a senha atual antes de trocar. Ao terminar, os outros aparelhos saem da sua conta.">
        <form onSubmit={submit} noValidate className="vzm-form vzm-narrow">
          <Field id="account-current-password" label="Senha atual">
            {(a) => <PasswordInput {...a} show={shown} onToggle={() => setShown((s) => !s)} autoComplete="current-password" value={current} onChange={(e) => { setCurrent(e.target.value); setProblem(null); }} />}
          </Field>
          <div className="vzm-grid2">
            <Field id="account-new-password" label="Nova senha">
              {(a) => <PasswordInput {...a} show={shown} onToggle={() => setShown((s) => !s)} autoComplete="new-password" value={next} onChange={(e) => { setNext(e.target.value); setProblem(null); }} />}
            </Field>
            <Field id="account-repeat-password" label="Repita a nova senha">
              {(a) => <PasswordInput {...a} show={shown} onToggle={() => setShown((s) => !s)} autoComplete="new-password" value={again} onChange={(e) => { setAgain(e.target.value); setProblem(null); }} />}
            </Field>
          </div>
          <ul className="vzm-rules" aria-label="Regras da nova senha">
            {RULES.map((r) => (
              <li key={r.key} data-ok={checks[r.key] ? "" : undefined}>
                <span aria-hidden>{checks[r.key] && <Check strokeWidth={3.5} />}</span>
                {r.label}<span className="sr-only">{checks[r.key] ? ", ok" : ", falta"}</span>
              </li>
            ))}
          </ul>

          {(problem || (touched && issue)) && <ErrorLine>{problem ?? issue}</ErrorLine>}

          <div className="vzm-actions">
            <button type="submit" disabled={busy || !current || !next || !again} className="vp-cta">
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}{busy ? "Trocando" : "Trocar senha"}
            </button>
          </div>
        </form>
      </Block>

      <Block id="account-access" title="Acesso à conta" subtitle="Veja com que e-mail você entrou e saia de aparelhos que não são seus.">
        <dl className="vzm-kv">
          <div><dt>Você entrou como</dt><dd className="break-all">{user?.email ?? "—"}</dd></div>
          <div><dt>Último acesso registrado</dt><dd>{formatDayTime(profile?.last_login_at)}</dd></div>
        </dl>
        <div className="vzm-signout">
          <div className="min-w-0">
            <p className="vzm-row-title">Perdeu o celular ou usou um computador público?</p>
            <p className="vzm-row-sub">Desconecte os outros aparelhos. Este continua conectado; os outros precisam entrar de novo.</p>
          </div>
          <button type="button" className="vp-ghost shrink-0" onClick={() => setOthers(true)}><LogOut className="h-4 w-4" aria-hidden />Sair dos outros aparelhos</button>
        </div>
      </Block>

      <ConfirmDialog
        open={others} onOpenChange={setOthers} busy={leaving} tone="default" icon={<LogOut className="h-5 w-5" />}
        title="Sair dos outros aparelhos?" confirmLabel="Sair dos outros" cancelLabel="Manter conectados"
        description="Todo aparelho conectado à sua conta, menos este, vai pedir o login de novo."
        onConfirm={leaveOthers}
      />
    </div>
  );
}
