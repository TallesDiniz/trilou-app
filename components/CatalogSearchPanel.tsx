import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  AlertCircle,
  Check,
  ExternalLink,
  Info,
  Search,
  Sparkles,
  X,
} from 'lucide-react-native';

import { CoverImage } from '@/components/CoverImage';
import { SkeletonShimmer } from '@/components/MotionPrimitives';
import { fetchCatalogDetail, searchCatalog } from '@/lib/catalog';
import {
  CATALOG_AUTO_DEBOUNCE_MIN_LENGTH,
  CATALOG_DEBOUNCE_MS,
  CATALOG_MIN_QUERY_LENGTH,
  CATALOG_SOURCE_LABELS,
  RAWG_ATTRIBUTION,
  TMDB_ATTRIBUTION,
  isCatalogMediaType,
  type CatalogItem,
  type CatalogMediaType,
} from '@/lib/catalog-schemas';
import { UNIDADE_LABELS, type ItemTipo } from '@/lib/library-schemas';
import { useTheme } from '@/lib/theme';

export interface CatalogSearchPanelProps {
  readonly tipo: ItemTipo;
  readonly selectedItem: CatalogItem | null;
  readonly disabled?: boolean;
  readonly onSelectItem: (item: CatalogItem) => void;
  readonly onClearSelection: () => void;
}

type SearchPhase = 'idle' | 'loading' | 'results' | 'empty' | 'missing_key' | 'error';

const MEDIA_PLACEHOLDERS: Record<CatalogMediaType, string> = {
  livro: 'Buscar livro por título ou autor...',
  filme: 'Buscar filme no catálogo...',
  serie: 'Buscar série no catálogo...',
  jogo: 'Buscar jogo no catálogo...',
};

function openExternalAttribution(url: string) {
  void Linking.openURL(url).catch(() => {
    // Falha silenciosa caso o ambiente não consiga abrir o link externo
  });
}

