import { useId } from "react";

/**
 * A arte das peças, desenhada em código (SVG) na identidade CoinPag: placas escuras com moldura de metal,
 * o nome COINPAG e o valor da meta gravados; a primeira peça é o kit de pulseiras no estojo.
 * Cada metal tem a sua paleta. Uma peça criada no admin sem imagem usa a placa de aço com o próprio valor
 * (nunca a arte de outra peça).
 */
export type ArtMetal = "bracelet" | "bronze" | "silver" | "obsidian" | "violet" | "platinum" | "gold" | "steel";

/** Proporção do desenho (retrato 3:4). */
export const ART_VIEW = { w: 300, h: 400 } as const;

interface Palette {
  /** Moldura: claro, médio, escuro (degradê de metal). */
  frame: [string, string, string];
  /** Face da placa: topo e base. */
  face: [string, string];
  /** Letras gravadas: claro e escuro. */
  ink: [string, string];
  /** Filete de destaque. */
  accent: string;
}

const PALETTE: Record<Exclude<ArtMetal, "bracelet">, Palette> = {
  bronze: { frame: ["#E7B48A", "#A86B43", "#5A3520"], face: ["#1A1520", "#0D0B12"], ink: ["#F1C9A5", "#9A6440"], accent: "#C98B5E" },
  silver: { frame: ["#F4F6FA", "#A9B0BC", "#5C6370"], face: ["#16151F", "#0B0B12"], ink: ["#F3F5F9", "#8F97A4"], accent: "#C9CFD9" },
  obsidian: { frame: ["#3A3650", "#1D1A2B", "#0C0B13"], face: ["#14121F", "#08070D"], ink: ["#D9D0FF", "#7C5CFF"], accent: "#7C5CFF" },
  violet: { frame: ["#C9CED8", "#7E8592", "#3E434D"], face: ["#3A238F", "#140C38"], ink: ["#F1EDFF", "#A995FF"], accent: "#A995FF" },
  platinum: { frame: ["#FFFFFF", "#C7CDD6", "#7B828E"], face: ["#F1F3F7", "#BFC5D0"], ink: ["#2A2D38", "#14151C"], accent: "#7C5CFF" },
  gold: { frame: ["#FFE7A3", "#D2A33E", "#7A5512"], face: ["#17130B", "#0A0805"], ink: ["#FFE7A3", "#B98A2B"], accent: "#E8C25E" },
  steel: { frame: ["#D6DAE2", "#8A909C", "#454A55"], face: ["#16151F", "#0B0B12"], ink: ["#EEF0F5", "#8F97A4"], accent: "#7C5CFF" },
};

/** "100 MIL", "1 MILHÃO", "10 MILHÕES", "2,5 MILHÕES": o valor como vai gravado. */
export function engraved(value: number): { big: string; unit: string } {
  if (value >= 1_000_000) {
    const n = value / 1_000_000;
    const txt = n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
    return { big: txt, unit: n === 1 ? "MILHÃO" : "MILHÕES" };
  }
  if (value >= 1_000) return { big: (value / 1_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }), unit: "MIL" };
  return { big: value.toLocaleString("pt-BR"), unit: "REAIS" };
}

/** Um sinete de moeda, pequeno, para gravar na placa (neutro: a logo final entra depois). */
function Mark({ x, y, s, color }: { x: number; y: number; s: number; color: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke={color} strokeLinecap="round">
      <circle cx="27.5" cy="33" r="19" strokeWidth="5" />
      <path d="M35 25.5 A10.5 10.5 0 1 0 35 40.5" strokeWidth="5.5" />
    </g>
  );
}

