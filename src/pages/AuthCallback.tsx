/**
 * AuthCallback — handles Supabase email confirmation / password reset / magic link redirects
 * Supabase redirects here with ?code=xxx after email verification
 */
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { CheckCircle2, XCircle } from "lucide-react";
import { AuthFrame } from "@/components/auth/AuthFrame";

export default function AuthCallback() {
 const [searchParams] = useSearchParams();
 const navigate = useNavigate();
 const [status, setStatus] = useState<"loading" | "success" | "error">("loading");

 useEffect(() => {
 async function handleCallback() {
 const code = searchParams.get("code");
 const errorParam = searchParams.get("error");
 const errorDescription = searchParams.get("error_description");

 // Handle error from Supabase
 if (errorParam) {
 setStatus("error");
 toast.error(errorDescription || "Erro na verificação do e-mail.");
 setTimeout(() => navigate("/auth", { replace: true }), 2500);
 return;
 }

 // Exchange PKCE code for session
 if (code) {
 try {
 const { error } = await supabase.auth.exchangeCodeForSession(code);
 if (error) {
 console.error("Code exchange error:", error.message);
 setStatus("error");
 toast.error("Link expirado ou inválido. Tente fazer login novamente.");
 setTimeout(() => navigate("/auth", { replace: true }), 2500);
 return;
 }
 setStatus("success");
 toast.success("E-mail verificado com sucesso!");
 setTimeout(() => navigate("/dashboard", { replace: true }), 1500);
 return;
 } catch {
 setStatus("error");
 toast.error("Erro ao verificar e-mail. Tente novamente.");
 setTimeout(() => navigate("/auth", { replace: true }), 2500);
 return;
 }
 }

 // Also check hash fragment (implicit flow / legacy)
 const hashParams = new URLSearchParams(window.location.hash.substring(1));
 const accessToken = hashParams.get("access_token");
 if (accessToken) {
 // The onAuthStateChange listener should pick this up
 await new Promise(r => setTimeout(r, 1000));
 const { data: { session } } = await supabase.auth.getSession();
 if (session) {
 setStatus("success");
 toast.success("E-mail verificado com sucesso!");
 setTimeout(() => navigate("/dashboard", { replace: true }), 1500);
 return;
 }
 }

 // No code or token — redirect to auth
 setStatus("error");
 navigate("/auth", { replace: true });
 }

 handleCallback();
 }, [searchParams, navigate]);

 const copy = {
 loading: { title: "Verificando sua conta", sub: "Conferindo o link do e-mail." },
 success: { title: "E-mail confirmado", sub: "Levando você para o painel." },
 error: { title: "Não foi possível confirmar", sub: "O link não funcionou. Levando você para a tela de entrar." },
 }[status];

 return (
 <AuthFrame homeHref="/">
 <div className="vza-status" role="status" aria-live="polite">
 <span className="vza-status-mark" data-tone={status === "loading" ? undefined : status}>
 {status === "loading" && <span className="vza-spinner" aria-hidden />}
 {status === "success" && <CheckCircle2 aria-hidden />}
 {status === "error" && <XCircle aria-hidden />}
 </span>
 <div className="vza-heading">
 <h1 className="vza-title">{copy.title}</h1>
 <p className="vza-sub">{copy.sub}</p>
 </div>
 </div>
 </AuthFrame>
 );
}
