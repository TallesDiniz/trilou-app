import React, { useId } from 'react';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
} from 'react-native-svg';

import type { BadgeId, BadgeTier } from '@/lib/badges';

export interface BadgeTierPalette {
  readonly bgStart: string;
  readonly bgEnd: string;
  readonly rimOuter: string;
  readonly rimInner: string;
  readonly primary: string;
  readonly secondary: string;
  readonly highlight: string;
  readonly shadow: string;
  readonly sparkle: string;
}

/**
 * Paletas evolutivas estilo GitHub Achievements:
 * cada nível transforma toda a medalha (Pedra -> Bronze -> Prata -> Ouro -> Platina Real).
 */
export const BADGE_TIER_PALETTES: Record<BadgeTier, BadgeTierPalette> = {
  0: {
    bgStart: '#3A4152',
    bgEnd: '#232836',
    rimOuter: '#5F6675',
    rimInner: '#474E5E',
    primary: '#9AA3B5',
    secondary: '#6F788A',
    highlight: '#C2C9D6',
    shadow: '#171B26',
    sparkle: '#7D8699',
  },
  1: {
    // Bronze / Cobre metálico
    bgStart: '#C87D4B',
    bgEnd: '#6E3818',
    rimOuter: '#E7A675',
    rimInner: '#8C4B23',
    primary: '#FFF3E6',
    secondary: '#F2C094',
    highlight: '#FFE6CC',
    shadow: '#4A230D',
    sparkle: '#FFD6A8',
  },
  2: {
    // Prata / Aço cromado
    bgStart: '#A6B6CC',
    bgEnd: '#46546B',
    rimOuter: '#E2EAF4',
    rimInner: '#6D7D96',
    primary: '#FFFFFF',
    secondary: '#CBD7E6',
    highlight: '#F0F6FF',
    shadow: '#2A3446',
    sparkle: '#E8F2FF',
  },
  3: {
    // Ouro radiante
    bgStart: '#F7C948',
    bgEnd: '#9E620A',
    rimOuter: '#FFF0A8',
    rimInner: '#C98312',
    primary: '#FFFDF5',
    secondary: '#FFE082',
    highlight: '#FFFFFF',
    shadow: '#5E3804',
    sparkle: '#FFF6C2',
  },
  4: {
    // Platina Real / Vinho-Ametista + Ouro (assinatura Trilou)
    bgStart: '#B8336A',
    bgEnd: '#2C1338',
    rimOuter: '#F2B53A',
    rimInner: '#E87EA8',
    primary: '#FFF9EC',
    secondary: '#F7C95B',
    highlight: '#FFFFFF',
    shadow: '#180921',
    sparkle: '#FFE48F',
  },
};

export interface BadgeArtworkProps {
  readonly badgeId: BadgeId;
  readonly tier: BadgeTier;
  readonly size?: number;
}

/**
 * Medalha vetorial ilustrada estilo GitHub Achievements.
 * Cada conquista possui arte exclusiva e evolui de cor e brilho conforme o nível (0..4).
 */
