import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Seo } from "@/components/Seo";
import { PublicShell } from "@/components/landing-vp/Footer";
import "@/styles/vz-landing.css";

/** Endereço que não existe. Mesma identidade escura da landing; quem chega aqui pode ser comprador, aluno ou vendedor. */
const DESTINATIONS = [
  { to: "/membros-area", title: "Área de membros", text: "Comprou um curso? Entre com o e-mail da compra." },
  { to: "/dashboard", title: "Painel do vendedor", text: "Vendas, saques, produtos e links de pagamento." },
  { to: "/documentacao", title: "Documentação", text: "Webhooks assinados e a prévia da API Pix." },
  { to: "/status", title: "Status dos serviços", text: "Veja se o painel, o login e os pagamentos estão no ar." },
] as const;

const NotFound = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const shown = pathname.length > 60 ? `${pathname.slice(0, 57)}…` : pathname;

  return (
    <PublicShell>
      <Seo title="Página não encontrada — VetzPay" description="Este endereço não leva a nenhuma página da VetzPay." path={pathname} noindex />
      <div className="vzl-wrap vzl-nf">
        <div className="vzl-nf-main">
          <p className="vzl-nf-code" aria-hidden="true"><span>GET</span> {shown} <b>404</b></p>
          <h1 className="vzl-h2 vzl-nf-title">Esta página não existe</h1>
          <p className="vzl-sub">
            O endereço <code className="vzl-inline">{shown}</code> não leva a nenhuma página. Ele pode ter sido digitado
            errado ou o link pode ser antigo.
          </p>
          <div className="vzl-actions">
            <Link to="/" className="vzl-btn">Ir para o início</Link>
            <button type="button" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))} className="vzl-btn vzl-btn-ghost">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />Voltar
            </button>
          </div>
        </div>
        <nav className="vzl-nf-list" aria-labelledby="vzl-nf-h">
          <h2 id="vzl-nf-h" className="vzl-label">Talvez você esteja procurando</h2>
          <ul>
            {DESTINATIONS.map((d) => (
              <li key={d.to}>
                <Link to={d.to}>
                  <span><b>{d.title}</b><small>{d.text}</small></span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </PublicShell>
  );
};

export default NotFound;
