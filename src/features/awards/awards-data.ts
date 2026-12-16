import { Award, Crown, Flame, Gem, Sparkles, Star, Trophy, type LucideIcon } from "lucide-react";
import type { ArtMetal } from "./AwardArt";

export interface AwardItem {
  id: string;
  value: number;
  label: string;
  tier: string;
  roman: string;
  title: string;
  description: string;
  /**
   * Imagem enviada pelo admin para a peça (só nesse caso). As peças que acompanham o app são desenhadas
   * em código (`AwardArt`), com o metal de `metal`.
   */
  image: string | null;
  /** Imagem enviada pelo admin (não é a arte que acompanha o app). */
  custom: boolean;
  /** Metal da arte desenhada. Peça criada no admin sem imagem usa "steel" com o próprio valor. */
  metal: ArtMetal;
  /** Cor de destaque da peça, como "H S% L%". */
  glow: string;
  rewards: string[];
  phrase: string;
  reference: string;
  icon: LucideIcon;
}

/** Destaque padrão (violeta da marca). */
export const BRAND_GLOW = "252 100% 68%";
const GLOW: Record<string, string> = {
  "100k": "26 52% 56%",
  "250k": "220 12% 78%",
  "5m": "200 18% 84%",
  "10m": "42 94% 58%",
};
export const glowFor = (id: string) => GLOW[id] ?? BRAND_GLOW;

const METAL: Record<string, ArtMetal> = {
  "10k": "bracelet", "100k": "bronze", "250k": "silver", "500k": "obsidian", "1m": "violet", "5m": "platinum", "10m": "gold",
};
export const metalFor = (id: string): ArtMetal => METAL[id] ?? "steel";

type Base = Omit<AwardItem, "glow" | "custom" | "metal" | "image">;

const BASE: Base[] = [
  { id: "10k", roman: "I", value: 10_000, label: "R$ 10K", tier: "Iniciante", title: "Kit Pulseiras CoinPag", description: "Duas pulseiras, uma preta e uma violeta, com fecho metálico gravado, entregues em estojo lacrado.", rewards: ["Pulseira preta", "Pulseira violeta"], phrase: "Toda jornada grande começa com a primeira venda.", reference: "CP-001", icon: Flame },
  { id: "100k", roman: "II", value: 100_000, label: "R$ 100K", tier: "Bronze", title: "Placa 100 MIL", description: "Moldura em bronze escovado sobre placa escura, com o nome CoinPag e o valor gravados.", rewards: ["Placa 100 MIL com base"], phrase: "O primeiro marco prova que o sistema funciona.", reference: "CP-100", icon: Award },
  { id: "250k", roman: "III", value: 250_000, label: "R$ 250K", tier: "Prata", title: "Placa 250 MIL", description: "Moldura prateada e face em obsidiana, com o valor gravado em metal.", rewards: ["Placa 250 MIL com base"], phrase: "Constância pesa mais que sorte.", reference: "CP-250", icon: Star },
  { id: "500k", roman: "IV", value: 500_000, label: "R$ 500K", tier: "Elite", title: "Placa 500 MIL", description: "Obsidiana com filete violeta, para operações que dominaram o seu mercado.", rewards: ["Placa 500 MIL", "Acesso ao grupo VIP"], phrase: "Meio milhão não acontece por acaso.", reference: "CP-500", icon: Crown },
  { id: "1m", roman: "V", value: 1_000_000, label: "R$ 1M", tier: "Milionário", title: "Placa 1 MILHÃO", description: "Metal escovado com face violeta, valor em baixo-relevo e série individual.", rewards: ["Placa 1 MILHÃO", "CoinPag Inner Circle"], phrase: "O primeiro milhão muda o jogo.", reference: "CP-1MM", icon: Gem },
  { id: "5m", roman: "VI", value: 5_000_000, label: "R$ 5M", tier: "Platina", title: "Placa 5 MILHÕES", description: "Platina polida, face clara acetinada e filete violeta. Reservada à elite da operação.", rewards: ["Placa em platina", "Encontro privado"], phrase: "Elite não é título. É hábito.", reference: "CP-5MM", icon: Sparkles },
  { id: "10m", roman: "VII", value: 10_000_000, label: "R$ 10M", tier: "Lenda", title: "Placa 10 MILHÕES", description: "Peça numerada em ouro 24K, assinada e registrada no Hall of Fame CoinPag.", rewards: ["Placa em ouro 24K", "Hall of Fame", "Premiação exclusiva"], phrase: "Lendas não morrem. Faturam.", reference: "CP-10M", icon: Trophy },
];

export const AWARDS: AwardItem[] = BASE.map((a) => ({ ...a, image: null, custom: false, metal: metalFor(a.id), glow: glowFor(a.id) }));

export const formatMoney = (value: number) => new Intl.NumberFormat("pt-BR", {
  style: "currency", currency: "BRL", maximumFractionDigits: 0,
}).format(value);
