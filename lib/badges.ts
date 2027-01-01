import type { DataPrecisao, ItemTipo, ItemUnidade } from './library-schemas';
import type { StatusKey } from './theme-tokens';

export type BadgeId =
  | 'leitor_folego'
  | 'maratonista_livros'
  | 'cinefilo_ano'
  | 'zera_jogos'
  | 'devora_series'
  | 'explorador_cultural';

export type BadgeTier = 0 | 1 | 2 | 3 | 4;

export type BadgeIconName =
  | 'BookOpen'
  | 'Library'
  | 'Film'
  | 'Gamepad2'
  | 'Tv'
  | 'Compass';

export interface BadgeSourceEntry {
  readonly itemId: string;
  readonly tipo: ItemTipo;
  readonly status: StatusKey;
  readonly total?: number | null;
  readonly unidade?: ItemUnidade | null;
  readonly fim?: string | null;
  readonly fimPrecisao?: DataPrecisao | null;
}

export interface BadgeEvaluation {
  readonly id: BadgeId;
  readonly name: string;
  readonly iconName: BadgeIconName;
  readonly description: string;
  readonly ruleSummary: string;
  readonly unitLabel: string;
  readonly tiers: readonly [number, number, number, number];
  readonly currentValue: number;
  readonly tier: BadgeTier;
  readonly tierLabel: string;
  readonly unlocked: boolean;
  readonly nextThreshold: number | null;
  readonly progressPercent: number;
}

export interface BadgesSummary {
  readonly year: number;
  readonly badges: readonly BadgeEvaluation[];
  readonly unlockedCount: number;
  readonly totalCount: number;
}

export const BADGE_TIER_LABELS: Record<BadgeTier, string> = {
  0: 'Bloqueado',
  1: 'Bronze',
  2: 'Prata',
  3: 'Ouro',
  4: 'Platina',
};

const ISO_YEAR_REGEX = /^(\d{4})-\d{2}-\d{2}/;

/**
 * Extrai o ano de conclusão respeitando `fim_precisao`:
 * itens com precisão `desconhecida` ou sem data válida ficam fora das metas anuais.
 */
export function extractCompletionYear(
  fim: string | null | undefined,
  fimPrecisao: DataPrecisao | null | undefined
): number | null {
  if (!fim || !fimPrecisao || fimPrecisao === 'desconhecida') {
    return null;
  }
  const match = ISO_YEAR_REGEX.exec(fim.trim());
  if (!match?.[1]) return null;
  const year = Number(match[1]);
  return Number.isInteger(year) && year >= 1900 && year <= 2200 ? year : null;
}

function resolveTier(
  value: number,
  tiers: readonly [number, number, number, number]
): {
  readonly tier: BadgeTier;
  readonly nextThreshold: number | null;
  readonly progressPercent: number;
} {
  let tier: BadgeTier = 0;
  for (let i = 0; i < tiers.length; i += 1) {
    if (value >= tiers[i]!) {
      tier = (i + 1) as BadgeTier;
    }
  }

  if (tier === 4) {
    return { tier: 4, nextThreshold: null, progressPercent: 100 };
  }

  const nextThreshold = tiers[tier]!;
  const prevThreshold = tier === 0 ? 0 : tiers[tier - 1]!;
  const span = Math.max(1, nextThreshold - prevThreshold);
  const ratio = Math.max(0, Math.min(1, (value - prevThreshold) / span));

  return {
    tier,
    nextThreshold,
    progressPercent: Math.round(ratio * 100),
  };
}

/**
 * Conta obras únicas (`itemId`) concluídas no ano informado, respeitando `fim_precisao`
 * e evitando dupla contagem de ciclos de releitura/reassistência no mesmo ano.
 */
export function countAnnualCompletedWorks(
  entries: readonly BadgeSourceEntry[],
  year: number
): number {
  const uniqueItems = new Set<string>();
  for (const entry of entries) {
    if (entry.status !== 'concluido') continue;
    if (extractCompletionYear(entry.fim, entry.fimPrecisao) !== year) continue;
    uniqueItems.add(entry.itemId);
  }
  return uniqueItems.size;
}

/**
 * Calcula de forma pura e determinística todas as conquistas evolutivas do Trilou.
 *
 * Regras explícitas de contagem:
 * - Apenas jornadas com `status === 'concluido'` entram na contagem.
 * - Deduplicação por `itemId`: múltiplos ciclos (`numero_ciclo`) da mesma obra
 *   não contam em dobro nos marcos.
 * - Conquistas anuais consideram apenas obras com `fim` válido e `fimPrecisao !== 'desconhecida'`.
 */
