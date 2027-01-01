import React, { useCallback, useEffect, useState } from 'react';
import { Modal, Platform, Pressable, Text, View } from 'react-native';
import {
  ChevronLeft,
  ChevronRight,
  Share2,
  Sparkles,
  Star,
  X,
} from 'lucide-react-native';

import { BadgeArtwork } from '@/components/BadgeArtwork';
import { CoverImage } from '@/components/CoverImage';
import { FadeInView } from '@/components/MotionPrimitives';
import { useAppReducedMotion } from '@/lib/motion';
import {
  shareRewindText,
  type RewindData,
  type RewindSlideKind,
} from '@/lib/rewind';
import { formatRatingPtBr } from '@/lib/summary';
import { useTheme } from '@/lib/theme';

export interface RewindModalProps {
  readonly visible: boolean;
  readonly data: RewindData | null;
  readonly onClose: () => void;
}

/**
 * Retrospectiva visual interativa estilo Spotify Wrapped (Mensal e Anual).
 * Respeita `prefers-reduced-motion` (sem auto-avanço nem animação obrigatória)
 * e suporta navegação por botões e teclado (`ArrowLeft` / `ArrowRight` / `Escape`).
 */
export function RewindModal({ visible, data, onClose }: RewindModalProps) {
  const { isDark, colors, brand } = useTheme();
  const reducedMotion = useAppReducedMotion();
  const [prevVisible, setPrevVisible] = useState(visible);
  const [slideIndex, setSlideIndex] = useState(0);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);

  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setSlideIndex(0);
      setShareFeedback(null);
      setShareError(null);
    }
  }

  const totalSlides = data?.slides.length ?? 0;
  const safeIndex =
    totalSlides > 0 ? Math.min(slideIndex, totalSlides - 1) : 0;
  const currentSlide: RewindSlideKind | null =
    data && totalSlides > 0 ? (data.slides[safeIndex] ?? null) : null;

  const handlePrev = useCallback(() => {
    setSlideIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const handleNext = useCallback(() => {
    setSlideIndex((prev) => Math.min(Math.max(0, totalSlides - 1), prev + 1));
  }, [totalSlides]);

  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === 'ArrowRight') {
        handleNext();
      } else if (event.key === 'ArrowLeft') {
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [visible, onClose, handleNext, handlePrev]);

  const handleShare = async () => {
    if (!data || sharing) return;
    setShareFeedback(null);
    setShareError(null);
    setSharing(true);
    try {
      const res = await shareRewindText(
        `Rewind Trilou — ${data.periodLabel}`,
        data.shareText
      );
      if (!res.ok) {
        if (res.error) setShareError(res.error);
        return;
      }
      setShareFeedback(
        res.mode === 'copied'
          ? 'Resumo do Rewind copiado para a área de transferência.'
          : 'Rewind pronto para compartilhar.'
      );
    } finally {
      setSharing(false);
    }
  };

  if (!visible || !data || !currentSlide) return null;

  const isFirst = safeIndex === 0;
  const isLast = safeIndex === totalSlides - 1;
  const starStrokeColor = isDark ? brand.amber : brand.navy;

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reducedMotion ? 'none' : 'fade'}
      onRequestClose={onClose}
    >
      <View className="flex-1 items-center justify-center bg-brand-navy/80 px-4 py-6">
        <View
          accessibilityViewIsModal
          testID="rewind-modal"
          className="w-full max-w-md gap-4 overflow-hidden rounded-card border border-border bg-surface p-5"
        >
          {/* Barras de progresso dos slides (decorativa; posição anunciada no rodapé) */}
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            className="flex-row gap-1.5"
          >
            {data.slides.map((kind, idx) => (
              <View
                key={kind}
                className={`h-1.5 flex-1 rounded-pill ${
                  idx <= safeIndex ? 'bg-brand-amber' : 'bg-surface-elevated'
                }`}
              />
            ))}
          </View>

          {/* Cabeçalho */}
          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-2">
              <Sparkles size={18} color={colors.tabActive} strokeWidth={2} />
              <Text
                accessibilityRole="header"
                className="font-headline-semibold text-title-md text-text-primary"
              >
                Rewind · {data.periodLabel}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Fechar Rewind"
              testID="rewind-close-button"
              className="min-h-[44px] min-w-[44px] items-center justify-center rounded-pill hover:bg-surface-elevated"
            >
              <X size={20} color={colors.textPrimary} strokeWidth={2} />
            </Pressable>
          </View>

          {/* Cartão do slide atual */}
          <FadeInView
            key={`${currentSlide}-${safeIndex}`}
            animateOnMount={!reducedMotion}
            offsetY={reducedMotion ? 0 : 10}
          >
            <View
              testID={`rewind-slide-${currentSlide}`}
              className="min-h-[260px] justify-center gap-4 rounded-card border border-border bg-background p-5"
            >
              {currentSlide === 'intro' ? (
                <View className="items-center gap-3">
                  <Text className="font-body-medium text-label-sm uppercase tracking-wider text-text-secondary">
                    {data.granularity === 'ano'
                      ? `Seu ano de ${data.periodLabel}`
                      : `Seu mês de ${data.periodLabel}`}
                  </Text>
                  <Text
                    testID="rewind-completed-count"
                    className="font-headline text-display-lg text-text-primary"
                  >
                    {data.completedCount}
                  </Text>
                  <Text className="text-center font-headline-semibold text-title-md text-text-primary">
                    {data.completedCount === 1
                      ? 'obra concluída'
                      : 'obras concluídas'}
                  </Text>
                  {data.previousCompletedCount > 0 ? (
                    <Text className="text-center font-body text-body-sm text-text-secondary">
                      {data.completedDelta > 0
                        ? `+${data.completedDelta} em relação ao período anterior`
                        : data.completedDelta < 0
                          ? `${data.completedDelta} em relação ao período anterior`
                          : 'Mesmo ritmo do período anterior'}
                    </Text>
                  ) : null}
                  {data.averageRating !== null ? (
                    <View className="flex-row items-center gap-1.5 rounded-pill border border-border bg-surface px-3 py-1.5">
                      <Star
                        size={14}
                        color={starStrokeColor}
                        fill={brand.amber}
                        strokeWidth={1.6}
                      />
                      <Text className="font-body-medium text-label-sm text-text-primary">
                        Nota média {formatRatingPtBr(data.averageRating)}/5
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : currentSlide === 'top_type' && data.topType ? (
                (() => {
                  const isFeminine = data.topType.tipo === 'serie';
                  const isSingular = data.topType.count === 1;
                  const verb = isSingular ? 'Foi' : 'Foram';
                  const participle = isFeminine
                    ? isSingular
                      ? 'concluída'
                      : 'concluídas'
                    : isSingular
                      ? 'concluído'
                      : 'concluídos';
                  const noun = isSingular
                    ? data.topType.labelSingular.toLowerCase()
                    : data.topType.labelPlural.toLowerCase();
                  return (
                    <View className="items-center gap-3">
                      <Text className="font-body-medium text-label-sm uppercase tracking-wider text-text-secondary">
                        O que mais marcou o período
                      </Text>
                      <Text
                        testID="rewind-top-type"
                        className="text-center font-headline text-headline-lg text-text-primary"
                      >
                        {data.topType.labelPlural}
                      </Text>
                      <Text
                        testID="rewind-top-type-description"
                        className="text-center font-body text-body-md text-text-secondary"
                      >
                        {verb} {data.topType.count} {noun} {participle} em{' '}
                        {data.periodLabel}.
                      </Text>
                    </View>
                  );
                })()
              ) : currentSlide === 'top_work' && data.topRatedWork ? (
                <View className="items-center gap-3">
                  <Text className="font-body-medium text-label-sm uppercase tracking-wider text-text-secondary">
                    Sua obra melhor avaliada
                  </Text>
                  <View className="w-24">
                    <CoverImage
                      uri={data.topRatedWork.coverUrl}
                      tipo={data.topRatedWork.tipo}
                      titulo={data.topRatedWork.titulo}
                    />
                  </View>
                  <Text
                    testID="rewind-top-work-title"
                    numberOfLines={2}
                    className="text-center font-headline-semibold text-title-md text-text-primary"
                  >
                    {data.topRatedWork.titulo}
                  </Text>
                  {data.topRatedWork.criadorTexto ? (
                    <Text className="text-center font-body text-label-sm text-text-secondary">
                      {data.topRatedWork.criadorTexto}
                    </Text>
                  ) : null}
                  <View className="flex-row items-center gap-1 rounded-pill border border-border bg-surface px-3 py-1">
                    <Star
                      size={14}
                      color={starStrokeColor}
                      fill={brand.amber}
                      strokeWidth={1.6}
                    />
                    <Text className="font-body-medium text-label-sm text-tab-active">
                      {formatRatingPtBr(data.topRatedWork.nota)} / 5
                    </Text>
                  </View>
                </View>
              ) : currentSlide === 'volume' ? (
                <View className="gap-3">
                  <Text className="text-center font-body-medium text-label-sm uppercase tracking-wider text-text-secondary">
                    Seus números reais
                  </Text>
                  <View className="gap-2">
                    {data.volumeStats.highlights.map((item) => (
                      <View
                        key={item.id}
                        testID={`rewind-volume-${item.id}`}
                        className="flex-row items-center justify-between gap-2 rounded-card border border-border bg-surface px-4 py-3"
                      >
                        <Text className="font-body text-body-sm text-text-secondary">
                          {item.label}
                        </Text>
                        <Text className="font-headline-semibold text-title-md text-text-primary">
                          {item.valueText}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : currentSlide === 'badges' ? (
                <View className="items-center gap-3">
                  <Text className="font-body-medium text-label-sm uppercase tracking-wider text-text-secondary">
                    Conquistas de {data.year}
                  </Text>
                  <View className="flex-row flex-wrap items-center justify-center gap-3">
                    {data.unlockedBadges.slice(0, 4).map((badge) => (
                      <View key={badge.id} className="items-center gap-1">
                        <BadgeArtwork
                          badgeId={badge.id}
                          tier={badge.tier}
                          size={56}
                        />
                        <Text className="font-body-medium text-label-sm text-text-primary">
                          {badge.name}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : (
                <View className="items-center gap-4">
                  <Text className="font-body-medium text-label-sm uppercase tracking-wider text-text-secondary">
                    Pronto para compartilhar
                  </Text>
                  <Text className="text-center font-headline text-headline-md text-text-primary">
                    {data.periodLabel} no Trilou
                  </Text>
                  <Text className="text-center font-body text-body-sm text-text-secondary">
                    Compartilhe o resumo textual do seu período com amigos — sem
                    gerar imagens pesadas.
                  </Text>
                  <Pressable
                    onPress={() => void handleShare()}
                    disabled={sharing}
                    accessibilityRole="button"
                    accessibilityLabel="Compartilhar meu Rewind"
                    testID="rewind-share-button"
                    className="min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill bg-brand-amber px-5 py-3 hover:opacity-90"
                  >
                    <Share2 size={16} color={brand.navy} strokeWidth={2.2} />
                    <Text className="font-body-medium text-label-md text-brand-navy">
                      {sharing ? 'Compartilhando...' : 'Compartilhar Rewind'}
                    </Text>
                  </Pressable>
                  {shareFeedback ? (
                    <Text
                      accessibilityRole="alert"
                      testID="rewind-share-feedback"
                      className="text-center font-body-medium text-label-sm text-tab-active"
                    >
                      {shareFeedback}
                    </Text>
                  ) : null}
                  {shareError ? (
                    <Text
                      accessibilityRole="alert"
                      testID="rewind-share-error"
                      className="text-center font-body-medium text-label-sm text-error"
                    >
                      {shareError}
                    </Text>
                  ) : null}
                </View>
              )}
            </View>
          </FadeInView>

          {/* Navegação entre slides */}
          <View className="flex-row items-center justify-between gap-2">
            <Pressable
              onPress={handlePrev}
              disabled={isFirst}
              accessibilityRole="button"
              accessibilityLabel="Card anterior"
              accessibilityState={{ disabled: isFirst }}
              testID="rewind-prev-button"
              className={`min-h-[44px] flex-row items-center gap-1 rounded-pill border border-border bg-surface-elevated px-4 py-2 ${
                isFirst ? 'opacity-40' : 'hover:border-tab-active/50'
              }`}
            >
              <ChevronLeft size={16} color={colors.textPrimary} strokeWidth={2} />
              <Text className="font-body-medium text-label-sm text-text-primary">
                Anterior
              </Text>
            </Pressable>

            <Text
              testID="rewind-slide-counter"
              className="font-body text-label-sm text-text-secondary"
            >
              {safeIndex + 1} de {totalSlides}
            </Text>

            <Pressable
              onPress={isLast ? onClose : handleNext}
              accessibilityRole="button"
              accessibilityLabel={isLast ? 'Concluir Rewind' : 'Próximo card'}
              testID="rewind-next-button"
              className={`min-h-[44px] flex-row items-center gap-1 rounded-pill px-4 py-2 ${
                isDark ? 'bg-brand-amber' : 'bg-brand-navy'
              } hover:opacity-90`}
            >
              <Text
                className={`font-body-medium text-label-sm ${
                  isDark ? 'text-brand-navy' : 'text-status-on-dark'
                }`}
              >
                {isLast ? 'Concluir' : 'Próximo'}
              </Text>
              {!isLast ? (
                <ChevronRight
                  size={16}
                  color={isDark ? brand.navy : colors.surface}
                  strokeWidth={2}
                />
              ) : null}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