export function BadgeArtwork({
  badgeId,
  tier,
  size = 72,
}: BadgeArtworkProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const p = BADGE_TIER_PALETTES[tier];
  const bgGradId = `bg_${uid}`;
  const rimGradId = `rim_${uid}`;
  const glossGradId = `gloss_${uid}`;

  return (
    <Svg width={size} height={size} viewBox="0 0 96 96" accessible={false}>
      <Defs>
        <LinearGradient id={bgGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor={p.bgStart} />
          <Stop offset="100%" stopColor={p.bgEnd} />
        </LinearGradient>
        <LinearGradient id={rimGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor={p.rimOuter} />
          <Stop offset="100%" stopColor={p.rimInner} />
        </LinearGradient>
        <LinearGradient id={glossGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.32" />
          <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </LinearGradient>
      </Defs>

      {/* Halo externo em Ouro e Platina */}
      {tier >= 3 ? (
        <Circle
          cx="48"
          cy="48"
          r="46"
          fill="none"
          stroke={p.rimOuter}
          strokeWidth="1.5"
          strokeDasharray={tier === 4 ? '4 3' : '2 4'}
          opacity={0.75}
        />
      ) : null}

      {/* Aro metálico externo da medalha */}
      <Circle
        cx="48"
        cy="48"
        r="43"
        fill={`url(#${rimGradId})`}
        stroke={p.shadow}
        strokeWidth="1.5"
      />

      {/* Disco interno com gradiente do nível */}
      <Circle
        cx="48"
        cy="48"
        r="37"
        fill={`url(#${bgGradId})`}
        stroke={p.rimOuter}
        strokeWidth="1.2"
        strokeOpacity="0.6"
      />

      {/* Reflexo superior sutil (efeito medalha esmaltada) */}
      <Path
        d="M16 40 C20 20 34 12 48 12 C62 12 76 20 80 40 C68 33 58 31 48 31 C38 31 28 33 16 40 Z"
        fill={`url(#${glossGradId})`}
      />

      {/* Estrelinhas / brilhos nos níveis mais altos */}
      {tier >= 2 ? (
        <G opacity={tier === 4 ? 0.95 : 0.75}>
          <Path
            d="M23 25 L24.5 28.5 L28 30 L24.5 31.5 L23 35 L21.5 31.5 L18 30 L21.5 28.5 Z"
            fill={p.sparkle}
          />
          <Circle cx="74" cy="27" r="2.2" fill={p.sparkle} />
        </G>
      ) : null}
      {tier >= 3 ? (
        <G opacity={0.9}>
          <Path
            d="M73 61 L74.2 63.8 L77 65 L74.2 66.2 L73 69 L71.8 66.2 L69 65 L71.8 63.8 Z"
            fill={p.sparkle}
          />
          <Circle cx="22" cy="65" r="2" fill={p.sparkle} />
        </G>
      ) : null}

      {/* Arte exclusiva por conquista */}
      {badgeId === 'leitor_folego' ? (
        <G>
          {/* Sombra do livro aberto */}
          <Path
            d="M22 62 C30 58 41 59 48 64 C55 59 66 58 74 62 L74 66 C65 62 55 63 48 68 C41 63 31 62 22 66 Z"
            fill={p.shadow}
            opacity="0.45"
          />
          {/* Página esquerda */}
          <Path
            d="M23 34 C31 31 41 33 48 38 L48 63 C41 58 31 56 23 59 Z"
            fill={p.primary}
            stroke={p.shadow}
            strokeWidth="1.4"
          />
          {/* Página direita */}
          <Path
            d="M73 34 C65 31 55 33 48 38 L48 63 C55 58 65 56 73 59 Z"
            fill={p.secondary}
            stroke={p.shadow}
            strokeWidth="1.4"
          />
          {/* Linhas de texto nas páginas */}
          <Line x1="28" y1="41" x2="42" y2="43" stroke={p.bgEnd} strokeWidth="2" strokeLinecap="round" opacity="0.6" />
          <Line x1="28" y1="47" x2="42" y2="49" stroke={p.bgEnd} strokeWidth="2" strokeLinecap="round" opacity="0.6" />
          <Line x1="28" y1="53" x2="39" y2="54.5" stroke={p.bgEnd} strokeWidth="2" strokeLinecap="round" opacity="0.6" />
          <Line x1="54" y1="43" x2="68" y2="41" stroke={p.bgEnd} strokeWidth="2" strokeLinecap="round" opacity="0.55" />
          <Line x1="54" y1="49" x2="68" y2="47" stroke={p.bgEnd} strokeWidth="2" strokeLinecap="round" opacity="0.55" />
          {/* Fita marcadora */}
          <Path
            d="M55 34 L61 33 L61 52 L58 49 L55 52 Z"
            fill={p.rimOuter}
            stroke={p.shadow}
            strokeWidth="1"
          />
          {/* Chama de fôlego / inspiração acima do livro */}
          <Path
            d="M48 18 C52 24 54 27 52 32 C50 35 46 35 44 32 C42 27 44 24 48 18 Z"
            fill={p.sparkle}
            stroke={p.shadow}
            strokeWidth="1"
          />
        </G>
      ) : badgeId === 'maratonista_livros' ? (
        <G>
          {/* Pilha de 3 livros encadernados */}
          <Rect x="24" y="55" width="48" height="12" rx="3" fill={p.secondary} stroke={p.shadow} strokeWidth="1.4" />
          <Rect x="29" y="58" width="6" height="6" rx="1" fill={p.bgEnd} opacity="0.45" />
          <Rect x="39" y="59.5" width="26" height="3" rx="1.5" fill={p.primary} />

          <Rect x="28" y="42" width="44" height="12" rx="3" fill={p.primary} stroke={p.shadow} strokeWidth="1.4" />
          <Rect x="33" y="45" width="5" height="6" rx="1" fill={p.rimInner} />
          <Rect x="42" y="46.5" width="22" height="3" rx="1.5" fill={p.bgEnd} opacity="0.55" />

          <Rect x="25" y="29" width="42" height="12" rx="3" fill={p.secondary} stroke={p.shadow} strokeWidth="1.4" />
          <Rect x="30" y="32" width="5" height="6" rx="1" fill={p.bgEnd} opacity="0.45" />
          <Rect x="39" y="33.5" width="20" height="3" rx="1.5" fill={p.primary} />

          {/* Coroa de louro / estrela no topo da pilha */}
          <Polygon
            points="48,16 50.8,21.8 57.2,22.6 52.5,27 53.7,33.2 48,30.2 42.3,33.2 43.5,27 38.8,22.6 45.2,21.8"
            fill={p.sparkle}
            stroke={p.shadow}
            strokeWidth="1.2"
          />
        </G>
      ) : badgeId === 'cinefilo_ano' ? (
        <G>
          {/* Claquete de cinema */}
          <Rect x="24" y="38" width="48" height="30" rx="5" fill={p.primary} stroke={p.shadow} strokeWidth="1.5" />
          {/* Barra superior inclinada da claquete */}
          <Path
            d="M23 36 L70 26 L72 34 L25 44 Z"
            fill={p.secondary}
            stroke={p.shadow}
            strokeWidth="1.4"
          />
          <Path d="M32 34 L38 32.7 L35 41.8 L29 43.1 Z" fill={p.bgEnd} />
          <Path d="M46 31 L52 29.7 L49 38.8 L43 40.1 Z" fill={p.bgEnd} />
          <Path d="M60 28 L66 26.7 L63 35.8 L57 37.1 Z" fill={p.bgEnd} />
          {/* Botão Play / Estrela central */}
          <Circle cx="48" cy="54" r="10" fill={p.bgEnd} opacity="0.88" />
          <Polygon points="45,49 55,54 45,59" fill={p.sparkle} />
        </G>
      ) : badgeId === 'zera_jogos' ? (
        <G>
          {/* Corpo do controle gamer */}
          <Path
            d="M28 40 H68 C74 40 78 46 77 54 L74 64 C73 68 68 70 64 67 L57 61 H39 L32 67 C28 70 23 68 22 64 L19 54 C18 46 22 40 28 40 Z"
            fill={p.primary}
            stroke={p.shadow}
            strokeWidth="1.6"
          />
          {/* D-pad esquerdo */}
          <Rect x="29" y="49" width="12" height="4" rx="1.5" fill={p.bgEnd} />
          <Rect x="33" y="45" width="4" height="12" rx="1.5" fill={p.bgEnd} />
          {/* Botões direitos */}
          <Circle cx="61" cy="47" r="2.8" fill={p.rimInner} />
          <Circle cx="67" cy="52" r="2.8" fill={p.bgEnd} />
          <Circle cx="55" cy="52" r="2.8" fill={p.bgEnd} />
          <Circle cx="61" cy="57" r="2.8" fill={p.rimOuter} />
          {/* Coroa de campeão flutuando acima */}
          <Path
            d="M36 34 L39 23 L45 29 L48 21 L51 29 L57 23 L60 34 Z"
            fill={p.sparkle}
            stroke={p.shadow}
            strokeWidth="1.2"
          />
        </G>
      ) : badgeId === 'devora_series' ? (
        <G>
          {/* Antenas da TV estilizada */}
          <Line x1="48" y1="32" x2="36" y2="21" stroke={p.secondary} strokeWidth="2.5" strokeLinecap="round" />
          <Line x1="48" y1="32" x2="60" y2="21" stroke={p.secondary} strokeWidth="2.5" strokeLinecap="round" />
          <Circle cx="36" cy="21" r="2.5" fill={p.sparkle} />
          <Circle cx="60" cy="21" r="2.5" fill={p.sparkle} />
          {/* Moldura da TV */}
          <Rect x="22" y="32" width="52" height="36" rx="8" fill={p.primary} stroke={p.shadow} strokeWidth="1.6" />
          {/* Tela interna */}
          <Rect x="28" y="38" width="34" height="24" rx="4" fill={p.bgEnd} />
          {/* Símbolo de maratona (Play duplo) */}
          <Polygon points="37,45 45,50 37,55" fill={p.sparkle} />
          <Polygon points="46,45 54,50 46,55" fill={p.secondary} />
          {/* Controles laterais */}
          <Circle cx="67.5" cy="44" r="2.4" fill={p.rimInner} />
          <Circle cx="67.5" cy="52" r="2.4" fill={p.bgEnd} />
          <Rect x="65" y="58" width="5" height="2.5" rx="1" fill={p.bgEnd} />
        </G>
      ) : (
        <G>
          {/* Explorador Cultural: Bússola náutica ornamental */}
          <Circle cx="48" cy="48" r="24" fill={p.primary} stroke={p.shadow} strokeWidth="1.6" />
          <Circle cx="48" cy="48" r="19" fill={p.bgEnd} opacity="0.9" />
          {/* Pontos cardeais */}
          <Line x1="48" y1="25" x2="48" y2="30" stroke={p.sparkle} strokeWidth="2" strokeLinecap="round" />
          <Line x1="48" y1="66" x2="48" y2="71" stroke={p.secondary} strokeWidth="2" strokeLinecap="round" />
          <Line x1="25" y1="48" x2="30" y2="48" stroke={p.secondary} strokeWidth="2" strokeLinecap="round" />
          <Line x1="66" y1="48" x2="71" y2="48" stroke={p.secondary} strokeWidth="2" strokeLinecap="round" />
          {/* Rosa dos ventos / agulha */}
          <Polygon points="48,31 53,48 48,45 43,48" fill={p.sparkle} />
          <Polygon points="48,65 53,48 48,51 43,48" fill={p.secondary} />
          <Polygon points="33,48 48,44 48,52" fill={p.rimOuter} opacity="0.8" />
          <Polygon points="63,48 48,44 48,52" fill={p.rimInner} opacity="0.8" />
          <Circle cx="48" cy="48" r="3.5" fill={p.highlight} stroke={p.shadow} strokeWidth="1.2" />
        </G>
      )}

      {/* Coroa/laço de nível no topo para Platina */}
      {tier === 4 ? (
        <G>
          <Circle cx="48" cy="9" r="4" fill={p.rimOuter} stroke={p.shadow} strokeWidth="1" />
          <Circle cx="48" cy="9" r="1.6" fill="#FFFFFF" />
        </G>
      ) : null}
    </Svg>
  );
}
