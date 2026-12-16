/**
 * Emblema do topo: losango ORIGINAL inspirado na ideia do Pix (não é o logo do Banco Central).
 * Quatro peças de canto voam e se encaixam em sequência, as juntas acendem em ciano, trilhas de circuito
 * levam pulsos até o símbolo e, a cada ciclo, uma "transação" percorre o contorno e acende o núcleo.
 * Tudo é SVG + CSS (transform, opacity, stroke-dashoffset); o JS só faz a paralaxe do mouse e pausa
 * a animação fora da tela. Movimento reduzido: aparece montado e parado. Abaixo de 768px: versão simples.
 */
import { useEffect, useRef } from "react";

const PIECES = [
  { id: "t", d: "M140 110 L200 50 L260 110", dx: 0, dy: -90, r: -24 },
  { id: "r", d: "M290 140 L350 200 L290 260", dx: 90, dy: 0, r: 24 },
  { id: "b", d: "M260 290 L200 350 L140 290", dx: 0, dy: 90, r: -24 },
  { id: "l", d: "M110 260 L50 200 L110 140", dx: -90, dy: 0, r: 24 },
] as const;

/** Juntas entre as peças (meio de cada lado do losango). */
const JOINTS = [[275, 125], [275, 275], [125, 275], [125, 125]] as const;

/** Trilhas: de fora para dentro, terminando numa junta ou num vértice. */
const TRACES = [
  "M392 92 L308 92 L278 122",
  "M392 308 L308 308 L278 278",
  "M8 308 L92 308 L122 278",
  "M8 92 L92 92 L122 122",
  "M200 4 L200 30",
  "M200 396 L200 370",
] as const;

const PERIMETER = "M200 50 L350 200 L200 350 L50 200 Z";

