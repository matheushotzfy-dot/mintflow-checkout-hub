import { AwardArt } from "./AwardArt";
import type { AwardItem } from "./awards-data";

/**
 * A peça: a imagem enviada pelo admin, quando existe; senão a arte desenhada em código no metal da peça
 * (com o valor da própria meta, nunca emprestada de outra). Toda peça aparece inteira e em cor, conquistada
 * ou não: o que falta para chegar nela fica no texto ao lado.
 */
export function PieceArt({ award, sealed, decorative = false, className }: { award: AwardItem; sealed: boolean; decorative?: boolean; className?: string }) {
  const name = sealed ? `${award.title}, a conquistar` : award.title;
  if (award.image) {
    return <img src={award.image} alt={decorative ? "" : name} decoding="async" draggable={false} className={className ?? "vzm-art"} data-custom="" />;
  }
  return <AwardArt metal={award.metal} value={award.value} roman={award.roman} reference={award.reference} title={name} decorative={decorative} className={className ?? "vzm-art"} />;
}
