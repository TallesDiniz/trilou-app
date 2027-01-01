import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  BarChart3,
  Check,
  Library,
  Plus,
  RefreshCw,
  Share2,
  Sparkles,
  Star,
  X,
} from 'lucide-react-native';

import { SkeletonShimmer } from '@/components/MotionPrimitives';
import { RewindModal } from '@/components/RewindModal';
import { SummaryCoverCard } from '@/components/SummaryCoverCard';
import { SummaryPeriodPicker } from '@/components/SummaryPeriodPicker';
import { ThemeToggleButton } from '@/components/ThemeToggleButton';
import { useOptionalAuth } from '@/lib/auth';
import { fetchUserLibrary, subscribeLibraryChanged } from '@/lib/library';
import { ITEM_TIPO_MAP, type LibraryEntry } from '@/lib/library-schemas';
import {
  DESKTOP_MAX_WIDTH_CLASS,
  chunkIntoColumns,
  useResponsiveLayout,
} from '@/lib/responsive';
import {
  buildRewindData,
  buildSummaryShareText,
  computePeriodVolumeStats,
  shareRewindText,
} from '@/lib/rewind';
import {
  SUMMARY_MIN_OFFSET,
  SUMMARY_STATUS_FILTER_OPTIONS,
  buildPeriodSummary,
  formatRatingPtBr,
  formatShortDayMonthPtBr,
  formatTypeCountsLine,
  summaryPeriodQuerySchema,
  type SummaryGranularity,
  type SummaryStatusFilter,
} from '@/lib/summary';
import { useTheme } from '@/lib/theme';
import { STATUS_TOKENS } from '@/lib/theme-tokens';

const SKELETON_ROW_INDICES = [0, 1] as const;

function getEmptyPeriodHint(granularity: SummaryGranularity): string {
  if (granularity === 'semana') {
    return 'Quando você concluir ou desistir de itens nesta semana, as capas, contagens e notas aparecerão aqui.';
  }
  if (granularity === 'mes') {
    return 'Quando você concluir ou desistir de itens neste mês, as capas, contagens e notas aparecerão aqui.';
  }
  return 'Quando você concluir ou desistir de itens neste ano, as capas, contagens e notas aparecerão aqui.';
}