function Plaque({ metal, value, roman, reference, uid }: { metal: Exclude<ArtMetal, "bracelet">; value: number; roman: string; reference: string; uid: string }) {
  const p = PALETTE[metal];
  const id = (k: string) => `${k}-${uid}`;
  const { big, unit } = engraved(value);
  const bigSize = big.length >= 4 ? 64 : big.length === 3 ? 84 : big.length === 2 ? 104 : 118;
  const light = metal === "platinum";
  const base = 136 + bigSize * 0.78;
  return (
    <>
      <defs>
        <linearGradient id={id("fr")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={p.frame[0]} />
          <stop offset=".45" stopColor={p.frame[1]} />
          <stop offset=".7" stopColor={p.frame[0]} stopOpacity=".85" />
          <stop offset="1" stopColor={p.frame[2]} />
        </linearGradient>
        <linearGradient id={id("fc")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.face[0]} />
          <stop offset="1" stopColor={p.face[1]} />
        </linearGradient>
        <radialGradient id={id("sh")} cx=".5" cy="0" r=".9">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity={light ? ".55" : ".10"} />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("ink")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.ink[0]} />
          <stop offset="1" stopColor={p.ink[1]} />
        </linearGradient>
        <linearGradient id={id("base")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2A2838" />
          <stop offset="1" stopColor="#0E0D15" />
        </linearGradient>
        <radialGradient id={id("floor")} cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#000" stopOpacity=".55" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Sombra no chão e a base */}
      <ellipse cx="150" cy="386" rx="128" ry="11" fill={`url(#${id("floor")})`} />
      <path d="M62 352 H238 L248 380 H52 Z" fill={`url(#${id("base")})`} />
      <path d="M62 352 H238" stroke="#FFFFFF" strokeOpacity=".14" strokeWidth="1.5" />

      {/* Moldura de metal */}
      <rect x="38" y="14" width="224" height="340" rx="12" fill={`url(#${id("fr")})`} />
      <rect x="38.75" y="14.75" width="222.5" height="338.5" rx="11.25" fill="none" stroke="#FFFFFF" strokeOpacity=".35" strokeWidth="1.5" />

      {/* Face */}
      <rect x="50" y="26" width="200" height="316" rx="6" fill={`url(#${id("fc")})`} />
      <rect x="50" y="26" width="200" height="316" rx="6" fill={`url(#${id("sh")})`} />
      <rect x="58" y="34" width="184" height="300" rx="3" fill="none" stroke={p.accent} strokeOpacity=".35" strokeWidth="1" />

      {/* Parafusos */}
      {[[46, 22], [254, 22], [46, 346], [254, 346]].map(([cx, cy]) => (
        <g key={`${cx}-${cy}`}>
          <circle cx={cx} cy={cy} r="3.4" fill={p.frame[2]} />
          <circle cx={cx - 0.8} cy={cy - 0.8} r="1.6" fill={p.frame[0]} opacity=".8" />
        </g>
      ))}

      {/* Marca e nome */}
      <Mark x={129} y={52} s={0.78} color={`url(#${id("ink")})`} />
      <text x="150" y="112" textAnchor="middle" fontFamily="Geist, system-ui, sans-serif" fontSize="14" fontWeight="600" letterSpacing="5.5" fill={`url(#${id("ink")})`}>COINPAG</text>
      <path d="M96 128 H204" stroke={p.accent} strokeOpacity=".55" strokeWidth="1" />

      {/* Valor */}
      <text x="150" y={base} textAnchor="middle" fontFamily="Geist, system-ui, sans-serif" fontSize={bigSize} fontWeight="600" letterSpacing="-3" fill={`url(#${id("ink")})`}>{big}</text>
      <text x="150" y={base + 32} textAnchor="middle" fontFamily="Geist, system-ui, sans-serif" fontSize="17" fontWeight="600" letterSpacing="6" fill={p.ink[0]} opacity=".92">{unit}</text>
      <text x="150" y={base + 52} textAnchor="middle" fontFamily="'Geist Mono', ui-monospace, monospace" fontSize="9" letterSpacing="2.4" fill={p.ink[0]} opacity={light ? 0.7 : 0.55}>EM FATURAMENTO</text>

      {/* Rodapé gravado */}
      <path d="M96 286 H204" stroke={p.accent} strokeOpacity=".4" strokeWidth="1" />
      <text x="150" y="308" textAnchor="middle" fontFamily="Geist, system-ui, sans-serif" fontSize="15" fontWeight="600" letterSpacing="3" fill={`url(#${id("ink")})`}>{roman}</text>
      <text x="150" y="323" textAnchor="middle" fontFamily="'Geist Mono', ui-monospace, monospace" fontSize="8" letterSpacing="1.8" fill={p.ink[0]} opacity={light ? 0.6 : 0.45}>{reference}</text>

      {/* Luz rasante na moldura */}
      <path d="M44 20 L120 20" stroke="#FFFFFF" strokeOpacity=".55" strokeWidth="1.2" strokeLinecap="round" />
    </>
  );
}

/** O kit da primeira peça: duas pulseiras (preta e violeta) com fecho gravado, sobre o estojo aberto. */
function Bracelets({ uid, reference }: { uid: string; reference: string }) {
  const id = (k: string) => `${k}-${uid}`;
  return (
    <>
      <defs>
        <linearGradient id={id("box")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#24212F" />
          <stop offset="1" stopColor="#0D0C13" />
        </linearGradient>
        <linearGradient id={id("lid")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1C1A26" />
          <stop offset="1" stopColor="#121019" />
        </linearGradient>
        <linearGradient id={id("vio")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#A995FF" />
          <stop offset=".5" stopColor="#6E4BFF" />
          <stop offset="1" stopColor="#2E1C8F" />
        </linearGradient>
        <linearGradient id={id("blk")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4A475A" />
          <stop offset=".5" stopColor="#1A1823" />
          <stop offset="1" stopColor="#08070C" />
        </linearGradient>
        <linearGradient id={id("clasp")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F4F6FA" />
          <stop offset=".5" stopColor="#9EA5B2" />
          <stop offset="1" stopColor="#555B67" />
        </linearGradient>
        <radialGradient id={id("floor")} cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#000" stopOpacity=".55" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("velvet")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2B2050" />
          <stop offset="1" stopColor="#140F2A" />
        </linearGradient>
      </defs>

      <ellipse cx="150" cy="386" rx="132" ry="11" fill={`url(#${id("floor")})`} />

      {/* Tampa do estojo, em pé atrás */}
      <rect x="34" y="52" width="232" height="196" rx="10" fill={`url(#${id("lid")})`} />
      <rect x="34.75" y="52.75" width="230.5" height="194.5" rx="9.25" fill="none" stroke="#FFFFFF" strokeOpacity=".1" strokeWidth="1.5" />
      <rect x="48" y="66" width="204" height="168" rx="5" fill={`url(#${id("velvet")})`} />
      <Mark x={131} y={92} s={0.7} color="#CFC4FF" />
      <text x="150" y="156" textAnchor="middle" fontFamily="Geist, system-ui, sans-serif" fontSize="13" fontWeight="600" letterSpacing="5" fill="#E7E1FF">COINPAG</text>
      <text x="150" y="176" textAnchor="middle" fontFamily="'Geist Mono', ui-monospace, monospace" fontSize="8.5" letterSpacing="2.2" fill="#E7E1FF" opacity=".5">10 MIL EM FATURAMENTO</text>

      {/* Caixa: almofada (onde as pulseiras deitam) e a frente com a plaquinha */}
      <path d="M30 246 H270 L270 268 H30 Z" fill="#191626" />
      <path d="M42 250 H258 L254 266 H46 Z" fill="#0B0A12" />
      <rect x="30" y="266" width="240" height="104" rx="6" fill={`url(#${id("box")})`} />
      <path d="M30 266.75 H270" stroke="#FFFFFF" strokeOpacity=".16" strokeWidth="1.5" />
      <rect x="116" y="306" width="68" height="20" rx="3" fill={`url(#${id("clasp")})`} />
      <text x="150" y="319.5" textAnchor="middle" fontFamily="'Geist Mono', ui-monospace, monospace" fontSize="7.5" fontWeight="600" letterSpacing="1.2" fill="#2A2E37">{reference}</text>

      {/* Pulseiras deitadas na almofada */}
      <g>
        <ellipse cx="110" cy="254" rx="60" ry="17" fill="none" stroke={`url(#${id("blk")})`} strokeWidth="12" />
        <ellipse cx="110" cy="250.5" rx="60" ry="17" fill="none" stroke="#FFFFFF" strokeOpacity=".14" strokeWidth="1.2" />
        <rect x="92" y="265" width="36" height="13" rx="3" fill={`url(#${id("clasp")})`} />
        <text x="110" y="274.2" textAnchor="middle" fontFamily="Geist, system-ui, sans-serif" fontSize="6.4" fontWeight="700" letterSpacing="1.3" fill="#2A2E37">COINPAG</text>
      </g>
      <g>
        <ellipse cx="190" cy="254" rx="60" ry="17" fill="none" stroke={`url(#${id("vio")})`} strokeWidth="12" />
        <ellipse cx="190" cy="250.5" rx="60" ry="17" fill="none" stroke="#FFFFFF" strokeOpacity=".25" strokeWidth="1.2" />
        <rect x="172" y="265" width="36" height="13" rx="3" fill={`url(#${id("clasp")})`} />
        <text x="190" y="274.2" textAnchor="middle" fontFamily="Geist, system-ui, sans-serif" fontSize="6.4" fontWeight="700" letterSpacing="1.3" fill="#2A2E37">COINPAG</text>
      </g>
    </>
  );
}

export function AwardArt({ metal, value, roman, reference, title, className, decorative = false }: {
  metal: ArtMetal; value: number; roman: string; reference: string; title: string; className?: string; decorative?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg
      viewBox={`0 0 ${ART_VIEW.w} ${ART_VIEW.h}`}
      className={className}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : title}
      focusable="false"
    >
      {metal === "bracelet" ? <Bracelets uid={uid} reference={reference} /> : <Plaque metal={metal} value={value} roman={roman} reference={reference} uid={uid} />}
    </svg>
  );
}