function CatalogAttributionFooter({
  showTmdb,
  showRawg,
}: {
  readonly showTmdb: boolean;
  readonly showRawg: boolean;
}) {
  const { colors } = useTheme();
  if (!showTmdb && !showRawg) return null;

  return (
    <View
      testID="catalog-attribution-footer"
      className="gap-2 border-t border-border pt-3"
    >
      {showTmdb ? (
        <View
          testID="catalog-attribution-tmdb"
          className="flex-row flex-wrap items-center gap-2"
        >
          <View className="rounded-pill border border-border bg-brand-navy px-2 py-0.5">
            <Text className="font-headline text-label-sm text-brand-amber">
              {TMDB_ATTRIBUTION.label}
            </Text>
          </View>
          <Text className="flex-1 font-body text-label-sm text-text-secondary">
            {TMDB_ATTRIBUTION.text}
          </Text>
          <Pressable
            onPress={() => openExternalAttribution(TMDB_ATTRIBUTION.url)}
            accessibilityRole="link"
            accessibilityLabel="Abrir site do TMDB"
            testID="catalog-attribution-tmdb-link"
            className="min-h-[44px] flex-row items-center gap-1 rounded-pill px-2 py-1 hover:bg-surface-elevated"
          >
            <Text className="font-body-medium text-label-sm text-tab-active">
              themoviedb.org
            </Text>
            <ExternalLink size={12} color={colors.tabActive} strokeWidth={2} />
          </Pressable>
        </View>
      ) : null}

      {showRawg ? (
        <View
          testID="catalog-attribution-rawg"
          className="flex-row flex-wrap items-center gap-1"
        >
          <Text className="font-body text-label-sm text-text-secondary">
            {RAWG_ATTRIBUTION.prefix}
          </Text>
          <Pressable
            onPress={() => openExternalAttribution(RAWG_ATTRIBUTION.url)}
            accessibilityRole="link"
            accessibilityLabel="Abrir site do RAWG"
            testID="catalog-attribution-rawg-link"
            className="min-h-[44px] flex-row items-center gap-1 rounded-pill px-2 py-1 hover:bg-surface-elevated"
          >
            <Text className="font-body-medium text-label-sm text-tab-active">
              {RAWG_ATTRIBUTION.label}
            </Text>
            <ExternalLink size={12} color={colors.tabActive} strokeWidth={2} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

export function CatalogSearchPanel({
  tipo,
  selectedItem,
  disabled = false,
  onSelectItem,
  onClearSelection,
}: CatalogSearchPanelProps) {
  const { isDark, colors, brand } = useTheme();
  const [query, setQuery] = useState('');
  const [phase, setPhase] = useState<SearchPhase>('idle');
  const [results, setResults] = useState<CatalogItem[]>([]);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [hydratingKey, setHydratingKey] = useState<string | null>(null);
  const [detailNotice, setDetailNotice] = useState<string | null>(null);

  const [prevTipo, setPrevTipo] = useState<ItemTipo>(tipo);
  const requestSeqRef = useRef(0);
  const detailSeqRef = useRef(0);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  const clearDebounceTimer = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearDebounceTimer();
      requestSeqRef.current += 1;
      detailSeqRef.current += 1;
    };
  }, [clearDebounceTimer]);

  // Reseta busca ao trocar o tipo de mídia (padrão React 19 sem setState em useEffect)
  if (prevTipo !== tipo) {
    setPrevTipo(tipo);
    setQuery('');
    setPhase('idle');
    setResults([]);
    setFeedbackMessage(null);
    setHydratingKey(null);
    setDetailNotice(null);
  }

  useEffect(() => {
    return () => {
      clearDebounceTimer();
      requestSeqRef.current += 1;
      detailSeqRef.current += 1;
    };
  }, [tipo, clearDebounceTimer]);

  const runSearch = useCallback(
    async (rawQuery: string, mediaType: CatalogMediaType) => {
      clearDebounceTimer();
      const trimmed = rawQuery.trim();
      if (trimmed.length < CATALOG_MIN_QUERY_LENGTH) {
        requestSeqRef.current += 1;
        setResults([]);
        setFeedbackMessage(
          `Digite pelo menos ${CATALOG_MIN_QUERY_LENGTH} caracteres para buscar.`
        );
        setPhase('error');
        return;
      }

      const reqId = ++requestSeqRef.current;
      setPhase('loading');
      setFeedbackMessage(null);
      setDetailNotice(null);

      const response = await searchCatalog(mediaType, trimmed);
      if (!mountedRef.current || reqId !== requestSeqRef.current) return;

      if (!response.ok) {
        setResults([]);
        setFeedbackMessage(response.error);
        setPhase('error');
        return;
      }

      if (response.sourceStatus === 'missing_key') {
        setResults([]);
        setFeedbackMessage(
          response.message ??
            'Busca automática ainda não configurada. Você pode cadastrar manualmente.'
        );
        setPhase('missing_key');
        return;
      }

      setResults(response.results);
      setPhase(response.results.length > 0 ? 'results' : 'empty');
    },
    [clearDebounceTimer]
  );

  // Debounce automático apenas com >= 3 caracteres para proteger cotas gratuitas
  useEffect(() => {
    if (!isCatalogMediaType(tipo)) return;
    const trimmed = query.trim();
    if (trimmed.length < CATALOG_AUTO_DEBOUNCE_MIN_LENGTH) {
      clearDebounceTimer();
      return;
    }

    clearDebounceTimer();
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      void runSearch(trimmed, tipo);
    }, CATALOG_DEBOUNCE_MS);

    return () => {
      clearDebounceTimer();
    };
  }, [query, tipo, clearDebounceTimer, runSearch]);

  const handleSelectResult = async (item: CatalogItem) => {
    if (disabled || hydratingKey) return;
    const itemKey = `${item.fonte}:${item.externalId}`;
    const seq = ++detailSeqRef.current;
    setHydratingKey(itemKey);
    setDetailNotice(null);

    const detailRes = await fetchCatalogDetail({
      fonte: item.fonte,
      externalId: item.externalId,
      tipo: item.tipo,
    });

    if (!mountedRef.current || seq !== detailSeqRef.current) {
      return;
    }

    setHydratingKey(null);

    if (detailRes.ok) {
      onSelectItem({
        ...item,
        ...detailRes.item,
        subtitulo: detailRes.item.subtitulo ?? item.subtitulo,
        ano: detailRes.item.ano ?? item.ano,
        capaUrl: detailRes.item.capaUrl ?? item.capaUrl,
        totalSugerido: detailRes.item.totalSugerido ?? item.totalSugerido,
        criadorTexto: detailRes.item.criadorTexto ?? item.criadorTexto,
        duracaoMinutos: detailRes.item.duracaoMinutos ?? item.duracaoMinutos,
      });
    } else {
      // Fallback silencioso usando os dados já retornados pela busca
      onSelectItem(item);
      setDetailNotice(
        'Os dados básicos foram preenchidos. Você pode ajustar total ou capa manualmente.'
      );
    }
  };

  if (!isCatalogMediaType(tipo)) {
    return (
      <View
        testID="catalog-course-manual-notice"
        className="flex-row items-center gap-3 rounded-card border border-border bg-surface-elevated px-4 py-3"
      >
        <Info size={16} color={colors.textSecondary} strokeWidth={2} />
        <Text className="flex-1 font-body text-body-sm text-text-secondary">
          Cursos são cadastrados manualmente. Preencha título, status e, se
          quiser, o total de módulos abaixo.
        </Text>
      </View>
    );
  }

  const showTmdbAttribution =
    results.some((r) => r.fonte === 'tmdb') || selectedItem?.fonte === 'tmdb';
  const showRawgAttribution =
    results.some((r) => r.fonte === 'rawg') || selectedItem?.fonte === 'rawg';

  return (
    <View
      testID="catalog-search-panel"
      className="gap-3 rounded-card border border-border bg-surface p-4"
    >
      <View className="flex-row items-center gap-2">
        <Sparkles size={16} color={colors.tabActive} strokeWidth={2} />
        <Text className="flex-1 font-headline-semibold text-title-md text-text-primary">
          Buscar no catálogo (opcional)
        </Text>
      </View>

      <Text className="font-body text-label-sm text-text-secondary">
        Preencha título, capa e total automaticamente ou continue digitando
        manualmente abaixo.
      </Text>

      {/* Linha de busca */}
      <View className="flex-row items-center gap-2">
        <View
          testID="catalog-search-input-group"
          className="trilou-input-group min-w-0 flex-1 flex-row items-center gap-2 rounded-card border border-border bg-background px-3"
        >
          <Search size={16} color={colors.textSecondary} strokeWidth={2} />
          <TextInput
            value={query}
            onChangeText={(text) => {
              setQuery(text);
              const trimmed = text.trim();
              if (trimmed.length < CATALOG_AUTO_DEBOUNCE_MIN_LENGTH) {
                clearDebounceTimer();
                requestSeqRef.current += 1;
              }
              if (trimmed.length === 0) {
                setPhase('idle');
                setResults([]);
                setFeedbackMessage(null);
              }
            }}
            onSubmitEditing={() => void runSearch(query, tipo)}
            placeholder={MEDIA_PLACEHOLDERS[tipo]}
            placeholderTextColor={colors.textSecondary}
            editable={!disabled}
            returnKeyType="search"
            accessibilityLabel="Buscar no catálogo"
            testID="catalog-search-input"
            className="min-h-[44px] flex-1 py-2 font-body text-body-md text-text-primary"
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => {
                clearDebounceTimer();
                requestSeqRef.current += 1;
                setQuery('');
                setPhase('idle');
                setResults([]);
                setFeedbackMessage(null);
              }}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel="Limpar busca do catálogo"
              testID="catalog-search-clear"
              className="min-h-[44px] min-w-[44px] items-center justify-center rounded-pill hover:bg-surface-elevated"
            >
              <X size={16} color={colors.textSecondary} strokeWidth={2} />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          onPress={() => void runSearch(query, tipo)}
          disabled={disabled || phase === 'loading'}
          accessibilityRole="button"
          accessibilityLabel="Buscar no catálogo automático"
          accessibilityState={{ disabled: disabled || phase === 'loading' }}
          testID="catalog-search-button"
          className={`min-h-[44px] flex-row items-center justify-center rounded-pill border px-4 py-2 ${
            isDark
              ? 'border-brand-amber bg-brand-amber'
              : 'border-brand-navy bg-brand-navy'
          } ${disabled || phase === 'loading' ? 'opacity-70' : 'hover:opacity-90 active:opacity-85'}`}
        >
          {phase === 'loading' ? (
            <ActivityIndicator
              size="small"
              color={isDark ? brand.navy : colors.surface}
            />
          ) : (
            <Text
              className={`font-body-medium text-label-md ${
                isDark ? 'text-brand-navy' : 'text-status-on-dark'
              }`}
            >
              Buscar
            </Text>
          )}
        </Pressable>
      </View>

      {/* Item vinculado */}
      {selectedItem ? (
        <View
          testID="catalog-selected-badge"
          className="flex-row flex-wrap items-center justify-between gap-2 rounded-card border border-tab-active/40 bg-surface-elevated px-3 py-2"
        >
          <View className="flex-1 flex-row items-center gap-2">
            <Check size={16} color={colors.tabActive} strokeWidth={2.5} />
            <Text
              numberOfLines={1}
              className="flex-1 font-body-medium text-label-sm text-text-primary"
            >
              Vinculado a {CATALOG_SOURCE_LABELS[selectedItem.fonte]}:{' '}
              {selectedItem.titulo}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              detailSeqRef.current += 1;
              setHydratingKey(null);
              setDetailNotice(null);
              onClearSelection();
            }}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel="Remover vínculo com o catálogo"
            testID="catalog-clear-selection-button"
            className="min-h-[44px] flex-row items-center gap-1 rounded-pill border border-border bg-surface px-3 py-1 hover:border-error/50"
          >
            <X size={12} color={colors.textSecondary} strokeWidth={2} />
            <Text className="font-body-medium text-label-sm text-text-secondary">
              Limpar
            </Text>
          </Pressable>
        </View>
      ) : null}

      {detailNotice ? (
        <Text className="font-body text-label-sm text-text-secondary">
          {detailNotice}
        </Text>
      ) : null}

      {/* Estado carregando */}
      {phase === 'loading' ? (
        <View testID="catalog-loading" className="gap-2">
          {[0, 1].map((idx) => (
            <View
              key={idx}
              className="flex-row items-center gap-3 rounded-card border border-border bg-background p-2"
            >
              <View className="h-[66px] w-[44px] overflow-hidden rounded-cover bg-surface-elevated">
                <SkeletonShimmer
                  style={{ width: '100%', height: '100%' }}
                  className="h-full w-full bg-border/60"
                />
              </View>
              <View className="flex-1 gap-2">
                <SkeletonShimmer className="h-4 w-3/4 rounded-pill bg-surface-elevated" />
                <SkeletonShimmer className="h-3 w-1/2 rounded-pill bg-surface-elevated" />
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {/* Estado missing_key */}
      {phase === 'missing_key' && feedbackMessage ? (
        <View
          testID="catalog-missing-key-notice"
          className="flex-row items-start gap-2 rounded-card border border-border bg-surface-elevated px-3 py-2.5"
        >
          <Info size={16} color={colors.textSecondary} strokeWidth={2} />
          <Text className="flex-1 font-body text-body-sm text-text-secondary">
            {feedbackMessage}
          </Text>
        </View>
      ) : null}

      {/* Estado erro */}
      {phase === 'error' && feedbackMessage ? (
        <View
          testID="catalog-error-banner"
          className="flex-row items-start gap-2 rounded-card border border-error bg-error/10 px-3 py-2.5"
        >
          <AlertCircle size={16} color={colors.error} strokeWidth={2} />
          <Text className="flex-1 font-body-medium text-body-sm text-error">
            {feedbackMessage}
          </Text>
        </View>
      ) : null}

      {/* Estado vazio */}
      {phase === 'empty' ? (
        <View
          testID="catalog-empty-state"
          className="rounded-card border border-dashed border-border bg-background px-4 py-3"
        >
          <Text className="font-body text-body-sm text-text-secondary">
            Nenhum resultado encontrado. Você pode preencher o formulário
            manualmente logo abaixo.
          </Text>
        </View>
      ) : null}

      {/* Resultados */}
      {phase === 'results' && results.length > 0 ? (
        <View testID="catalog-results-list" className="gap-2">
          {results.map((item) => {
            const itemKey = `${item.fonte}:${item.externalId}`;
            const isSelected =
              selectedItem?.fonte === item.fonte &&
              selectedItem?.externalId === item.externalId;
            const isHydrating = hydratingKey === itemKey;
            const metaParts = [
              item.ano ? String(item.ano) : null,
              item.subtitulo,
              item.totalSugerido
                ? `${item.totalSugerido} ${UNIDADE_LABELS[item.unidadeSugerida].shortLabel}`
                : null,
            ].filter(Boolean);

            return (
              <Pressable
                key={itemKey}
                onPress={() => void handleSelectResult(item)}
                disabled={disabled || Boolean(hydratingKey)}
                accessibilityRole="button"
                accessibilityLabel={`Usar dados de ${item.titulo}`}
                testID={`catalog-result-${item.fonte}-${item.externalId}`}
                className={`min-h-[44px] flex-row items-center gap-3 rounded-card border p-2 ${
                  isSelected
                    ? 'border-tab-active bg-surface-elevated'
                    : 'border-border bg-background hover:border-tab-active/50'
                }`}
              >
                <View className="w-11 shrink-0">
                  <CoverImage
                    uri={item.capaUrl}
                    tipo={item.tipo}
                    titulo={item.titulo}
                  />
                </View>

                <View className="min-w-0 flex-1 gap-0.5">
                  <Text
                    numberOfLines={2}
                    className="font-body-medium text-body-sm text-text-primary"
                  >
                    {item.titulo}
                  </Text>
                  {metaParts.length > 0 ? (
                    <Text
                      numberOfLines={1}
                      className="font-body text-label-sm text-text-secondary"
                    >
                      {metaParts.join(' · ')}
                    </Text>
                  ) : null}
                  <Text className="font-body text-label-sm text-text-secondary">
                    Fonte: {CATALOG_SOURCE_LABELS[item.fonte]}
                  </Text>
                </View>

                <View className="shrink-0 items-center justify-center rounded-pill border border-border bg-surface px-3 py-1.5">
                  {isHydrating ? (
                    <ActivityIndicator size="small" color={colors.tabActive} />
                  ) : (
                    <Text className="font-body-medium text-label-sm text-text-primary">
                      {isSelected ? 'Selecionado' : 'Usar dados'}
                    </Text>
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <CatalogAttributionFooter
        showTmdb={showTmdbAttribution}
        showRawg={showRawgAttribution}
      />
    </View>
  );
}
