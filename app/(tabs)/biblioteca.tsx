import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  Library,
  Plus,
  Search,
  X,
} from 'lucide-react-native';

import { LibraryCard } from '@/components/LibraryCard';
import { LibraryFiltersBar } from '@/components/LibraryFilters';
import { SkeletonShimmer } from '@/components/MotionPrimitives';
import { ThemeToggleButton } from '@/components/ThemeToggleButton';
import { useOptionalAuth } from '@/lib/auth';
import {
  fetchUserLibrary,
  subscribeLibraryChanged,
} from '@/lib/library';
import {
  DEFAULT_LIBRARY_FILTERS,
  filterLibraryEntries,
  hasActiveLibraryFilters,
  type LibraryEntry,
  type LibraryFilters,
} from '@/lib/library-schemas';
import {
  DESKTOP_MAX_WIDTH_CLASS,
  chunkIntoColumns,
  useResponsiveLayout,
} from '@/lib/responsive';
import { useTheme } from '@/lib/theme';

const SKELETON_ROW_INDICES = [0, 1] as const;

export default function BibliotecaScreen() {
  const insets = useSafeAreaInsets();
  const { colors, brand } = useTheme();
  const { isDesktop, libraryColumns } = useResponsiveLayout();
  const auth = useOptionalAuth();
  const userId = auth?.user?.id ?? null;

  const [libraryState, setLibraryState] = useState<{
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
  const [filters, setFilters] = useState<LibraryFilters>(
    DEFAULT_LIBRARY_FILTERS
  );

  const requestIdRef = useRef(0);
  const loadKey = userId ? `${userId}:${reloadNonce}` : null;
  const isLoading = Boolean(loadKey && loadedForKey !== loadKey);

  // Recarrega automaticamente quando um novo item é salvo em Adicionar
  useEffect(() => {
    return subscribeLibraryChanged(() => {
      setReloadNonce((prev) => prev + 1);
    });
  }, []);

  // Carrega a biblioteca do usuário autenticado com descarte de respostas obsoletas
  // e limpa dados em memória ao sair da conta (!userId)
  useEffect(() => {
    const requestId = ++requestIdRef.current;

    if (!userId || !loadKey) {
      void Promise.resolve().then(() => {
        if (requestId !== requestIdRef.current) return;
        setLibraryState({ ownerId: null, entries: [], error: null });
        setLoadedForKey(null);
      });
      return;
    }

    void fetchUserLibrary(userId)
      .then((result) => {
        if (requestId !== requestIdRef.current) return;
        if (!result.ok) {
          setLibraryState({
            ownerId: userId,
            entries: [],
            error:
              result.error ??
              'Não foi possível carregar sua biblioteca. Tente novamente.',
          });
          setLoadedForKey(loadKey);
          return;
        }
        setLibraryState({
          ownerId: userId,
          entries: result.entries,
          error: null,
        });
        setLoadedForKey(loadKey);
      })
      .catch(() => {
        if (requestId !== requestIdRef.current) return;
        setLibraryState({
          ownerId: userId,
          entries: [],
          error:
            'Não foi possível carregar sua biblioteca. Verifique sua conexão e tente novamente.',
        });
        setLoadedForKey(loadKey);
      });
  }, [userId, loadKey]);

  const entries = useMemo(
    () => (userId && libraryState.ownerId === userId ? libraryState.entries : []),
    [userId, libraryState]
  );
  const errorMessage =
    userId && libraryState.ownerId === userId ? libraryState.error : null;

  const handleRetry = useCallback(() => {
    setLibraryState((prev) => ({ ...prev, error: null }));
    setReloadNonce((prev) => prev + 1);
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilters(DEFAULT_LIBRARY_FILTERS);
  }, []);

  const visibleEntries = useMemo(
    () => (userId ? filterLibraryEntries(entries, filters) : []),
    [userId, entries, filters]
  );

  const gridRows = useMemo(
    () => chunkIntoColumns(visibleEntries, libraryColumns),
    [visibleEntries, libraryColumns]
  );

  const skeletonCols = useMemo(
    () => Array.from({ length: libraryColumns }, (_, idx) => idx),
    [libraryColumns]
  );

  const containerMaxWidth = isDesktop
    ? DESKTOP_MAX_WIDTH_CLASS.grid
    : DESKTOP_MAX_WIDTH_CLASS.reading;

  const activeFilters = hasActiveLibraryFilters(filters);
  const countLabel =
    visibleEntries.length === 1
      ? '1 item'
      : `${visibleEntries.length} itens`;

  return (
    <View className="flex-1 bg-background">
      {/* Cabeçalho fixo com título, contagem e busca rápida */}
      <View
        className="border-b border-border bg-surface"
        style={{ paddingTop: insets.top }}
      >
        <View
          className={`mx-auto w-full ${containerMaxWidth} gap-3 px-4 pb-3 pt-4`}
        >
          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-baseline gap-3">
              <Text
                accessibilityRole="header"
                className="font-headline text-headline-lg text-text-primary"
              >
                Biblioteca
              </Text>
              {isLoading ? (
                <SkeletonShimmer
                  testID="library-count-skeleton"
                  className="h-4 w-16 rounded-pill bg-surface-elevated"
                />
              ) : !errorMessage ? (
                <Text
                  testID="library-count-label"
                  className="font-body-medium text-label-md text-text-secondary"
                >
                  {countLabel}
                </Text>
              ) : null}
            </View>

            <ThemeToggleButton compact />
          </View>

          <View
            testID="library-search-input-group"
            className="trilou-input-group flex-row items-center rounded-pill border border-border bg-surface px-4"
          >
            <Search size={16} color={colors.textSecondary} strokeWidth={2} />
            <TextInput
              value={filters.busca}
              onChangeText={(busca) =>
                setFilters((prev) => ({ ...prev, busca }))
              }
              editable={!isLoading}
              placeholder="Buscar na biblioteca..."
              placeholderTextColor={colors.textSecondary}
              accessibilityLabel="Buscar na biblioteca"
              testID="library-search-input"
              className="min-h-[44px] flex-1 px-3 py-2 font-body text-body-sm text-text-primary"
            />
            {filters.busca.length > 0 ? (
              <Pressable
                onPress={() => setFilters((prev) => ({ ...prev, busca: '' }))}
                accessibilityRole="button"
                accessibilityLabel="Limpar busca"
                testID="library-search-clear"
                className="min-h-[44px] min-w-[44px] items-center justify-center rounded-pill"
              >
                <X size={16} color={colors.textSecondary} strokeWidth={2} />
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>

      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={() => setReloadNonce((prev) => prev + 1)}
            tintColor={colors.tabActive}
          />
        }
        contentContainerClassName={`mx-auto w-full ${containerMaxWidth} flex-grow gap-4 px-4 pb-8 pt-3`}
      >
        {/* Filtros sempre acessíveis (exceto quando tela está em erro de rede) */}
        {!errorMessage ? (
          <LibraryFiltersBar
            filters={filters}
            onChange={setFilters}
            onReset={handleResetFilters}
            disabled={isLoading}
          />
        ) : null}

        {/* Estado 1: Carregando (skeleton alinhado ao número de colunas responsivo) */}
        {isLoading ? (
          <View
            testID="library-loading-state"
            aria-busy
            accessibilityLabel="Carregando biblioteca"
            className="gap-4"
          >
            {SKELETON_ROW_INDICES.map((rowIdx) => (
              <View key={rowIdx} className="flex-row gap-4">
                {skeletonCols.map((colIdx) => (
                  <View
                    key={colIdx}
                    className="flex-1 gap-3 rounded-card border border-border bg-surface p-3"
                  >
                    <SkeletonShimmer className="aspect-[2/3] w-full rounded-cover bg-surface-elevated" />
                    <View className="gap-2">
                      <SkeletonShimmer className="h-4 w-4/5 rounded-pill bg-surface-elevated" />
                      <SkeletonShimmer className="h-3 w-1/2 rounded-pill bg-surface-elevated" />
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </View>
        ) : errorMessage ? (
          /* Estado 2: Erro */
          <View className="flex-1 items-center justify-center py-8">
            <View
              accessibilityRole="alert"
              testID="library-error-state"
              className="w-full items-center gap-4 rounded-card border border-border bg-surface p-6"
            >
              <View className="h-14 w-14 items-center justify-center rounded-pill bg-error/10">
                <AlertCircle size={28} color={colors.error} strokeWidth={2} />
              </View>
              <View className="items-center gap-2">
                <Text className="text-center font-headline-semibold text-headline-md text-text-primary">
                  Não foi possível carregar sua biblioteca
                </Text>
                <Text className="text-center font-body text-body-sm text-text-secondary">
                  {errorMessage}
                </Text>
              </View>
              <Pressable
                onPress={handleRetry}
                accessibilityRole="button"
                accessibilityLabel="Tentar novamente"
                testID="library-retry-button"
                className="min-h-[44px] items-center justify-center rounded-pill bg-brand-amber px-6 py-3"
              >
                <Text className="font-headline-semibold text-title-md text-brand-navy">
                  Tentar novamente
                </Text>
              </Pressable>
            </View>
          </View>
        ) : entries.length === 0 ? (
          /* Estado 3a: Biblioteca realmente vazia */
          <View
            testID="library-empty-state"
            className="flex-1 items-center justify-center gap-4 px-4 py-10"
          >
            <View className="h-16 w-16 items-center justify-center rounded-card border border-border bg-surface-elevated">
              <Library size={32} color={colors.tabActive} strokeWidth={1.75} />
            </View>
            <View className="max-w-xs items-center gap-2">
              <Text className="text-center font-headline-semibold text-headline-md text-text-primary">
                Sua biblioteca ainda está vazia
              </Text>
              <Text className="text-center font-body text-body-sm text-text-secondary">
                Registre livros, filmes, séries, jogos e cursos para acompanhar
                seu progresso e ver resumos.
              </Text>
            </View>
            <Pressable
              onPress={() => router.navigate('/(tabs)/adicionar')}
              accessibilityRole="button"
              accessibilityLabel="Adicionar primeiro item"
              testID="library-empty-add-button"
              className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-pill bg-brand-amber px-6 py-3"
            >
              <Plus size={18} color={brand.navy} strokeWidth={2.2} />
              <Text className="font-headline-semibold text-title-md text-brand-navy">
                Adicionar primeiro item
              </Text>
            </Pressable>
          </View>
        ) : visibleEntries.length === 0 ? (
          /* Estado 3b: Sem resultados para os filtros ativos */
          <View
            testID="library-filtered-empty-state"
            className="flex-1 items-center justify-center gap-4 px-4 py-10"
          >
            <View className="h-16 w-16 items-center justify-center rounded-card border border-border bg-surface-elevated">
              <Search size={28} color={colors.textSecondary} strokeWidth={1.75} />
            </View>
            <View className="max-w-xs items-center gap-2">
              <Text className="text-center font-headline-semibold text-headline-md text-text-primary">
                Nenhum item encontrado
              </Text>
              <Text className="text-center font-body text-body-sm text-text-secondary">
                Nenhum item da sua biblioteca corresponde aos filtros aplicados.
              </Text>
            </View>
            {activeFilters ? (
              <Pressable
                onPress={handleResetFilters}
                accessibilityRole="button"
                accessibilityLabel="Limpar filtros"
                testID="library-clear-filters-cta"
                className="min-h-[44px] items-center justify-center rounded-pill bg-brand-amber px-6 py-3"
              >
                <Text className="font-headline-semibold text-title-md text-brand-navy">
                  Limpar filtros
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          /* Estado 4: Grade responsiva (2 mobile / 3 tablet / 4 desktop) com capas 2:3 protagonistas */
          <View
            testID="library-grid"
            accessibilityLabel={`Biblioteca com ${libraryColumns} colunas`}
            className="gap-4"
          >
            {gridRows.map((row, rowIdx) => {
              const rowKey = row[0]?.jornadaId ?? `row-${rowIdx}`;
              return (
                <View
                  key={rowKey}
                  testID={`library-grid-row-${rowIdx}`}
                  className="flex-row items-stretch gap-4"
                >
                  {row.map((entry, colIdx) =>
                    entry ? (
                      <LibraryCard key={entry.jornadaId} entry={entry} />
                    ) : (
                      <View key={`spacer-${rowIdx}-${colIdx}`} className="flex-1" />
                    )
                  )}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
