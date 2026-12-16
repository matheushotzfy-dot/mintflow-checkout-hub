/**
 * Início do aluno: continuar de onde parou, meus cursos (com busca) e certificados.
 * Quem acabou de comprar e ainda não vê o curso pode pedir "Atualizar acesso".
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, GraduationCap, Loader2, Play, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { Seo } from "@/components/Seo";
import { supabase } from "@/integrations/supabase/client";
import { pickContinueIndex, summarizeCourse, type CourseSummary, type ModuleLite } from "@/components/member/courseModel";
import type { MemberOutletContext } from "@/pages/membros/MemberLayout";

type HomeCourse = { id: string; title: string; description: string | null; thumbnail_url: string | null; summary: CourseSummary };
type Cert = { id: string; code: string; course_title: string; issued_at: string };
type Home = { courses: HomeCourse[]; certs: Cert[] };

type CourseRow = {
  id: string; title: string; description: string | null; thumbnail_url: string | null;
  modules: { id: string; title: string; sort_order: number | null; lessons: { id: string; module_id?: string; title: string; sort_order: number | null }[] | null }[] | null;
};

async function fetchHome(userId: string): Promise<Home> {
  const [{ data: access, error: aErr }, { data: owned, error: oErr }] = await Promise.all([
    supabase.from("user_access").select("course_id").eq("user_id", userId).eq("status", "active"),
    supabase.from("courses").select("id").eq("user_id", userId),
  ]);
  if (aErr) throw aErr;
  if (oErr) throw oErr;
  const ids = [...new Set([...(access ?? []).map((a) => a.course_id), ...(owned ?? []).map((o) => o.id)])];

  const certQuery = supabase.from("certificates").select("id, code, course_title, issued_at").eq("user_id", userId).order("issued_at", { ascending: false }).limit(20);
  if (ids.length === 0) {
    const { data: certs } = await certQuery;
    return { courses: [], certs: (certs ?? []) as Cert[] };
  }

  const [{ data: rows, error: cErr }, { data: progress, error: pErr }, { data: certs }] = await Promise.all([
    supabase
      .from("courses")
      .select("id, title, description, thumbnail_url, modules ( id, title, sort_order, lessons ( id, title, sort_order ) )")
      .in("id", ids)
      .eq("is_published", true)
      .order("sort_order"),
    supabase.from("user_progress").select("lesson_id, completed, updated_at").eq("user_id", userId),
    certQuery,
  ]);
  if (cErr) throw cErr;
  if (pErr) throw pErr;

  const courses = ((rows ?? []) as unknown as CourseRow[]).map((c) => {
    const modules: ModuleLite[] = (c.modules ?? []).map((m) => ({
      id: m.id, title: m.title, sort_order: m.sort_order,
      lessons: (m.lessons ?? []).map((l) => ({ id: l.id, module_id: m.id, title: l.title, sort_order: l.sort_order })),
    }));
    return { id: c.id, title: c.title, description: c.description, thumbnail_url: c.thumbnail_url, summary: summarizeCourse(modules, progress ?? []) };
  });
  return { courses, certs: (certs ?? []) as Cert[] };
}

/** Capa sem imagem: escura, com a luz violeta num ponto que vem do id do curso (dois cursos não ficam iguais por acaso). */
const spotFor = (id: string) => [...id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 100, 7);

function Cover({ course, className }: { course: HomeCourse; className?: string }) {
  if (course.thumbnail_url) return <img src={course.thumbnail_url} alt="" loading="lazy" className={`vzm-mb-cover ${className ?? ""}`} />;
  const x = spotFor(course.id);
  return (
    <div aria-hidden className={`vzm-mb-cover vzm-mb-blank ${className ?? ""}`} style={{ ["--x" as string]: `${x}%` }}>
      <span>{(course.title || "?").charAt(0).toUpperCase()}</span>
    </div>
  );
}

function Bar({ pct }: { pct: number }) {
  return (
    <div className="vzm-mb-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Progresso">
      <div style={{ width: `${pct}%` }} />
    </div>
  );
}