export function computeUserBadges(
  entries: readonly BadgeSourceEntry[],
  referenceYear: number = new Date().getFullYear()
): BadgesSummary {
  const completedEntries = entries.filter((e) => e.status === 'concluido');

  // 1. Leitor de Fôlego: maior livro concluído (páginas) entre obras únicas
  let maxBookPages = 0;
  const seenBooks = new Set<string>();
  for (const entry of completedEntries) {
    if (entry.tipo !== 'livro' || entry.unidade !== 'paginas') continue;
    if (typeof entry.total !== 'number' || entry.total <= 0) continue;
    if (seenBooks.has(entry.itemId)) {
      // Mesmo itemId em ciclos diferentes não soma; apenas garante o maior valor
      if (entry.total > maxBookPages) maxBookPages = entry.total;
      continue;
    }
    seenBooks.add(entry.itemId);
    if (entry.total > maxBookPages) {
      maxBookPages = entry.total;
    }
  }

  // 2–5. Metas anuais por tipo de mídia (obras únicas concluídas em referenceYear)
  const annualBooks = new Set<string>();
  const annualMovies = new Set<string>();
  const annualGames = new Set<string>();
  const annualSeries = new Set<string>();

  // 6. Explorador Cultural: tipos distintos concluídos no acervo total
  const distinctTypes = new Set<ItemTipo>();

  for (const entry of completedEntries) {
    distinctTypes.add(entry.tipo);
    if (extractCompletionYear(entry.fim, entry.fimPrecisao) !== referenceYear) {
      continue;
    }
    if (entry.tipo === 'livro') annualBooks.add(entry.itemId);
    else if (entry.tipo === 'filme') annualMovies.add(entry.itemId);
    else if (entry.tipo === 'jogo') annualGames.add(entry.itemId);
    else if (entry.tipo === 'serie') annualSeries.add(entry.itemId);
  }

  const definitions: {
    readonly id: BadgeId;
    readonly name: string;
    readonly iconName: BadgeIconName;
    readonly description: string;
    readonly ruleSummary: string;
    readonly unitLabel: string;
    readonly tiers: readonly [number, number, number, number];
    readonly currentValue: number;
  }[] = [
    {
      id: 'leitor_folego',
      name: 'Leitor de Fôlego',
      iconName: 'BookOpen',
      description: 'Conclua livros cada vez mais extensos em páginas.',
      ruleSummary:
        'Considera a maior contagem de páginas entre livros concluídos.',
      unitLabel: 'páginas',
      tiers: [100, 500, 700, 1000],
      currentValue: maxBookPages,
    },
    {
      id: 'maratonista_livros',
      name: 'Maratonista de Livros',
      iconName: 'Library',
      description: `Conclua livros distintos ao longo de ${referenceYear}.`,
      ruleSummary: `Conta livros únicos concluídos em ${referenceYear} com data informada (sem duplicar releituras).`,
      unitLabel: 'livros no ano',
      tiers: [1, 5, 10, 20],
      currentValue: annualBooks.size,
    },
    {
      id: 'cinefilo_ano',
      name: 'Cinéfilo do Ano',
      iconName: 'Film',
      description: `Assista a filmes distintos ao longo de ${referenceYear}.`,
      ruleSummary: `Conta filmes únicos concluídos em ${referenceYear} com data informada.`,
      unitLabel: 'filmes no ano',
      tiers: [1, 5, 10, 25],
      currentValue: annualMovies.size,
    },
    {
      id: 'zera_jogos',
      name: 'Zera-Jogos',
      iconName: 'Gamepad2',
      description: `Conclua jogos distintos ao longo de ${referenceYear}.`,
      ruleSummary: `Conta jogos únicos concluídos em ${referenceYear} com data informada.`,
      unitLabel: 'jogos no ano',
      tiers: [1, 5, 10, 20],
      currentValue: annualGames.size,
    },
    {
      id: 'devora_series',
      name: 'Devora-Séries',
      iconName: 'Tv',
      description: `Conclua séries distintas ao longo de ${referenceYear}.`,
      ruleSummary: `Conta séries únicas concluídas em ${referenceYear} com data informada.`,
      unitLabel: 'séries no ano',
      tiers: [1, 3, 6, 12],
      currentValue: annualSeries.size,
    },
    {
      id: 'explorador_cultural',
      name: 'Explorador Cultural',
      iconName: 'Compass',
      description: 'Conclua obras em diferentes formatos (livros, filmes, séries, jogos e cursos).',
      ruleSummary:
        'Conta quantos tipos distintos de mídia possuem ao menos 1 obra concluída no acervo.',
      unitLabel: 'tipos de mídia',
      tiers: [2, 3, 4, 5],
      currentValue: distinctTypes.size,
    },
  ];

  const badges: BadgeEvaluation[] = definitions.map((def) => {
    const resolved = resolveTier(def.currentValue, def.tiers);
    return {
      ...def,
      tier: resolved.tier,
      tierLabel: BADGE_TIER_LABELS[resolved.tier],
      unlocked: resolved.tier > 0,
      nextThreshold: resolved.nextThreshold,
      progressPercent: resolved.progressPercent,
    };
  });

  return {
    year: referenceYear,
    badges,
    unlockedCount: badges.filter((b) => b.unlocked).length,
    totalCount: badges.length,
  };
}