export default function ResumoScreen() {
  const insets = useSafeAreaInsets();
  const { isDark, colors, brand } = useTheme();
  const { isDesktop, summaryColumns } = useResponsiveLayout();
  const auth = useOptionalAuth();
  const userId = auth?.user?.id ?? null;

  const [queryState, setQueryState] = useState<{
    readonly granularity: SummaryGranularity;
    readonly offset: number;
    readonly statusFilter: SummaryStatusFilter;
  }>({
    granularity: 'mes',
    offset: 0,
    statusFilter: 'todos',
  });

  const [summaryState, setSummaryState] = useState<{
    readonly ownerId: string | null;
    readonly entries: LibraryEntry[];
    readonly error: string | null;
  }>({
    ownerId: null,
    entries: [],
    error: null,
  });
  const [loadedForKey, setLoadedForKey] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [rewindOpen, setRewindOpen] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [sharingSummary, setSharingSummary] = useState(false);

  const requestIdRef = useRef(0);
  const loadKey = userId ? `${userId}:${reloadNonce}` : null;
  const hasOwnerData = Boolean(userId && summaryState.ownerId === userId);
  const isLoading = Boolean(loadKey && loadedForKey !== loadKey && !hasOwnerData);

  useEffect(() => {
    return subscribeLibraryChanged(() => {
      setReloadNonce((prev) => prev + 1);
    });
  }, []);

  useEffect(() => {
    const requestId = ++requestIdRef.current;

    if (!userId || !loadKey) {
      void Promise.resolve().then(() => {
        if (requestId !== requestIdRef.current) return;
        setSummaryState({ ownerId: null, entries: [], error: null });
        setLoadedForKey(null);
      });
      return;
    }

    void fetchUserLibrary(userId, {
      statuses: ['concluido', 'desistido'],
      includeProgress: false,
    })
      .then((result) => {
        if (requestId !== requestIdRef.current) return;
        if (!result.ok) {
          setSummaryState({
            ownerId: userId,
            entries: [],
            error:
              result.error ??
              'Verifique sua conexão com a internet e tente novamente.',
          });
          setLoadedForKey(loadKey);
          return;
        }
        setSummaryState({
          ownerId: userId,
          entries: result.entries,
          error: null,
        });
        setLoadedForKey(loadKey);
      })
      .catch(() => {
        if (requestId !== requestIdRef.current) return;
        setSummaryState({
          ownerId: userId,
          entries: [],
          error: 'Verifique sua conexão com a internet e tente novamente.',
        });
        setLoadedForKey(loadKey);
      });
  }, [userId, loadKey]);

  const ownerEntries = useMemo(() => {
    if (!userId || summaryState.ownerId !== userId) return [];
    return summaryState.entries;
  }, [userId, summaryState]);

  const errorMessage =
    userId && summaryState.ownerId === userId ? summaryState.error : null;

  const validatedQuery = useMemo(() => {
    const parsed = summaryPeriodQuerySchema.safeParse(queryState);
    return parsed.success
      ? parsed.data
      : {
          granularity: 'mes' as const,
          offset: 0,
          statusFilter: 'todos' as const,
        };
  }, [queryState]);

  const summary = useMemo(
    () =>
      buildPeriodSummary(
        ownerEntries,
        validatedQuery.granularity,
        validatedQuery.offset
      ),
    [ownerEntries, validatedQuery.granularity, validatedQuery.offset]
  );

  const volumeStats = useMemo(
    () => computePeriodVolumeStats(summary.completedEntries),
    [summary.completedEntries]
  );

  const rewindData = useMemo(
    () =>
      validatedQuery.granularity !== 'semana' && summary.completedCount > 0
        ? buildRewindData(ownerEntries, {
            granularity: validatedQuery.granularity,
            offset: validatedQuery.offset,
          })
        : null,
    [
      ownerEntries,
      validatedQuery.granularity,
      validatedQuery.offset,
      summary.completedCount,
    ]
  );

  const handleShareSummary = useCallback(async () => {
    if (sharingSummary) return;
    setShareFeedback(null);
    setShareError(null);
    setSharingSummary(true);
    try {
      const text = buildSummaryShareText(summary, volumeStats);
      const res = await shareRewindText(
        `Resumo Trilou — ${summary.window.label}`,
        text
      );
      if (!res.ok) {
        if (res.error) setShareError(res.error);
        return;
      }
      setShareFeedback(
        res.mode === 'copied'
          ? 'Resumo copiado para a área de transferência.'
          : 'Resumo pronto para compartilhar.'
      );
    } finally {
      setSharingSummary(false);
    }
  }, [sharingSummary, summary, volumeStats]);

  const handleSelectGranularity = useCallback((next: SummaryGranularity) => {
    setShareFeedback(null);
    setShareError(null);
    setQueryState({
      granularity: next,
      offset: 0,
      statusFilter: 'todos',
    });
  }, []);

  const handlePreviousPeriod = useCallback(() => {
    setShareFeedback(null);
    setShareError(null);
    setQueryState((prev) => {
      const nextOffset = Math.max(SUMMARY_MIN_OFFSET, prev.offset - 1);
      return { ...prev, offset: nextOffset, statusFilter: 'todos' };
    });
  }, []);

  const handleNextPeriod = useCallback(() => {
    setShareFeedback(null);
    setShareError(null);
    setQueryState((prev) => {
      const nextOffset = Math.min(0, prev.offset + 1);
      return { ...prev, offset: nextOffset, statusFilter: 'todos' };
    });
  }, []);

  const handleJumpToMonth = useCallback((year: number, month: number) => {
    const now = new Date();
    const targetOffset =
      (year - now.getFullYear()) * 12 + (month - 1 - now.getMonth());
    if (targetOffset > 0 || targetOffset < SUMMARY_MIN_OFFSET) {
      return;
    }
    setShareFeedback(null);
    setShareError(null);
    setQueryState({
      granularity: 'mes',
      offset: targetOffset,
      statusFilter: 'todos',
    });
  }, []);

  const handleResetToCurrent = useCallback(() => {
    setShareFeedback(null);
    setShareError(null);
    setQueryState((prev) => ({ ...prev, offset: 0, statusFilter: 'todos' }));
  }, []);

  const handleSelectStatusFilter = useCallback(
    (statusFilter: SummaryStatusFilter) => {
      setQueryState((prev) => ({ ...prev, statusFilter }));
    },
    []
  );

  const handleRetry = useCallback(() => {
    setSummaryState({ ownerId: null, entries: [], error: null });
    setLoadedForKey(null);
    setReloadNonce((prev) => prev + 1);
  }, []);

  const handleOpenDetail = useCallback((jornadaId: string) => {
    router.push({
      pathname: '/jornada/[id]',
      params: { id: jornadaId },
    });
  }, []);

  const showStatusFilterChips =
    validatedQuery.granularity !== 'semana' &&
    summary.completedCount > 0 &&
    summary.droppedCount > 0;

  const effectiveStatusFilter: SummaryStatusFilter = showStatusFilterChips
    ? validatedQuery.statusFilter
    : 'todos';

  const visibleMuralEntries = useMemo(() => {
    if (effectiveStatusFilter === 'concluido') {
      return summary.completedEntries;
    }
    if (effectiveStatusFilter === 'desistido') {
      return summary.droppedEntries;
    }
    return summary.entries;
  }, [effectiveStatusFilter, summary]);

  const muralRows = useMemo(
    () => chunkIntoColumns(visibleMuralEntries, summaryColumns),
    [visibleMuralEntries, summaryColumns]
  );
  const weekCompletedRows = useMemo(
    () => chunkIntoColumns(summary.completedEntries, summaryColumns),
    [summary.completedEntries, summaryColumns]
  );
  const weekDroppedRows = useMemo(
    () => chunkIntoColumns(summary.droppedEntries, summaryColumns),
    [summary.droppedEntries, summaryColumns]
  );
  const skeletonCols = useMemo(
    () => Array.from({ length: summaryColumns }, (_, idx) => idx),
    [summaryColumns]
  );
  const containerMaxWidth = isDesktop
    ? DESKTOP_MAX_WIDTH_CLASS.grid
    : DESKTOP_MAX_WIDTH_CLASS.reading;

  const maxMonthlyCount = useMemo(
    () =>
      summary.monthlyBuckets.reduce(
        (max, bucket) => Math.max(max, bucket.count),
        0
      ),
    [summary.monthlyBuckets]
  );

  const starStrokeColor = isDark ? brand.amber : brand.navy;
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonthIndex = now.getMonth();

  return (
    <View className="flex-1 bg-background">
      {/* Cabeçalho editorial */}
      <View
        className="border-b border-border bg-surface"
        style={{ paddingTop: insets.top }}
      >
        <View
          className={`mx-auto w-full ${containerMaxWidth} flex-row items-center justify-between gap-3 px-4 pb-3 pt-4`}
        >
          <Text
            accessibilityRole="header"
            className="font-headline text-headline-lg text-text-primary"
          >
            Resumo
          </Text>
          <ThemeToggleButton compact />
        </View>
      </View>

      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName={`mx-auto w-full ${containerMaxWidth} flex-grow gap-4 px-4 py-4 pb-8`}
      >
        {/* Seletor Semana / Mês / Ano + navegador temporal */}
        <SummaryPeriodPicker
          granularity={validatedQuery.granularity}
          window={summary.window}
          showNavigator={!errorMessage}
          onSelectGranularity={handleSelectGranularity}
          onPrevious={handlePreviousPeriod}
          onNext={handleNextPeriod}
          onResetToCurrent={handleResetToCurrent}
        />

        {/* Ações de Rewind e compartilhamento leve quando há obras concluídas */}
        {!isLoading && !errorMessage && summary.completedCount > 0 ? (
          <View className="gap-2">
            <View className="flex-row flex-wrap gap-2">
              {rewindData ? (
                <Pressable
                  onPress={() => setRewindOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel={`Abrir Rewind de ${summary.window.label}`}
                  testID="resumo-open-rewind-button"
                  className="min-h-[44px] flex-1 flex-row items-center justify-center gap-2 rounded-pill bg-brand-amber px-4 py-2.5 hover:opacity-90"
                >
                  <Sparkles size={16} color={brand.navy} strokeWidth={2.2} />
                  <Text className="font-body-medium text-label-md text-brand-navy">
                    Ver Rewind
                  </Text>
                </Pressable>
              ) : null}

              <Pressable
                onPress={() => void handleShareSummary()}
                disabled={sharingSummary}
                accessibilityRole="button"
                accessibilityLabel={`Compartilhar resumo de ${summary.window.label}`}
                testID="resumo-share-button"
                className="min-h-[44px] flex-1 flex-row items-center justify-center gap-2 rounded-pill border border-border bg-surface px-4 py-2.5 hover:border-tab-active/50 active:bg-surface-elevated"
              >
                <Share2 size={16} color={colors.textPrimary} strokeWidth={2} />
                <Text className="font-body-medium text-label-md text-text-primary">
                  {sharingSummary ? 'Compartilhando...' : 'Compartilhar resumo'}
                </Text>
              </Pressable>
            </View>

            {shareFeedback ? (
              <View
                accessibilityRole="alert"
                testID="resumo-share-feedback"
                className="rounded-card border border-status-done bg-surface px-3 py-2"
              >
                <Text className="font-body-medium text-label-sm text-text-primary">
                  {shareFeedback}
                </Text>
              </View>
            ) : null}
            {shareError ? (
              <View
                accessibilityRole="alert"
                testID="resumo-share-error"
                className="rounded-card border border-error bg-error/10 px-3 py-2"
              >
                <Text className="font-body-medium text-label-sm text-error">
                  {shareError}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Totais reais do período (páginas, tempo de filmes, episódios, horas) */}
        {!isLoading &&
        !errorMessage &&
        volumeStats.highlights.length > 0 ? (
          <View
            testID="resumo-volume-stats"
            className="flex-row flex-wrap gap-2"
          >
            {volumeStats.highlights.map((item) => (
              <View
                key={item.id}
                testID={`resumo-volume-${item.id}`}
                className="min-w-[130px] flex-1 gap-0.5 rounded-card border border-border bg-surface px-3 py-2.5"
              >
                <Text className="font-headline-semibold text-title-md text-text-primary">
                  {item.valueText}
                </Text>
                <Text className="font-body text-label-sm text-text-secondary">
                  {item.label}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* Estado 1: Carregando (Stitch ResumoCarregando) */}
        {isLoading ? (
          <View
            testID="resumo-loading-state"
            aria-busy
            accessibilityLabel="Carregando resumo do período"
            className="gap-4"
          >
            <View className="flex-row gap-2">
              {[0, 1, 2].map((idx) => (
                <View
                  key={idx}
                  className="flex-1 gap-3 rounded-card border border-border bg-surface p-3"
                >
                  <SkeletonShimmer className="h-6 w-10 rounded-pill bg-surface-elevated" />
                  <SkeletonShimmer className="h-5 w-20 rounded-pill bg-surface-elevated" />
                </View>
              ))}
            </View>

            <View className="gap-3">
              <SkeletonShimmer className="h-5 w-40 rounded-pill bg-surface-elevated" />
              {SKELETON_ROW_INDICES.map((rowIdx) => (
                <View key={rowIdx} className="flex-row gap-3">
                  {skeletonCols.map((cell) => (
                    <View key={cell} className="flex-1 gap-2">
                      <SkeletonShimmer className="aspect-[2/3] w-full rounded-cover border border-border bg-surface-elevated" />
                      <SkeletonShimmer className="h-3 w-3/4 rounded-pill bg-surface-elevated" />
                    </View>
                  ))}
                </View>
              ))}
            </View>

            <View className="gap-3 rounded-card border border-border bg-surface p-4">
              <View className="flex-row items-center justify-between">
                <SkeletonShimmer className="h-5 w-32 rounded-pill bg-surface-elevated" />
                <SkeletonShimmer className="h-4 w-20 rounded-pill bg-surface-elevated" />
              </View>
              {[0, 1, 2].map((idx) => (
                <View key={idx} className="flex-row items-center justify-between">
                  <SkeletonShimmer className="h-4 w-36 rounded-pill bg-surface-elevated" />
                  <SkeletonShimmer className="h-4 w-10 rounded-pill bg-surface-elevated" />
                </View>
              ))}
            </View>
          </View>
        ) : errorMessage ? (
          /* Estado 2: Erro (Stitch ResumoErro) */
          <View className="flex-1 items-center justify-center py-8">
            <View
              accessibilityRole="alert"
              testID="resumo-error-state"
              className="w-full items-center gap-4 rounded-card border border-border bg-surface p-6"
            >
              <View className="h-14 w-14 items-center justify-center rounded-pill bg-error/10">
                <AlertCircle size={28} color={colors.error} strokeWidth={2} />
              </View>
              <View className="items-center gap-2">
                <Text className="text-center font-headline-semibold text-title-md text-text-primary">
                  Não foi possível carregar o resumo
                </Text>
                <Text className="text-center font-body text-body-sm text-text-secondary">
                  {errorMessage}
                </Text>
              </View>
              <Pressable
                onPress={handleRetry}
                accessibilityRole="button"
                accessibilityLabel="Tentar novamente"
                testID="resumo-retry-button"
                className="min-h-[44px] w-full max-w-xs flex-row items-center justify-center gap-2 rounded-pill bg-brand-amber px-6 py-3"
              >
                <RefreshCw size={16} color={brand.navy} strokeWidth={2.2} />
                <Text className="font-body-medium text-label-md text-brand-navy">
                  Tentar novamente
                </Text>
              </Pressable>
            </View>
          </View>
        ) : summary.totalCount === 0 ? (
          /* Estado 3: Vazio no período (Stitch ResumoVazio) */
          <View
            testID="resumo-empty-state"
            className="flex-1 items-center justify-center gap-4 px-4 py-8"
          >
            <View className="h-16 w-16 items-center justify-center rounded-pill border border-border bg-surface-elevated">
              <BarChart3 size={32} color={colors.tabActive} strokeWidth={2} />
            </View>
            <View className="max-w-xs items-center gap-2">
              <Text className="text-center font-headline-semibold text-title-md text-text-primary">
                Nenhum resumo neste período
              </Text>
              <Text className="text-center font-body text-body-sm text-text-secondary">
                {getEmptyPeriodHint(validatedQuery.granularity)}
              </Text>
            </View>
            <View className="w-full max-w-xs gap-3 pt-1">
              <Pressable
                onPress={() => router.navigate('/(tabs)/adicionar')}
                accessibilityRole="button"
                accessibilityLabel="Adicionar item"
                testID="resumo-empty-add-button"
                className="min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill bg-brand-amber px-6 py-3"
              >
                <Plus size={18} color={brand.navy} strokeWidth={2.2} />
                <Text className="font-body-medium text-label-md text-brand-navy">
                  Adicionar item
                </Text>
              </Pressable>

              <Pressable
                onPress={handlePreviousPeriod}
                accessibilityRole="button"
                accessibilityLabel="Ver período anterior"
                testID="resumo-empty-prev-button"
                className="min-h-[44px] w-full items-center justify-center rounded-pill border border-border bg-surface px-6 py-3 active:bg-surface-elevated"
              >
                <Text className="font-body-medium text-label-md text-text-primary">
                  Ver outro período
                </Text>
              </Pressable>
            </View>

            {summary.undatedClosedCount > 0 ? (
              <View
                testID="resumo-undated-note"
                className="mt-2 w-full flex-row items-center justify-between gap-3 rounded-card border border-border bg-surface p-4"
              >
                <Text className="min-w-0 flex-1 font-body text-label-sm text-text-secondary">
                  Você tem {summary.undatedClosedCount}{' '}
                  {summary.undatedClosedCount === 1
                    ? 'item encerrado sem data de fim'
                    : 'itens encerrados sem data de fim'}
                  . Defina uma data na Biblioteca para incluí-los no resumo.
                </Text>
                <Pressable
                  onPress={() => router.navigate('/(tabs)/biblioteca')}
                  accessibilityRole="button"
                  accessibilityLabel="Abrir biblioteca"
                  testID="resumo-undated-library-button"
                  className="min-h-[44px] shrink-0 flex-row items-center gap-1 rounded-pill border border-border bg-surface-elevated px-3 py-2"
                >
                  <Library size={14} color={colors.textPrimary} strokeWidth={2} />
                  <Text className="font-body-medium text-label-sm text-text-primary">
                    Biblioteca
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        ) : (
          /* Estado 4: Resumo completo (Stitch ResumoMesClaro / ResumoSemanaEscuro / ResumoAnoClaro) */
          <>
            {/* 3 cartões de métricas (Concluídos, Desistidos, Nota média) */}
            <View
              testID="resumo-metrics-grid"
              className="flex-row flex-wrap items-stretch gap-2"
            >
              {/* Concluídos */}
              <View
                testID="resumo-kpi-concluidos"
                className="min-w-[100px] flex-1 justify-between gap-2 rounded-card border border-border bg-surface px-2 py-2.5"
              >
                <Text
                  testID="resumo-kpi-concluidos-value"
                  className="font-headline text-headline-md text-text-primary"
                >
                  {summary.completedCount}
                </Text>
                <View
                  className={`max-w-full flex-row items-center gap-1 self-start rounded-pill px-1.5 py-1 ${STATUS_TOKENS.concluido.bgClassName}`}
                >
                  <Check
                    size={11}
                    color={STATUS_TOKENS.concluido.textColor}
                    strokeWidth={2.4}
                  />
                  <Text
                    numberOfLines={1}
                    className={`shrink font-body-medium text-label-sm ${STATUS_TOKENS.concluido.textClassName}`}
                  >
                    Concluídos
                  </Text>
                </View>
              </View>

              {/* Desistidos */}
              <View
                testID="resumo-kpi-desistidos"
                className="min-w-[100px] flex-1 justify-between gap-2 rounded-card border border-border bg-surface px-2 py-2.5"
              >
                <Text
                  testID="resumo-kpi-desistidos-value"
                  className="font-headline text-headline-md text-text-primary"
                >
                  {summary.droppedCount}
                </Text>
                <View
                  className={`max-w-full flex-row items-center gap-1 self-start rounded-pill px-1.5 py-1 ${STATUS_TOKENS.desistido.bgClassName}`}
                >
                  <X
                    size={11}
                    color={STATUS_TOKENS.desistido.textColor}
                    strokeWidth={2.4}
                  />
                  <Text
                    numberOfLines={1}
                    className={`shrink font-body-medium text-label-sm ${STATUS_TOKENS.desistido.textClassName}`}
                  >
                    Desistidos
                  </Text>
                </View>
              </View>

              {/* Nota média */}
              <View
                testID="resumo-kpi-nota-media"
                className="min-w-[100px] flex-1 justify-between gap-2 rounded-card border border-border bg-surface px-2 py-2.5"
              >
                <View className="flex-row items-center gap-1">
                  <Text
                    testID="resumo-kpi-nota-media-value"
                    className="font-headline text-headline-md text-tab-active"
                  >
                    {summary.averageRating !== null
                      ? formatRatingPtBr(summary.averageRating)
                      : '—'}
                  </Text>
                  {summary.averageRating !== null ? (
                    <Star
                      size={16}
                      color={starStrokeColor}
                      fill={brand.amber}
                      strokeWidth={1.6}
                    />
                  ) : null}
                </View>
                <View>
                  <Text
                    numberOfLines={1}
                    className="font-body-medium text-label-sm text-text-primary"
                  >
                    Nota média
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="font-body text-label-sm text-text-secondary"
                  >
                    {summary.ratedCount === 0
                      ? 'Sem notas'
                      : summary.ratedCount === 1
                        ? '1 avaliado'
                        : `${summary.ratedCount} avaliados`}
                  </Text>
                </View>
              </View>
            </View>

            {/* Mural de capas 2:3 */}
            {validatedQuery.granularity === 'semana' ? (
              /* Na Semana: seções agrupadas Concluídos e Desistidos (Stitch ResumoSemanaEscuro) */
              <View testID="resumo-week-sections" className="gap-4">
                {summary.completedCount > 0 ? (
                  <View testID="resumo-week-concluidos" className="gap-3">
                    <Text className="font-headline-semibold text-title-md text-text-primary">
                      Concluídos ({summary.completedCount})
                    </Text>
                    <View className="gap-3">
                      {weekCompletedRows.map((row, rowIdx) => (
                        <View
                          key={row[0]?.jornadaId ?? `wc-${rowIdx}`}
                          className="flex-row items-start gap-3"
                        >
                          {row.map((entry, colIdx) =>
                            entry ? (
                              <SummaryCoverCard
                                key={entry.jornadaId}
                                entry={entry}
                              />
                            ) : (
                              <View
                                key={`wc-spacer-${rowIdx}-${colIdx}`}
                                className="flex-1"
                              />
                            )
                          )}
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}

                {summary.droppedCount > 0 ? (
                  <View testID="resumo-week-desistidos" className="gap-3">
                    <Text className="font-headline-semibold text-title-md text-text-primary">
                      Desistidos ({summary.droppedCount})
                    </Text>
                    <View className="gap-3">
                      {weekDroppedRows.map((row, rowIdx) => (
                        <View
                          key={row[0]?.jornadaId ?? `wd-${rowIdx}`}
                          className="flex-row items-start gap-3"
                        >
                          {row.map((entry, colIdx) =>
                            entry ? (
                              <SummaryCoverCard
                                key={entry.jornadaId}
                                entry={entry}
                              />
                            ) : (
                              <View
                                key={`wd-spacer-${rowIdx}-${colIdx}`}
                                className="flex-1"
                              />
                            )
                          )}
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}
              </View>
            ) : (
              /* No Mês e no Ano: mural unificado de capas 2:3 + filtro rápido */
              <View testID="resumo-covers-section" className="gap-3">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="font-headline-semibold text-title-md text-text-primary">
                    {validatedQuery.granularity === 'mes'
                      ? `Capas do mês · ${summary.totalCount} ${
                          summary.totalCount === 1 ? 'item' : 'itens'
                        }`
                      : `Capas de ${summary.window.year}`}
                  </Text>
                  {validatedQuery.granularity === 'ano' ? (
                    <Text className="font-body text-label-sm text-text-secondary">
                      {summary.totalCount === 1
                        ? '1 jornada no ano'
                        : `${summary.totalCount} jornadas no ano`}
                    </Text>
                  ) : null}
                </View>

                {showStatusFilterChips ? (
                  <View
                    accessibilityRole="radiogroup"
                    accessibilityLabel="Filtrar capas do resumo por status"
                    className="flex-row gap-2"
                  >
                    {SUMMARY_STATUS_FILTER_OPTIONS.map((opt) => {
                      const active = effectiveStatusFilter === opt.key;
                      return (
                        <Pressable
                          key={opt.key}
                          onPress={() => handleSelectStatusFilter(opt.key)}
                          accessibilityRole="radio"
                          accessibilityLabel={`Mostrar ${opt.label.toLowerCase()}`}
                          accessibilityState={{
                            checked: active,
                            selected: active,
                          }}
                          aria-checked={active}
                          testID={`resumo-filter-${opt.key}`}
                          className={`min-h-[44px] items-center justify-center rounded-pill border px-4 py-2 ${
                            active
                              ? isDark
                                ? 'border-brand-amber bg-brand-amber'
                                : 'border-brand-navy bg-brand-navy'
                              : 'border-border bg-surface'
                          }`}
                        >
                          <Text
                            className={`font-body-medium text-label-sm ${
                              active
                                ? isDark
                                  ? 'text-brand-navy'
                                  : 'text-status-on-dark'
                                : 'text-text-secondary'
                            }`}
                          >
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}

                <View testID="resumo-covers-grid" className="gap-3">
                  {muralRows.map((row, rowIdx) => (
                    <View
                      key={row[0]?.jornadaId ?? `m-${rowIdx}`}
                      className="flex-row items-start gap-3"
                    >
                      {row.map((entry, colIdx) =>
                        entry ? (
                          <SummaryCoverCard
                            key={entry.jornadaId}
                            entry={entry}
                          />
                        ) : (
                          <View
                            key={`m-spacer-${rowIdx}-${colIdx}`}
                            className="flex-1"
                          />
                        )
                      )}
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Bloco de Notas / Ritmo adaptado à granularidade */}
            {validatedQuery.granularity === 'ano' ? (
              /* Cartão anual: Ritmo mensal (Jan–Dez) + Resumo por tipo + Distribuição de notas (Stitch ResumoAnoClaro) */
              <View
                testID="resumo-annual-card"
                className="gap-4 rounded-card border border-border bg-surface p-4"
              >
                <Text className="font-headline-semibold text-title-md text-text-primary">
                  Ritmo e notas em {summary.window.year}
                </Text>

                {/* Gráfico de barras mensais (Jan a Dez) */}
                <View
                  testID="resumo-monthly-chart"
                  accessibilityLabel={`Itens encerrados por mês em ${summary.window.year}`}
                  className="flex-row items-end gap-0.5 pt-2"
                >
                  {summary.monthlyBuckets.map((bucket) => {
                    const barHeight =
                      maxMonthlyCount > 0 && bucket.count > 0
                        ? Math.max(
                            8,
                            Math.round((bucket.count / maxMonthlyCount) * 64)
                          )
                        : 0;
                    const targetOffset =
                      (summary.window.year - currentYear) * 12 +
                      (bucket.month - 1 - currentMonthIndex);
                    const canJump =
                      targetOffset <= 0 && targetOffset >= SUMMARY_MIN_OFFSET;
                    const a11yLabel = `${bucket.fullName}: ${bucket.count} ${
                      bucket.count === 1 ? 'item' : 'itens'
                    }${canJump ? '. Abrir resumo mensal' : ''}`;

                    const innerBar = (
                      <>
                        <View className="h-4 items-center justify-center">
                          {bucket.count > 0 ? (
                            <Text
                              numberOfLines={1}
                              className="font-body-medium text-label-sm text-text-primary"
                            >
                              {bucket.count > 99 ? '99+' : bucket.count}
                            </Text>
                          ) : null}
                        </View>
                        <View className="h-16 w-full justify-end overflow-hidden rounded-pill bg-surface-elevated">
                          {barHeight > 0 ? (
                            <View
                              className="w-full rounded-pill bg-brand-amber"
                              style={{ height: barHeight }}
                            />
                          ) : null}
                        </View>
                        <Text
                          className={`text-label-sm ${
                            bucket.isCurrentMonth
                              ? 'font-body-medium text-text-primary'
                              : 'font-body text-text-secondary'
                          }`}
                        >
                          {bucket.initial}
                        </Text>
                      </>
                    );

                    if (!canJump) {
                      return (
                        <View
                          key={bucket.month}
                          accessible
                          accessibilityLabel={a11yLabel}
                          testID={`resumo-month-bar-${bucket.month}`}
                          className="min-w-0 flex-1 items-center gap-1 rounded-cover py-1 opacity-50"
                        >
                          {innerBar}
                        </View>
                      );
                    }

                    return (
                      <Pressable
                        key={bucket.month}
                        onPress={() =>
                          handleJumpToMonth(summary.window.year, bucket.month)
                        }
                        accessibilityRole="button"
                        accessibilityLabel={a11yLabel}
                        testID={`resumo-month-bar-${bucket.month}`}
                        className="min-h-[44px] min-w-0 flex-1 items-center gap-1 rounded-cover py-1 hover:bg-surface-elevated active:bg-surface-elevated"
                      >
                        {innerBar}
                      </Pressable>
                    );
                  })}
                </View>

                {/* Nota explicativa quando todos os itens do ano têm apenas precisão de ano */}
                {summary.totalCount > 0 && maxMonthlyCount === 0 ? (
                  <Text
                    testID="resumo-annual-year-only-note"
                    className="font-body text-label-sm text-text-secondary"
                  >
                    Os itens deste ano foram registrados apenas com o ano de
                    encerramento, sem mês específico.
                  </Text>
                ) : null}

                {/* Resumo por tipo em pílulas */}
                {summary.typeCounts.length > 0 ? (
                  <View
                    testID="resumo-type-pills"
                    className="flex-row flex-wrap gap-2 border-t border-border pt-3"
                  >
                    {summary.typeCounts.map((item) => (
                      <View
                        key={item.tipo}
                        className="rounded-pill border border-border bg-surface-elevated px-3 py-1"
                      >
                        <Text className="font-body-medium text-label-sm text-text-primary">
                          {item.count === 1
                            ? item.labelSingular
                            : item.labelPlural}{' '}
                          {item.count}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {/* Distribuição de notas (5,0 / 4,5 / 4,0 / ≤ 3,5) */}
                <View
                  testID="resumo-rating-distribution"
                  className="gap-2 border-t border-border pt-3"
                >
                  <Text className="font-body-medium text-label-sm text-text-primary">
                    Distribuição de notas
                  </Text>
                  <View className="flex-row gap-2">
                    {(
                      [
                        {
                          key: '5',
                          label: '5,0',
                          count: summary.ratingDistribution.five,
                        },
                        {
                          key: '4.5',
                          label: '4,5',
                          count: summary.ratingDistribution.fourHalf,
                        },
                        {
                          key: '4',
                          label: '4,0',
                          count: summary.ratingDistribution.four,
                        },
                        {
                          key: 'le3.5',
                          label: '≤ 3,5',
                          count: summary.ratingDistribution.threeHalfOrLess,
                        },
                      ] as const
                    ).map((bucket) => (
                      <View
                        key={bucket.key}
                        testID={`resumo-dist-${bucket.key}`}
                        className="min-w-0 flex-1 items-center gap-1 rounded-card border border-border bg-background p-2"
                      >
                        <Text className="font-body-medium text-label-md text-text-primary">
                          {bucket.count}
                        </Text>
                        <Text className="font-body text-label-sm text-text-secondary">
                          {bucket.label}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            ) : (
              /* Cartão de Notas da semana ou do mês (Stitch ResumoMesClaro / ResumoSemanaEscuro) */
              <View
                testID="resumo-ratings-card"
                className="gap-3 rounded-card border border-border bg-surface p-4"
              >
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="font-headline-semibold text-title-md text-text-primary">
                    {validatedQuery.granularity === 'semana'
                      ? 'Notas da semana'
                      : 'Notas do mês'}
                  </Text>
                  <Text className="font-body text-label-sm text-text-secondary">
                    {validatedQuery.granularity === 'semana'
                      ? 'Passo 0,5'
                      : summary.ratedCount === 1
                        ? '1 avaliação'
                        : `${summary.ratedCount} avaliações`}
                  </Text>
                </View>

                {summary.ratedEntries.length === 0 ? (
                  <Text
                    testID="resumo-ratings-empty"
                    className="font-body text-body-sm text-text-secondary"
                  >
                    Nenhum item recebeu nota neste período ainda.
                  </Text>
                ) : (
                  <View testID="resumo-ratings-list">
                    {summary.ratedEntries.map((entry, idx) => {
                      const dayMonth = formatShortDayMonthPtBr(entry.fim);
                      const typeLabel = ITEM_TIPO_MAP[entry.tipo].label;
                      const formattedNota = formatRatingPtBr(entry.nota ?? 0);
                      return (
                        <Pressable
                          key={entry.jornadaId}
                          onPress={() => handleOpenDetail(entry.jornadaId)}
                          accessibilityRole="button"
                          accessibilityLabel={`${entry.titulo}, nota ${formattedNota}. Abrir detalhes`}
                          testID={`resumo-rating-row-${entry.jornadaId}`}
                          className={`min-h-[44px] flex-row items-center justify-between gap-2 py-2 active:opacity-80 ${
                            idx > 0 ? 'border-t border-border' : ''
                          }`}
                        >
                          <View className="min-w-0 flex-1">
                            <Text
                              numberOfLines={1}
                              className="font-body-medium text-body-sm text-text-primary"
                            >
                              {entry.titulo}
                            </Text>
                            {validatedQuery.granularity === 'semana' ? (
                              <Text className="font-body text-label-sm text-text-secondary">
                                {dayMonth
                                  ? `${typeLabel} · ${dayMonth}`
                                  : typeLabel}
                              </Text>
                            ) : null}
                          </View>

                          <View className="shrink-0 flex-row items-center gap-2">
                            <Star
                              size={16}
                              color={starStrokeColor}
                              fill={brand.amber}
                              strokeWidth={1.6}
                            />
                            <Text className="font-body-medium text-label-md text-tab-active">
                              {formattedNota}
                            </Text>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                )}

                {validatedQuery.granularity === 'mes' &&
                summary.typeCounts.length > 0 ? (
                  <View className="border-t border-border pt-2">
                    <Text
                      testID="resumo-month-types-line"
                      className="font-body text-label-sm text-text-secondary"
                    >
                      {formatTypeCountsLine(summary.typeCounts)}
                    </Text>
                  </View>
                ) : null}
              </View>
            )}

            {/* Nota discreta sobre itens encerrados sem data */}
            {summary.undatedClosedCount > 0 ? (
              <View
                testID="resumo-undated-note"
                className="flex-row items-center justify-between gap-3 rounded-card border border-border bg-surface p-4"
              >
                <Text className="min-w-0 flex-1 font-body text-label-sm text-text-secondary">
                  {summary.undatedClosedCount === 1
                    ? '1 item encerrado está sem data de fim e não aparece neste período.'
                    : `${summary.undatedClosedCount} itens encerrados estão sem data de fim e não aparecem neste período.`}
                </Text>
                <Pressable
                  onPress={() => router.navigate('/(tabs)/biblioteca')}
                  accessibilityRole="button"
                  accessibilityLabel="Abrir biblioteca"
                  className="min-h-[44px] shrink-0 flex-row items-center gap-1 rounded-pill border border-border bg-surface-elevated px-3 py-2"
                >
                  <Library size={14} color={colors.textPrimary} strokeWidth={2} />
                  <Text className="font-body-medium text-label-sm text-text-primary">
                    Biblioteca
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      <RewindModal
        visible={rewindOpen}
        data={rewindData}
        onClose={() => setRewindOpen(false)}
      />
    </View>
  );
}