export function Emblem() {
  const stage = useRef<HTMLDivElement>(null);

  // Paralaxe com o mouse (só com ponteiro fino, tela larga e sem movimento reduzido) e pausa fora da tela.
  useEffect(() => {
    const el = stage.current;
    if (!el) return undefined;
    const cleanups: Array<() => void> = [];

    if (typeof IntersectionObserver !== "undefined") {
      const io = new IntersectionObserver(([e]) => {
        if (e.isIntersecting) el.removeAttribute("data-paused");
        else el.setAttribute("data-paused", "");
      });
      io.observe(el);
      cleanups.push(() => io.disconnect());
    }

    const mq = (q: string) => window.matchMedia?.(q)?.matches ?? false;
    if (!mq("(pointer: fine)") || mq("(prefers-reduced-motion: reduce)") || !mq("(min-width: 768px)")) {
      return () => cleanups.forEach((fn) => fn());
    }

    let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
    const tick = () => {
      x += (tx - x) * 0.09;
      y += (ty - y) * 0.09;
      el.style.setProperty("--mx", x.toFixed(4));
      el.style.setProperty("--my", y.toFixed(4));
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.001 ? requestAnimationFrame(tick) : 0;
    };
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      tx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width * 0.9)));
      ty = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height * 0.9)));
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onLeave = () => { tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(tick); };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    cleanups.push(() => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(raf);
    });
    return () => cleanups.forEach((fn) => fn());
  }, []);

  return (
    <div ref={stage} className="vze" role="img" aria-label="Emblema da CoinPag: quatro peças se encaixando num losango">
      <div className="vze-grid" aria-hidden="true" />
      <div className="vze-glow" aria-hidden="true" />
      <div className="vze-tilt" aria-hidden="true">
        <svg className="vze-svg" viewBox="0 0 400 400" fill="none">
          <defs>
            <linearGradient id="vze-g" x1="50" y1="50" x2="350" y2="350" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#B8A6FF" />
              <stop offset="0.45" stopColor="#7C5CFF" />
              <stop offset="1" stopColor="#4B27E0" />
            </linearGradient>
            <linearGradient id="vze-edge" x1="50" y1="50" x2="350" y2="350" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#FFFFFF" stopOpacity=".85" />
              <stop offset="1" stopColor="#FFFFFF" stopOpacity=".15" />
            </linearGradient>
            <radialGradient id="vze-core" cx="200" cy="200" r="40" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#E9FCFF" />
              <stop offset="0.45" stopColor="#38E1FF" />
              <stop offset="1" stopColor="#38E1FF" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Órbita e anéis de fundo */}
          <g className="vze-orbit">
            <circle cx="200" cy="200" r="186" stroke="#7C5CFF" strokeOpacity=".22" strokeDasharray="2 10" />
            <circle cx="200" cy="200" r="170" stroke="#7C5CFF" strokeOpacity=".12" />
          </g>

          {/* Moldura externa com tracejado em marcha */}
          <path className="vze-frame" d="M200 20 L380 200 L200 380 L20 200 Z" pathLength={400} />

          {/* Trilhas de circuito */}
          <g className="vze-traces">
            {TRACES.map((d, i) => (
              <g key={d} style={{ ["--i" as string]: i }}>
                <path className="vze-trace" d={d} pathLength={100} />
                <circle className="vze-node" cx={d.split(" ")[0].slice(1)} cy={d.split(" ")[1]} r="3.5" />
                <path className="vze-data" d={d} pathLength={100} />
              </g>
            ))}
          </g>

          {/* Losango interno */}
          <g className="vze-inner">
            <path d="M200 132 L268 200 L200 268 L132 200 Z" stroke="#7C5CFF" strokeOpacity=".55" strokeDasharray="3 7" />
            <path d="M200 150 L250 200 L200 250 L150 200 Z" stroke="#38E1FF" strokeOpacity=".25" />
          </g>

          {/* Quatro peças */}
          {PIECES.map((p, i) => (
            <g
              key={p.id}
              className="vze-piece"
              style={{ ["--dx" as string]: `${p.dx}px`, ["--dy" as string]: `${p.dy}px`, ["--r" as string]: `${p.r}deg`, ["--i" as string]: i }}
            >
              <path d={p.d} stroke="#7C5CFF" strokeOpacity=".16" strokeWidth="58" strokeLinecap="round" strokeLinejoin="round" />
              <path d={p.d} stroke="url(#vze-g)" strokeWidth="32" strokeLinecap="round" strokeLinejoin="round" />
              <path d={p.d} stroke="url(#vze-edge)" strokeWidth="32" strokeLinecap="round" strokeLinejoin="round" strokeOpacity=".22" className="vze-sheen" />
              <path d={p.d} stroke="#0B0B14" strokeOpacity=".55" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 7" />
            </g>
          ))}

          {/* Pulso da transação percorrendo o contorno */}
          <path className="vze-run vze-run-trail" d={PERIMETER} pathLength={100} />
          <path className="vze-run" d={PERIMETER} pathLength={100} />

          {/* Juntas */}
          {JOINTS.map(([cx, cy], i) => (
            <g key={`${cx}-${cy}`} className="vze-joint" style={{ ["--i" as string]: i }}>
              <circle cx={cx} cy={cy} r="12" className="vze-ring" />
              <circle cx={cx} cy={cy} r="4" fill="#38E1FF" />
            </g>
          ))}

          {/* Núcleo */}
          <circle className="vze-shock" cx="200" cy="200" r="46" />
          <circle className="vze-shock vze-shock-2" cx="200" cy="200" r="46" />
          <g className="vze-core">
            <circle cx="200" cy="200" r="40" fill="url(#vze-core)" className="vze-flare" />
            <path d="M200 184 L216 200 L200 216 L184 200 Z" fill="#38E1FF" />
            <path d="M200 190 L210 200 L200 210 L190 200 Z" fill="#E9FCFF" />
          </g>
        </svg>
      </div>
    </div>
  );
}