const courseLink = (c: HomeCourse) => `/membros-area/curso/${c.id}${c.summary.next && c.summary.status !== "completed" ? `?aula=${c.summary.next.id}` : ""}`;
const statusText = (s: CourseSummary) =>
  s.status === "completed" ? "Curso concluído" : s.status === "empty" ? "Sem aulas ainda" : `${s.done} de ${s.total} ${s.total === 1 ? "aula" : "aulas"}`;
const ctaText = (s: CourseSummary) => (s.status === "completed" ? "Rever" : s.status === "in_progress" ? "Continuar" : "Começar");

export default function MemberHome() {
  const { user, name } = useOutletContext<MemberOutletContext>();
  const qc = useQueryClient();
  const home = useQuery({ queryKey: ["member-home", user.id], queryFn: () => fetchHome(user.id), staleTime: 15_000, retry: 1 });
  const [q, setQ] = useState("");
  const [claiming, setClaiming] = useState(false);
  const autoClaimed = useRef(false);

  const claim = async (manual: boolean) => {
    setClaiming(true);
    const { data, error } = await supabase.rpc("claim_my_pending_deliveries");
    setClaiming(false);
    if (!error && typeof data === "number" && data > 0) {
      toast.success(data === 1 ? "Seu curso foi liberado." : `${data} cursos liberados.`);
      await qc.invalidateQueries({ queryKey: ["member-home", user.id] });
      return;
    }
    if (manual) {
      toast.info(error ? "Não foi possível conferir agora. Tente de novo em instantes." : "Ainda não encontramos uma compra paga com o e-mail desta conta.");
      void home.refetch();
    }
  };

  // Quem acabou de criar a conta depois de pagar: tenta liberar sozinho uma vez, em silêncio.
  const empty = home.isSuccess && home.data.courses.length === 0;
  useEffect(() => {
    if (empty && !autoClaimed.current) { autoClaimed.current = true; void claim(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empty]);

  const courses = useMemo(() => home.data?.courses ?? [], [home.data]);
  const featuredIdx = useMemo(() => pickContinueIndex(courses), [courses]);
  const featured = featuredIdx >= 0 ? courses[featuredIdx] : null;
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? courses.filter((c) => c.title.toLowerCase().includes(t)) : courses;
  }, [courses, q]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";

  if (home.isPending) {
    return (
      <div aria-busy="true" aria-label="Carregando seus cursos" className="vzm-mb-stack">
        <div className="vp-skel h-9 w-72 rounded-[8px]" />
        <div className="vp-skel h-56 rounded-[14px]" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="vp-skel h-64 rounded-[14px]" />)}</div>
      </div>
    );
  }

  if (home.isError) {
    return (
      <div role="alert" className="mx-auto max-w-md py-20 text-center">
        <h1 className="text-[20px] font-semibold tracking-[-0.02em]">Não foi possível carregar seus cursos</h1>
        <p className="mt-2 text-[14.5px] text-muted-foreground">Confira sua conexão e tente de novo.</p>
        <button type="button" onClick={() => void home.refetch()} className="vzm-mb-btn mt-6">Tentar de novo</button>
      </div>
    );
  }

  const certs = home.data.certs;
  const doneCount = courses.filter((c) => c.summary.status === "completed").length;

  return (
    <div className="vzm-mb-stack">
      <Seo title="Meus cursos — Área de membros" description="Seus cursos, progresso e certificados." path="/membros-area" noindex />

      <header className="vzm-mb-head">
        <div className="min-w-0">
          <h1 className="vzm-mb-h1">{greeting}, {name}</h1>
          <p className="vzm-mb-lead">
            {courses.length === 0 ? "Seus cursos aparecem aqui." : courses.length === 1 ? "Você tem 1 curso." : `Você tem ${courses.length} cursos.`}
          </p>
        </div>
        {courses.length > 0 && (
          <dl className="vzm-mb-facts">
            <div><dt>Cursos</dt><dd className="vp-num">{courses.length}</dd></div>
            <div><dt>Concluídos</dt><dd className="vp-num">{doneCount}</dd></div>
            <div><dt>Certificados</dt><dd className="vp-num">{certs.length}</dd></div>
          </dl>
        )}
      </header>

      {courses.length === 0 ? (
        <section className="vzm-mb-empty">
          <span className="vzm-mb-empty-icon"><GraduationCap aria-hidden /></span>
          <h2>Nenhum curso por aqui ainda</h2>
          <p>
            Se você acabou de comprar, o acesso é liberado assim que o pagamento é confirmado. Entre com o <strong>mesmo e-mail da compra</strong>.
          </p>
          {user.email && (
            <p className="vzm-mb-account">
              <span>Conta atual</span><b className="break-all">{user.email}</b>
            </p>
          )}
          <button type="button" onClick={() => void claim(true)} disabled={claiming} className="vzm-mb-btn">
            {claiming ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden /> : <RefreshCw className="h-4 w-4" aria-hidden />}
            Atualizar acesso
          </button>
        </section>
      ) : (
        <>
          {featured && (
            <section aria-labelledby="continuar">
              <h2 id="continuar" className="sr-only">Continuar</h2>
              <Link to={courseLink(featured)} className="vzm-mb-feature">
                <Cover course={featured} className="vzm-mb-feature-cover" />
                <div className="vzm-mb-feature-body">
                  <p className="vzm-mb-eyebrow">{featured.summary.status === "in_progress" ? "Continue de onde parou" : "Comece por aqui"}</p>
                  <h3 className="vzm-mb-feature-title">{featured.title}</h3>
                  {featured.summary.next && (
                    <p className="vzm-mb-next">
                      {featured.summary.status === "in_progress" ? "Próxima aula" : "Primeira aula"}: <span>{featured.summary.next.title}</span>
                    </p>
                  )}
                  <div className="vzm-mb-progress">
                    <Bar pct={featured.summary.pct} />
                    <p><span>{statusText(featured.summary)}</span>{featured.summary.total > 0 && <span className="vp-num">{featured.summary.pct}%</span>}</p>
                  </div>
                  <span className="vzm-mb-btn">
                    <Play className="h-3.5 w-3.5 fill-current" aria-hidden /> {ctaText(featured.summary)}
                  </span>
                </div>
              </Link>
            </section>
          )}

          <section aria-labelledby="meus-cursos">
            <div className="vzm-mb-section-head">
              <h2 id="meus-cursos">Meus cursos</h2>
              {courses.length > 3 && (
                <label className="vzm-mb-search">
                  <Search className="h-4 w-4 text-muted-foreground" aria-hidden />
                  <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar curso" aria-label="Buscar curso" />
                </label>
              )}
            </div>
            {filtered.length === 0 ? (
              <p className="py-10 text-center text-[14.5px] text-muted-foreground">Nenhum curso com “{q.trim()}”.</p>
            ) : (
              <ul className="vzm-mb-grid">
                {filtered.map((c) => (
                  <li key={c.id}>
                    <Link to={courseLink(c)} className="vzm-mb-card" data-done={c.summary.status === "completed" ? "" : undefined}>
                      <Cover course={c} className="vzm-mb-card-cover" />
                      <div className="vzm-mb-card-body">
                        <h3>{c.title}</h3>
                        <Bar pct={c.summary.pct} />
                        <div className="vzm-mb-card-foot">
                          <span>{statusText(c.summary)}</span>
                          <b>{ctaText(c.summary)}</b>
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {certs.length > 0 && (
        <section id="certificados" aria-labelledby="certs" className="scroll-mt-24">
          <div className="vzm-mb-section-head"><h2 id="certs">Certificados</h2></div>
          <ul className="vzm-mb-certs">
            {certs.map((c) => (
              <li key={c.id}>
                <Link to={`/certificado/${c.code}`}>
                  <span className="vzm-mb-cert-icon"><Award aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-medium">{c.course_title}</span>
                    <span className="block text-[12.5px] text-muted-foreground">Emitido em {new Date(c.issued_at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</span>
                  </span>
                  <span className="vzm-mb-code">{c.code}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
