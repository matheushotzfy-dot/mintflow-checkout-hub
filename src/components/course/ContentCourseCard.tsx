import { memo } from "react";
import { Check, Copy, ExternalLink, Link as LinkIcon, Pencil } from "lucide-react";

import { Money } from "@/components/home/Money";
import { CourseActionsMenu, type CourseMenuHandlers } from "@/components/course/CourseActionsMenu";
import { getCategoryLabel, type ContentCourse, type ContentCourseStats } from "@/components/course/contentPresentation";
import { cn } from "@/lib/utils";

export interface ContentCourseCardProps extends CourseMenuHandlers {
  course: ContentCourse;
  stats: ContentCourseStats;
  productName?: string;
  /** null = ainda não carregou ou falhou ao carregar. */
  students: number | null;
  revenue: number;
  copied: boolean;
}

const orb = "vzm-cc-icon";

export const ContentCourseCard = memo(function ContentCourseCard({ course, stats, productName, students, revenue, copied, ...handlers }: ContentCourseCardProps) {
  const isLive = !!course.is_published;
  const held = !!course.admin_hold_at;
  const initial = (course.title || "?").charAt(0).toUpperCase();
  const category = getCategoryLabel(course.category);
  const state = held ? "held" : isLive ? "live" : "draft";

  return (
    <article className="vzm-cc" data-state={state}>
      <button type="button" onClick={handlers.onOpenBuilder} aria-label={`Editar o conteúdo de ${course.title}`} className="vzm-cc-cover">
        {course.thumbnail_url ? (
          <img src={course.thumbnail_url} alt="" loading="lazy" decoding="async" />
        ) : (
          <span className="vzm-cc-blank" aria-hidden>
            <span className="vzm-cc-initial">{initial}</span>
            <span className="vzm-cc-lines">{Array.from({ length: Math.min(Math.max(stats.modules, 1), 4) }, (_, i) => <i key={i} />)}</span>
          </span>
        )}
      </button>

      <div className="vzm-cc-body">
        <div className="vzm-cc-top">
          <span className="vzm-cc-state"><i aria-hidden />{held ? "Tirada do ar" : isLive ? "Publicada" : "Rascunho"}</span>
          {category && <span className="vzm-cc-cat">{category}</span>}
        </div>
        <h3 title={course.title} className="vzm-cc-title">{course.title}</h3>
        {held ? (
          <p className="vzm-cc-desc" data-alert="" title={course.admin_hold_reason ?? undefined}>
            A equipe tirou do ar{course.admin_hold_reason ? `: ${course.admin_hold_reason}` : "."} Fale com o suporte para voltar a publicar.
          </p>
        ) : (
          <p className="vzm-cc-desc">{course.description || "Sem descrição."}</p>
        )}

        <p className="vzm-cc-product" data-missing={productName ? undefined : ""}>
          <LinkIcon aria-hidden />
          <span className="truncate">{productName ?? "Sem produto vinculado"}</span>
        </p>

        <dl className="vzm-cc-stats">
          <div><dt>{stats.modules === 1 ? "Módulo" : "Módulos"}</dt><dd className="vp-num">{stats.modules}</dd></div>
          <div><dt>{stats.lessons === 1 ? "Aula" : "Aulas"}</dt><dd className="vp-num">{stats.lessons}</dd></div>
          <div><dt>{students === 1 ? "Aluno" : "Alunos"}</dt><dd className="vp-num">{students ?? "—"}</dd></div>
        </dl>

        <div className="vzm-cc-money">
          <span>Receita do produto vinculado</span>
          <Money value={revenue} className="vzm-cc-money-v" centsClassName="opacity-60" />
        </div>

        <div className="vzm-cc-foot">
          <button type="button" onClick={handlers.onOpenBuilder} className="vp-ghost">
            <Pencil className="h-4 w-4" />
            Editar conteúdo
          </button>
          <div className="ml-auto flex items-center gap-1">
            {isLive && (
              <>
                <button type="button" onClick={handlers.onCopyLink} className={cn(orb, copied && "text-primary")} title="Copiar link da área" aria-label={copied ? "Link copiado" : "Copiar link da área"}>
                  {copied ? <Check className="h-4 w-4" strokeWidth={2.6} /> : <Copy className="h-4 w-4" />}
                </button>
                <button type="button" onClick={handlers.onOpenPreview} className={orb} title="Ver como aluno" aria-label="Ver como aluno">
                  <ExternalLink className="h-4 w-4" />
                </button>
              </>
            )}
            <CourseActionsMenu title={course.title} isLive={isLive} held={held} handlers={handlers} />
          </div>
        </div>
      </div>
    </article>
  );
});
