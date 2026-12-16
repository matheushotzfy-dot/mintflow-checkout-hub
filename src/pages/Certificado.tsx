/**
 * Public certificate verification page — /certificado/:code
 * No auth required. Renders printable certificate with seal + verification details.
 */
import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Loader2, Printer, ShieldCheck } from "lucide-react";
import "@/styles/vz-conta.css";
import { Seo } from "@/components/Seo";

type Cert = {
  id: string;
  code: string;
  course_title: string;
  student_name: string;
  total_lessons: number;
  issued_at: string;
};

export default function Certificado() {
  const { code } = useParams();
  const [cert, setCert] = useState<Cert | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!code) return;
    (async () => {
      const { data } = await supabase.rpc("verify_certificate", { _code: code });
      const row = Array.isArray(data) ? data[0] : data;
      setCert((row as Cert) || null);
      setLoading(false);
    })();
  }, [code]);

  if (loading) {
    return (
      <main className="vzm-cert-page grid place-items-center" aria-busy="true">
        <Loader2 className="h-5 w-5 animate-spin text-primary" aria-label="Carregando o certificado" />
      </main>
    );
  }

  if (!cert) {
    return (
      <main className="vzm-cert-page grid place-items-center px-6">
        <div className="vzm-cert-missing">
          <p className="vzm-eyebrow">Verificação de certificado</p>
          <h1>Certificado não encontrado</h1>
          <p>Nenhum certificado emitido tem o código <code>{code}</code>. Confira se o endereço foi copiado inteiro.</p>
          <Link to="/" className="vzm-text-btn"><ArrowLeft className="h-4 w-4" aria-hidden />Voltar ao início</Link>
        </div>
      </main>
    );
  }

  const date = new Date(cert.issued_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  const host = typeof window !== "undefined" ? window.location.host : "";

  return (
    <main className="vzm-cert-page">
      <Seo title={`Certificado — ${cert.course_title}`} description={`Certificado de conclusão do curso ${cert.course_title}.`} path={`/certificado/${cert.code || ""}`} noindex />
      <div className="vzm-cert-wrap">
        <div className="vzm-cert-bar print:hidden">
          <span className="vzm-cert-ok"><ShieldCheck aria-hidden />Certificado verificado</span>
          <button type="button" onClick={() => window.print()} className="vzm-cert-print"><Printer className="h-4 w-4" aria-hidden />Imprimir ou salvar PDF</button>
        </div>

        <article className="vzm-cert" aria-label={`Certificado de ${cert.student_name}`}>
          <div className="vzm-cert-main">
            <p className="vzm-cert-kicker">Certificado de conclusão</p>
            <h1 className="vzm-cert-name">{cert.student_name}</h1>
            <p className="vzm-cert-text">concluiu todas as <b className="tabular-nums">{cert.total_lessons}</b> aulas do curso</p>
            <h2 className="vzm-cert-course">{cert.course_title}</h2>
            <div className="vzm-cert-sign">
              <span />
              <p>Emitido automaticamente pela plataforma ao concluir a última aula.</p>
            </div>
          </div>
          <dl className="vzm-cert-side">
            <div><dt>Emitido em</dt><dd>{date}</dd></div>
            <div><dt>Aulas concluídas</dt><dd className="tabular-nums">{cert.total_lessons}</dd></div>
            <div><dt>Código</dt><dd className="vzm-cert-code">{cert.code}</dd></div>
            <div><dt>Verificar em</dt><dd className="vzm-cert-url">{host}/certificado/{cert.code}</dd></div>
          </dl>
        </article>
      </div>
    </main>
  );
}
