import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  Award,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Globe,
  MessageCircle,
  Pause,
  Play,
  Share2,
  Sparkles,
  Star,
  X,
} from 'lucide-react-native';

import { BadgeArtwork } from '@/components/BadgeArtwork';
import { CoverImage } from '@/components/CoverImage';
import { MediaTypeIcon } from '@/components/MediaTypeIcon';
import {
  REWIND_SLIDE_PALETTES,
  RewindSlideArtwork,
} from '@/components/RewindSlideArtwork';
import { formatDurationMinutesPtBr } from '@/lib/catalog-schemas';
import { ITEM_TIPO_MAP } from '@/lib/library-schemas';
import { useAppReducedMotion } from '@/lib/motion';
import { useResponsiveLayout } from '@/lib/responsive';
import {
  shareRewindToChannel,
  type RewindData,
  type RewindShareChannel,
  type RewindSlideKind,
} from '@/lib/rewind';
import { formatRatingPtBr } from '@/lib/summary';
import { BRAND_COLORS, STATUS_TOKENS } from '@/lib/theme-tokens';

export interface RewindModalProps {
  readonly visible: boolean;
  readonly data: RewindData;
  readonly username?: string | null;
  readonly onClose: () => void;
}

const STORY_SLIDE_DURATION_MS = 6500;
const EASE_OUT_CINEMATIC = Easing.bezier(0.23, 1, 0.32, 1);

const SLIDE_CHAPTER_LABELS: Readonly<Record<RewindSlideKind, string>> = {
  intro: 'Ritmo',
  top_type: 'Favorito',
  top_work: 'Obra-prima',
  volume: 'Números',
  badges: 'Conquistas',
  outro: 'Compartilhar',
};

interface StaggerRevealProps {
  readonly children: React.ReactNode;
  readonly delayMs?: number;
  readonly offsetY?: number;
  readonly reducedMotion: boolean;
  readonly className?: string;
}

function StaggerReveal({
  children,
  delayMs = 0,
  offsetY = 20,
  reducedMotion,
  className,
}: StaggerRevealProps) {
  const opacity = useSharedValue(reducedMotion ? 1 : 0);
  const translateY = useSharedValue(reducedMotion ? 0 : offsetY);
  const scale = useSharedValue(reducedMotion ? 1 : 0.96);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(opacity);
      cancelAnimation(translateY);
      cancelAnimation(scale);
      opacity.set(1);
      translateY.set(0);
      scale.set(1);
      return;
    }

    opacity.set(0);
    translateY.set(offsetY);
    scale.set(0.96);

    opacity.set(
      withDelay(
        delayMs,
        withTiming(1, { duration: 420, easing: EASE_OUT_CINEMATIC })
      )
    );
    translateY.set(
      withDelay(
        delayMs,
        withTiming(0, { duration: 460, easing: EASE_OUT_CINEMATIC })
      )
    );
    scale.set(
      withDelay(
        delayMs,
        withSpring(1, { duration: 460, dampingRatio: 0.9 })
      )
    );

    return () => {
      cancelAnimation(opacity);
      cancelAnimation(translateY);
      cancelAnimation(scale);
    };
  }, [delayMs, offsetY, opacity, reducedMotion, scale, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateY: translateY.get() }, { scale: scale.get() }],
  }));

  return (
    <Animated.View style={[animatedStyle, { width: '100%' }]}>
      <View className={className}>{children}</View>
    </Animated.View>
  );
}

interface StoryProgressSegmentProps {
  readonly state: 'done' | 'active' | 'pending';
  readonly paused: boolean;
  readonly reducedMotion: boolean;
  readonly autoAdvance: boolean;
  readonly slideKey: string;
}

function StoryProgressSegment({
  state,
  paused,
  reducedMotion,
  autoAdvance,
  slideKey,
}: StoryProgressSegmentProps) {
  const fill = useSharedValue(
    state === 'done'
      ? 100
      : state === 'active' && (reducedMotion || !autoAdvance)
        ? 100
        : 0
  );

  useEffect(() => {
    cancelAnimation(fill);
    if (state === 'done') {
      fill.set(100);
      return;
    }
    if (state === 'pending') {
      fill.set(0);
      return;
    }
    if (reducedMotion || !autoAdvance) {
      fill.set(100);
      return;
    }
    if (paused) {
      return;
    }
    fill.set(0);
    fill.set(
      withTiming(100, {
        duration: STORY_SLIDE_DURATION_MS,
        easing: Easing.linear,
      })
    );
    return () => {
      cancelAnimation(fill);
    };
  }, [autoAdvance, fill, paused, reducedMotion, slideKey, state]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${fill.get()}%`,
  }));

  return (
    <View className="h-1 flex-1 overflow-hidden rounded-pill bg-white/25">
      <Animated.View style={[fillStyle, { height: '100%' }]}>
        <View className="h-full w-full rounded-pill bg-brand-amber" />
      </Animated.View>
    </View>
  );
}

interface CountUpNumberProps {
  readonly target: number;
  readonly reducedMotion: boolean;
  readonly testID?: string;
}

function CountUpNumber({ target, reducedMotion, testID }: CountUpNumberProps) {
  const [animatedValue, setAnimatedValue] = useState(
    reducedMotion || target <= 1 ? target : 1
  );

  useEffect(() => {
    if (reducedMotion || target <= 1) {
      return;
    }

    if (typeof requestAnimationFrame !== 'function') {
      return;
    }

    let frameId: number | null = null;
    const durationMs = 720;
    const startAt = Date.now();

    const tick = () => {
      const elapsed = Date.now() - startAt;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextVal = Math.max(1, Math.round(eased * target));
      setAnimatedValue(nextVal);
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      if (frameId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(frameId);
      }
    };
  }, [reducedMotion, target]);

  const displayed =
    reducedMotion || target <= 1 || typeof requestAnimationFrame !== 'function'
      ? target
      : Math.min(target, animatedValue);

  return (
    <View className="relative items-center justify-center">
      {/* Eco cinético gigante atrás do número */}
      <Text
        accessible={false}
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no"
        style={{
          fontSize: 132,
          lineHeight: 136,
          color: 'rgba(242, 181, 58, 0.14)',
          position: 'absolute',
          transform: [{ translateX: 6 }, { translateY: 6 }],
        }}
        className="font-headline"
      >
        {target}
      </Text>
      <Text
        testID={testID}
        style={{ fontSize: 108, lineHeight: 112, color: '#F7F5F0' }}
        className="font-headline"
      >
        {displayed}
      </Text>
    </View>
  );
}

function formatWorkHighlightFacts(
  work: NonNullable<RewindData['topRatedWork']>
): string | null {
  const parts: string[] = [];
  if (work.tipo === 'livro' && work.unidade === 'paginas' && work.total) {
    parts.push(`${work.total} páginas`);
  } else if (work.tipo === 'filme' && work.duracaoMinutos) {
    const formatted = formatDurationMinutesPtBr(work.duracaoMinutos, 'filme');
    if (formatted) parts.push(formatted);
  } else if (
    work.tipo === 'serie' &&
    work.unidade === 'episodios' &&
    work.total
  ) {
    parts.push(`${work.total} episódios`);
  } else if (work.tipo === 'jogo' && work.unidade === 'horas' && work.total) {
    parts.push(`${work.total}h jogadas`);
  }
  return parts.length > 0 ? parts.join(' · ') : null;
}

export function RewindModal({
  visible,
  data,
  username = null,
  onClose,
}: RewindModalProps) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useAppReducedMotion();
  const { isDesktop } = useResponsiveLayout();

  const [slideIndex, setSlideIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [holding, setHolding] = useState(false);
  const [busyChannel, setBusyChannel] = useState<RewindShareChannel | null>(
    null
  );
  const [shareError, setShareError] = useState<string | null>(null);
  const [modalNotice, setModalNotice] = useState<string | null>(null);

  const prevVisibleRef = useRef(visible);
  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showModalNotice = useCallback((message: string) => {
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    setModalNotice(message);
    noticeTimerRef.current = setTimeout(() => {
      setModalNotice(null);
      noticeTimerRef.current = null;
    }, 3600);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
    };
  }, []);

  const totalSlides = data.slides.length;
  const safeIndex = Math.min(slideIndex, Math.max(0, totalSlides - 1));
  const currentSlide: RewindSlideKind = data.slides[safeIndex] ?? 'intro';
  const isFirst = safeIndex === 0;
  const isLast = safeIndex >= totalSlides - 1;
  const isAutoAdvanceEnabled = !reducedMotion && !isLast;
  const isEffectivelyPaused = paused || holding || Boolean(busyChannel);

  useEffect(() => {
    if (visible && !prevVisibleRef.current) {
      setSlideIndex(0);
      setPaused(false);
      setHolding(false);
      setShareError(null);
      setModalNotice(null);
    } else if (!visible && prevVisibleRef.current) {
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
      setModalNotice(null);
    }
    prevVisibleRef.current = visible;
  }, [visible]);

  const handleNext = useCallback(() => {
    setShareError(null);
    if (safeIndex < totalSlides - 1) {
      setSlideIndex((prev) => Math.min(totalSlides - 1, prev + 1));
    } else {
      onClose();
    }
  }, [onClose, safeIndex, totalSlides]);

  const handlePrev = useCallback(() => {
    setShareError(null);
    if (safeIndex > 0) {
      setSlideIndex((prev) => Math.max(0, prev - 1));
    }
  }, [safeIndex]);

  const handleJumpToShare = useCallback(() => {
    setShareError(null);
    setSlideIndex(Math.max(0, totalSlides - 1));
  }, [totalSlides]);

  // Auto-avanço estilo Stories (desligado em reduced-motion, no último slide ou pausado)
  useEffect(() => {
    if (autoTimerRef.current) {
      clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }

    if (!visible || !isAutoAdvanceEnabled || isEffectivelyPaused) {
      return;
    }

    autoTimerRef.current = setTimeout(() => {
      setSlideIndex((prev) => Math.min(totalSlides - 1, prev + 1));
    }, STORY_SLIDE_DURATION_MS);

    return () => {
      if (autoTimerRef.current) {
        clearTimeout(autoTimerRef.current);
        autoTimerRef.current = null;
      }
    };
  }, [
    isAutoAdvanceEnabled,
    isEffectivelyPaused,
    safeIndex,
    totalSlides,
    visible,
  ]);

  // Navegação por teclado na web (←, →, Espaço, Esc)
  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        handleNext();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        handlePrev();
      } else if (event.key === ' ' && !isLast) {
        const target = event.target;
        if (
          typeof HTMLElement !== 'undefined' &&
          target instanceof HTMLElement &&
          Boolean(
            target.closest('button, [role="button"], a, input, textarea, select')
          )
        ) {
          return;
        }
        event.preventDefault();
        setPaused((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, handlePrev, isLast, onClose, visible]);

  const handleShareChannel = useCallback(
    async (channel: RewindShareChannel) => {
      if (busyChannel) return;
      setBusyChannel(channel);
      setShareError(null);
      try {
        const result = await shareRewindToChannel(channel, data, username);
        if (result.ok) {
          showModalNotice(
            result.message ?? 'Rewind pronto para compartilhar!'
          );
        } else if (result.error) {
          setShareError(result.error);
        }
      } finally {
        setBusyChannel(null);
      }
    },
    [busyChannel, data, showModalNotice, username]
  );

  const palette = REWIND_SLIDE_PALETTES[currentSlide];
  const slideKey = `${currentSlide}-${safeIndex}`;

  const renderSlideBody = () => {
    if (currentSlide === 'intro') {
      return (
        <View
          testID="rewind-slide-intro"
          className="flex-1 items-center justify-center gap-5 px-6"
        >
          <StaggerReveal delayMs={40} reducedMotion={reducedMotion}>
            <View className="items-center gap-1.5">
              <View className="flex-row items-center gap-1.5 rounded-pill border border-brand-amber/50 bg-brand-amber/15 px-3.5 py-1.5">
                <Sparkles size={13} color={BRAND_COLORS.amber} strokeWidth={2.2} />
                <Text className="font-body-medium text-label-sm uppercase tracking-widest text-brand-amber">
                  {data.granularity === 'ano'
                    ? `Seu ano em ${data.periodLabel}`
                    : `Seu mês em ${data.periodLabel}`}
                </Text>
              </View>
            </View>
          </StaggerReveal>

          <StaggerReveal delayMs={140} offsetY={26} reducedMotion={reducedMotion}>
            <View className="items-center">
              <CountUpNumber
                target={data.completedCount}
                reducedMotion={reducedMotion}
                testID="rewind-completed-count"
              />
              <Text className="mt-1 text-center font-headline text-headline-lg text-status-on-dark">
                {data.completedCount === 1
                  ? 'obra concluída'
                  : 'obras concluídas'}
              </Text>
              {data.previousCompletedCount > 0 ? (
                <Text className="mt-2 text-center font-body text-body-sm text-white/80">
                  {data.completedDelta > 0
                    ? `+${data.completedDelta} em relação ao período anterior`
                    : data.completedDelta < 0
                      ? `${data.completedDelta} em relação ao período anterior`
                      : 'Mesmo ritmo do período anterior'}
                </Text>
              ) : null}
            </View>
          </StaggerReveal>

          {data.averageRating !== null ? (
            <StaggerReveal delayMs={260} reducedMotion={reducedMotion}>
              <View className="items-center">
                <View className="flex-row items-center gap-2 rounded-pill bg-brand-amber px-4 py-2">
                  <Star
                    size={15}
                    color={BRAND_COLORS.navy}
                    fill={BRAND_COLORS.navy}
                    strokeWidth={2}
                  />
                  <Text className="font-headline-semibold text-label-md text-brand-navy">
                    Nota média {formatRatingPtBr(data.averageRating)}/5
                  </Text>
                </View>
              </View>
            </StaggerReveal>
          ) : null}

          {data.typeBreakdown.length > 0 ? (
            <StaggerReveal delayMs={360} reducedMotion={reducedMotion}>
              <View className="w-full gap-2.5 rounded-card border border-white/15 bg-white/10 p-4">
                <View className="h-2.5 w-full flex-row gap-1 overflow-hidden rounded-pill">
                  {data.typeBreakdown.map((seg) => (
                    <View
                      key={seg.tipo}
                      style={{
                        flex: seg.count,
                        backgroundColor: seg.color,
                      }}
                      className="h-full rounded-pill"
                    />
                  ))}
                </View>
                <View className="flex-row flex-wrap items-center justify-center gap-x-3 gap-y-1">
                  {data.typeBreakdown.map((seg) => (
                    <View
                      key={seg.tipo}
                      className="flex-row items-center gap-1.5"
                    >
                      <View
                        style={{ backgroundColor: seg.color }}
                        className="h-2 w-2 rounded-pill"
                      />
                      <Text className="font-body-medium text-label-sm text-white/90">
                        {seg.count}{' '}
                        {seg.count === 1
                          ? seg.labelSingular.toLowerCase()
                          : seg.labelPlural.toLowerCase()}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            </StaggerReveal>
          ) : null}
        </View>
      );
    }

    if (currentSlide === 'top_type' && data.topType) {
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
      const sharePercent = Math.round(
        (data.topType.count / Math.max(1, data.completedCount)) * 100
      );

      return (
        <View
          testID="rewind-slide-top_type"
          className="flex-1 items-center justify-center gap-6 px-6"
        >
          <StaggerReveal delayMs={50} reducedMotion={reducedMotion}>
            <View className="items-center">
              <View className="h-24 w-24 items-center justify-center rounded-pill border-2 border-brand-amber/60 bg-brand-amber/20">
                <MediaTypeIcon
                  tipo={data.topType.tipo}
                  size={44}
                  color={BRAND_COLORS.amber}
                />
              </View>
            </View>
          </StaggerReveal>

          <StaggerReveal delayMs={150} offsetY={24} reducedMotion={reducedMotion}>
            <View className="items-center gap-2">
              <Text className="text-center font-body-medium text-label-sm uppercase tracking-widest text-brand-amber">
                O que mais marcou o período
              </Text>
              <Text
                testID="rewind-top-type"
                style={{ fontSize: 42, lineHeight: 48 }}
                className="text-center font-headline text-status-on-dark"
              >
                {data.topType.labelPlural}
              </Text>
              <Text
                testID="rewind-top-type-description"
                className="mt-1 text-center font-body text-body-md text-white/85"
              >
                {verb} {data.topType.count} {noun} {participle} em{' '}
                {data.periodLabel}.
              </Text>
            </View>
          </StaggerReveal>

          <StaggerReveal delayMs={280} reducedMotion={reducedMotion}>
            <View className="items-center">
              <View className="rounded-pill border border-white/20 bg-white/10 px-4 py-2">
                <Text className="font-headline-semibold text-label-md text-status-on-dark">
                  {sharePercent}% de tudo o que você concluiu
                </Text>
              </View>
            </View>
          </StaggerReveal>
        </View>
      );
    }

    if (currentSlide === 'top_work' && data.topRatedWork) {
      const workFacts = formatWorkHighlightFacts(data.topRatedWork);
      return (
        <View
          testID="rewind-slide-top_work"
          className="flex-1 items-center justify-center gap-5 px-6"
        >
          <StaggerReveal delayMs={40} reducedMotion={reducedMotion}>
            <View className="items-center">
              <View className="flex-row items-center gap-1.5 rounded-pill bg-brand-amber px-4 py-1.5">
                <Star
                  size={13}
                  color={BRAND_COLORS.navy}
                  fill={BRAND_COLORS.navy}
                  strokeWidth={2}
                />
                <Text className="font-headline-semibold text-label-sm uppercase tracking-wider text-brand-navy">
                  Obra-prima do período · {formatRatingPtBr(data.topRatedWork.nota)} ★
                </Text>
              </View>
            </View>
          </StaggerReveal>

          <StaggerReveal delayMs={150} offsetY={26} reducedMotion={reducedMotion}>
            <View className="items-center">
              <View
                className="w-44 overflow-hidden rounded-card border-2 border-brand-amber/60"
                style={
                  Platform.OS === 'web'
                    ? ({
                        boxShadow:
                          '0 24px 60px rgba(0, 0, 0, 0.55), 0 0 36px rgba(242, 181, 58, 0.28)',
                      } as never)
                    : {
                        shadowColor: '#000000',
                        shadowOpacity: 0.45,
                        shadowRadius: 20,
                        shadowOffset: { width: 0, height: 12 },
                        elevation: 12,
                      }
                }
              >
                <CoverImage
                  uri={data.topRatedWork.coverUrl}
                  tipo={data.topRatedWork.tipo}
                  titulo={data.topRatedWork.titulo}
                />
              </View>
            </View>
          </StaggerReveal>

          <StaggerReveal delayMs={280} reducedMotion={reducedMotion}>
            <View className="items-center gap-1.5">
              <Text
                testID="rewind-top-work-title"
                numberOfLines={2}
                className="text-center font-headline text-headline-md text-status-on-dark"
              >
                {data.topRatedWork.titulo}
              </Text>
              <Text className="text-center font-body-medium text-body-sm text-white/80">
                {data.topRatedWork.criadorTexto
                  ? `${data.topRatedWork.criadorTexto} · ${ITEM_TIPO_MAP[data.topRatedWork.tipo].label}`
                  : ITEM_TIPO_MAP[data.topRatedWork.tipo].label}
              </Text>
              <View className="mt-1 flex-row flex-wrap items-center justify-center gap-2">
                <View className="flex-row items-center gap-1 rounded-pill bg-status-done px-3 py-1">
                  <Check size={12} color="#FFFFFF" strokeWidth={2.5} />
                  <Text className="font-body-medium text-label-sm text-status-on-dark">
                    Concluído
                  </Text>
                </View>
                {workFacts ? (
                  <View className="rounded-pill border border-white/20 bg-white/10 px-3 py-1">
                    <Text className="font-body-medium text-label-sm text-white/90">
                      {workFacts}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
          </StaggerReveal>
        </View>
      );
    }

    if (currentSlide === 'volume') {
      return (
        <View
          testID="rewind-slide-volume"
          className="flex-1 items-center justify-center gap-5 px-6"
        >
          <StaggerReveal delayMs={40} reducedMotion={reducedMotion}>
            <View className="items-center gap-1">
              <Text className="text-center font-body-medium text-label-sm uppercase tracking-widest text-brand-amber">
                Sua jornada em números reais
              </Text>
              <Text className="text-center font-headline text-headline-lg text-status-on-dark">
                Tempo e fôlego investidos
              </Text>
            </View>
          </StaggerReveal>

          <View className="w-full gap-3">
            {data.volumeStats.highlights.map((item, idx) => (
              <StaggerReveal
                key={item.id}
                delayMs={140 + idx * 100}
                offsetY={18}
                reducedMotion={reducedMotion}
              >
                <View className="flex-row items-center justify-between rounded-card border border-white/15 bg-white/10 px-5 py-4">
                  <Text className="font-body-medium text-body-md text-white/85">
                    {item.label}
                  </Text>
                  <Text className="font-headline text-headline-md text-brand-amber">
                    {item.valueText}
                  </Text>
                </View>
              </StaggerReveal>
            ))}
          </View>
        </View>
      );
    }

    if (currentSlide === 'badges') {
      return (
        <View
          testID="rewind-slide-badges"
          className="flex-1 items-center justify-center gap-5 px-6"
        >
          <StaggerReveal delayMs={40} reducedMotion={reducedMotion}>
            <View className="items-center gap-2">
              <View className="flex-row items-center gap-1.5 rounded-pill border border-brand-amber/50 bg-brand-amber/15 px-3.5 py-1.5">
                <Award size={14} color={BRAND_COLORS.amber} strokeWidth={2.2} />
                <Text className="font-body-medium text-label-sm uppercase tracking-widest text-brand-amber">
                  Conquistas desbloqueadas
                </Text>
              </View>
              <Text className="text-center font-headline text-headline-lg text-status-on-dark">
                Marcos de {data.year}
              </Text>
            </View>
          </StaggerReveal>

          <View className="w-full flex-row flex-wrap justify-center gap-3">
            {data.unlockedBadges.slice(0, 4).map((badge, idx) => (
              <StaggerReveal
                key={badge.id}
                delayMs={140 + idx * 90}
                reducedMotion={reducedMotion}
                className="items-center"
              >
                <View className="w-full flex-row items-center gap-3 rounded-card border border-white/15 bg-white/10 px-4 py-3">
                  <BadgeArtwork
                    badgeId={badge.id}
                    tier={badge.tier}
                    size={54}
                  />
                  <View className="min-w-0 flex-1">
                    <Text
                      numberOfLines={1}
                      className="font-headline-semibold text-title-md text-status-on-dark"
                    >
                      {badge.name}
                    </Text>
                    <Text className="font-body text-label-sm text-white/80">
                      Nível {badge.tierLabel}
                    </Text>
                  </View>
                </View>
              </StaggerReveal>
            ))}
          </View>
        </View>
      );
    }

    // Slide final: Pôster 9:16 + Folha de Compartilhamento Social
    return (
      <ScrollView
        testID="rewind-slide-outro"
        className="flex-1"
        contentContainerClassName="flex-grow justify-between gap-4 px-5 pb-4 pt-2"
        showsVerticalScrollIndicator={false}
      >
        {/* Pôster Editorial Estilo Spotify Wrapped */}
        <StaggerReveal delayMs={40} reducedMotion={reducedMotion}>
          <View
            testID="rewind-share-poster"
            className="gap-3.5 rounded-card border border-white/20 bg-brand-navy/85 p-4"
            style={
              Platform.OS === 'web'
                ? ({
                    boxShadow: '0 20px 50px rgba(0, 0, 0, 0.45)',
                  } as never)
                : undefined
            }
          >
            {/* Topo do pôster */}
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-row items-center gap-2">
                <View className="h-5 w-1.5 rounded-pill bg-brand-amber" />
                <Text className="font-headline text-title-md text-status-on-dark">
                  trilou
                </Text>
              </View>
              <View className="rounded-pill border border-brand-amber/50 bg-brand-amber/15 px-2.5 py-1">
                <Text className="font-body-medium text-label-sm uppercase tracking-wider text-brand-amber">
                  Rewind · {data.periodLabel}
                </Text>
              </View>
            </View>

            {/* Números principais + capa da obra-prima */}
            <View className="flex-row items-center gap-3.5">
              <View className="min-w-0 flex-1 gap-1">
                <Text className="font-headline text-display-lg text-status-on-dark">
                  {data.completedCount}
                </Text>
                <Text className="font-headline-semibold text-body-md text-white/90">
                  {data.completedCount === 1
                    ? 'obra concluída'
                    : 'obras concluídas'}
                </Text>
                {data.averageRating !== null ? (
                  <Text className="font-body-medium text-label-sm text-brand-amber">
                    ★ Média {formatRatingPtBr(data.averageRating)}/5
                  </Text>
                ) : null}
              </View>

              {data.topRatedWork ? (
                <View className="w-16 overflow-hidden rounded-cover border border-brand-amber/50">
                  <CoverImage
                    uri={data.topRatedWork.coverUrl}
                    tipo={data.topRatedWork.tipo}
                    titulo={data.topRatedWork.titulo}
                  />
                </View>
              ) : null}
            </View>

            {/* Mini grade de destaques reais */}
            <View className="gap-1.5 border-t border-white/15 pt-3">
              {data.topType ? (
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="font-body text-label-sm text-white/70">
                    Tipo favorito
                  </Text>
                  <Text className="font-headline-semibold text-label-sm text-status-on-dark">
                    {data.topType.labelPlural}
                  </Text>
                </View>
              ) : null}
              {data.topRatedWork ? (
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="font-body text-label-sm text-white/70">
                    Obra-prima
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="max-w-[65%] font-headline-semibold text-label-sm text-status-on-dark"
                  >
                    {data.topRatedWork.titulo} ({formatRatingPtBr(data.topRatedWork.nota)}★)
                  </Text>
                </View>
              ) : null}
              {data.volumeStats.highlights.length > 0 ? (
                <Text className="pt-1 font-body-medium text-label-sm text-white/85">
                  {data.volumeStats.highlights
                    .map((h) => `${h.valueText} (${h.label.toLowerCase()})`)
                    .join(' · ')}
                </Text>
              ) : null}
            </View>

            <View className="flex-row items-center justify-between border-t border-white/10 pt-2">
              <Text className="font-body-medium text-label-sm text-white/75">
                {username ? `@${username}` : 'Minha jornada cultural'}
              </Text>
              <Text className="font-headline-semibold text-label-sm text-brand-amber">
                trilou.app
              </Text>
            </View>
          </View>
        </StaggerReveal>

        {/* Folha de Compartilhamento Social (Instagram, WhatsApp, Facebook, X, PNG, Copiar) */}
        <StaggerReveal delayMs={180} reducedMotion={reducedMotion}>
          <View
            testID="rewind-share-sheet"
            className="gap-3 rounded-card border border-white/15 bg-black/35 p-4"
          >
            <Text className="text-center font-headline-semibold text-label-md text-status-on-dark">
              Compartilhar seu Rewind
            </Text>

            {shareError ? (
              <View
                accessibilityRole="alert"
                className="rounded-cover border border-error bg-error/20 px-3 py-2"
              >
                <Text className="text-center font-body-medium text-label-sm text-status-on-dark">
                  {shareError}
                </Text>
              </View>
            ) : null}

            {/* Botões de redes sociais (grade 2x2) */}
            <View className="gap-2">
              <View className="flex-row gap-2">
                <Pressable
                  onPress={() => void handleShareChannel('instagram')}
                  disabled={Boolean(busyChannel)}
                  accessibilityRole="button"
                  accessibilityLabel="Compartilhar no Instagram Stories"
                  testID="rewind-share-instagram"
                  className="min-h-[44px] flex-1 flex-row items-center justify-center gap-2 rounded-pill border border-white/20 bg-brand-wine px-3 py-2.5 hover:opacity-90 active:opacity-80"
                >
                  <Camera size={16} color="#FFFFFF" strokeWidth={2.2} />
                  <Text
                    numberOfLines={1}
                    className="font-body-medium text-label-sm text-status-on-dark"
                  >
                    {busyChannel === 'instagram' ? 'Gerando...' : 'Instagram'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => void handleShareChannel('whatsapp')}
                  disabled={Boolean(busyChannel)}
                  accessibilityRole="button"
                  accessibilityLabel="Compartilhar no WhatsApp"
                  testID="rewind-share-whatsapp"
                  style={{ backgroundColor: STATUS_TOKENS.concluido.backgroundColor }}
                  className="min-h-[44px] flex-1 flex-row items-center justify-center gap-2 rounded-pill border border-white/20 px-3 py-2.5 hover:opacity-90 active:opacity-80"
                >
                  <MessageCircle size={16} color="#FFFFFF" strokeWidth={2.2} />
                  <Text
                    numberOfLines={1}
                    className="font-body-medium text-label-sm text-status-on-dark"
                  >
                    WhatsApp
                  </Text>
                </Pressable>
              </View>

              <View className="flex-row gap-2">
                <Pressable
                  onPress={() => void handleShareChannel('facebook')}
                  disabled={Boolean(busyChannel)}
                  accessibilityRole="button"
                  accessibilityLabel="Compartilhar no Facebook"
                  testID="rewind-share-facebook"
                  style={{ backgroundColor: STATUS_TOKENS.quero_consumir.backgroundColor }}
                  className="min-h-[44px] flex-1 flex-row items-center justify-center gap-2 rounded-pill border border-white/20 px-3 py-2.5 hover:opacity-90 active:opacity-80"
                >
                  <Globe size={16} color="#FFFFFF" strokeWidth={2.2} />
                  <Text
                    numberOfLines={1}
                    className="font-body-medium text-label-sm text-status-on-dark"
                  >
                    Facebook
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => void handleShareChannel('x')}
                  disabled={Boolean(busyChannel)}
                  accessibilityRole="button"
                  accessibilityLabel="Compartilhar no X"
                  testID="rewind-share-x"
                  className="min-h-[44px] flex-1 flex-row items-center justify-center gap-2 rounded-pill border border-white/25 bg-white/15 px-3 py-2.5 hover:bg-white/20 active:opacity-80"
                >
                  <Share2 size={15} color="#FFFFFF" strokeWidth={2.2} />
                  <Text
                    numberOfLines={1}
                    className="font-body-medium text-label-sm text-status-on-dark"
                  >
                    X (Twitter)
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Ação principal: Baixar Card PNG 9:16 + Copiar texto */}
            <View className="flex-row gap-2">
              <Pressable
                onPress={() => void handleShareChannel('download')}
                disabled={Boolean(busyChannel)}
                accessibilityRole="button"
                accessibilityLabel="Baixar card Stories 9 por 16 em PNG"
                testID="rewind-share-download"
                className="min-h-[44px] flex-1 flex-row items-center justify-center gap-2 rounded-pill bg-brand-amber px-4 py-2.5 hover:opacity-90 active:opacity-80"
              >
                <Download size={16} color={BRAND_COLORS.navy} strokeWidth={2.2} />
                <Text
                  numberOfLines={1}
                  className="font-headline-semibold text-label-sm text-brand-navy"
                >
                  {busyChannel === 'download'
                    ? 'Gerando PNG...'
                    : 'Baixar Card PNG'}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => void handleShareChannel('copy')}
                disabled={Boolean(busyChannel)}
                accessibilityRole="button"
                accessibilityLabel="Copiar texto do Rewind"
                testID="rewind-share-button"
                className="min-h-[44px] flex-row items-center justify-center gap-1.5 rounded-pill border border-white/25 bg-white/10 px-4 py-2.5 hover:bg-white/20 active:opacity-80"
              >
                <Copy size={15} color="#FFFFFF" strokeWidth={2.2} />
                <Text className="font-body-medium text-label-sm text-status-on-dark">
                  Copiar
                </Text>
              </Pressable>
            </View>
          </View>
        </StaggerReveal>
      </ScrollView>
    );
  };

  const storyCanvas = (
    <View
      testID="rewind-story-canvas"
      className={
        isDesktop
          ? 'relative w-full overflow-hidden rounded-[28px] border border-white/15'
          : 'relative flex-1 w-full overflow-hidden'
      }
      style={
        isDesktop
          ? {
              width: 405,
              maxWidth: '92%',
              height: '100%',
              maxHeight: 720,
              ...(Platform.OS === 'web'
                ? ({
                    boxShadow: '0 32px 80px rgba(0, 0, 0, 0.65)',
                  } as never)
                : {}),
            }
          : { flex: 1 }
      }
    >
      {/* Fundo cinematográfico animado */}
      <RewindSlideArtwork slide={currentSlide} />

      {/* Zonas invisíveis de toque estilo Stories (apenas nos slides anteriores ao share sheet) */}
      {!isLast ? (
        <View
          pointerEvents="box-none"
          aria-hidden
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[StyleSheet.absoluteFill, { zIndex: 10, flexDirection: 'row' }]}
        >
          <Pressable
            onPress={handlePrev}
            onLongPress={() => setHolding(true)}
            onPressOut={() => setHolding(false)}
            delayLongPress={220}
            accessible={false}
            aria-hidden
            accessibilityElementsHidden
            tabIndex={-1}
            style={{ width: '32%', height: '100%' }}
          />
          <Pressable
            onPress={handleNext}
            onLongPress={() => setHolding(true)}
            onPressOut={() => setHolding(false)}
            delayLongPress={220}
            accessible={false}
            aria-hidden
            accessibilityElementsHidden
            tabIndex={-1}
            style={{ width: '68%', height: '100%' }}
          />
        </View>
      ) : null}

      {/* Conteúdo sobreposto ao fundo */}
      <View
        pointerEvents="box-none"
        className="flex-1 justify-between"
        style={{
          zIndex: 20,
          paddingTop: isDesktop ? 16 : Math.max(16, insets.top + 8),
          paddingBottom: isDesktop ? 16 : Math.max(16, insets.bottom + 8),
        }}
      >
        {/* Topo: Barras segmentadas estilo Stories + Cabeçalho */}
        <View className="gap-3 px-4">
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            className="flex-row gap-1.5"
          >
            {data.slides.map((kind, idx) => (
              <StoryProgressSegment
                key={kind}
                slideKey={slideKey}
                state={
                  idx < safeIndex
                    ? 'done'
                    : idx === safeIndex
                      ? 'active'
                      : 'pending'
                }
                paused={isEffectivelyPaused}
                reducedMotion={reducedMotion}
                autoAdvance={isAutoAdvanceEnabled}
              />
            ))}
          </View>

          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-2">
              <View className="h-4 w-1 rounded-pill bg-brand-amber" />
              <Text
                accessibilityRole="header"
                numberOfLines={1}
                className="font-headline-semibold text-label-md uppercase tracking-wider text-status-on-dark"
              >
                Rewind · {data.periodLabel}
              </Text>
            </View>

            <View className="flex-row items-center gap-1.5">
              {!isLast && !reducedMotion ? (
                <Pressable
                  onPress={() => setPaused((prev) => !prev)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    paused ? 'Continuar Rewind' : 'Pausar Rewind'
                  }
                  testID="rewind-pause-button"
                  className="min-h-[44px] min-w-[44px] items-center justify-center rounded-pill bg-black/30 hover:bg-black/45 active:bg-black/55"
                >
                  {paused ? (
                    <Play size={18} color="#F7F5F0" strokeWidth={2.2} />
                  ) : (
                    <Pause size={18} color="#F7F5F0" strokeWidth={2.2} />
                  )}
                </Pressable>
              ) : null}

              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Fechar Rewind"
                testID="rewind-close-button"
                className="min-h-[44px] min-w-[44px] items-center justify-center rounded-pill bg-black/30 hover:bg-black/45 active:bg-black/55"
              >
                <X size={20} color="#F7F5F0" strokeWidth={2.2} />
              </Pressable>
            </View>
          </View>
        </View>

        {/* Corpo do slide atual: `key={slideKey}` garante coreografia em toda troca;
            `pointerEvents="none"` em slides informativos libera toque nas zonas Stories */}
        <View
          key={slideKey}
          testID="rewind-slide-body-wrapper"
          pointerEvents={isLast ? 'auto' : 'none'}
          className="min-h-0 flex-1"
        >
          {renderSlideBody()}
        </View>

        {/* Rodapé de navegação acessível */}
        <View className="gap-2 px-4 pt-2">
          {!isLast ? (
            <View className="flex-row items-center justify-between gap-2">
              <Pressable
                onPress={handlePrev}
                disabled={isFirst}
                accessibilityRole="button"
                accessibilityLabel="Slide anterior"
                testID="rewind-prev-button"
                className={`min-h-[44px] min-w-[44px] flex-row items-center justify-center gap-1 rounded-pill border border-white/20 bg-black/30 px-3.5 ${
                  isFirst ? 'opacity-40' : 'hover:bg-black/45 active:bg-black/55'
                }`}
              >
                <ChevronLeft size={16} color="#F7F5F0" strokeWidth={2.2} />
                <Text className="font-body-medium text-label-sm text-status-on-dark">
                  Anterior
                </Text>
              </Pressable>

              <Pressable
                onPress={handleJumpToShare}
                accessibilityRole="button"
                accessibilityLabel="Ir para compartilhar Rewind"
                testID="rewind-jump-share-button"
                className="min-h-[44px] flex-row items-center justify-center gap-1.5 rounded-pill border border-white/20 bg-black/30 px-3.5 hover:bg-black/45"
              >
                <Share2 size={14} color={BRAND_COLORS.amber} strokeWidth={2.2} />
                <Text className="font-body-medium text-label-sm text-status-on-dark">
                  {safeIndex + 1}/{totalSlides}
                </Text>
              </Pressable>

              <Pressable
                onPress={handleNext}
                accessibilityRole="button"
                accessibilityLabel="Próximo slide"
                testID="rewind-next-button"
                className="min-h-[44px] flex-row items-center justify-center gap-1 rounded-pill bg-brand-amber px-4 hover:opacity-90 active:opacity-80"
              >
                <Text className="font-headline-semibold text-label-sm text-brand-navy">
                  Próximo
                </Text>
                <ChevronRight size={16} color={BRAND_COLORS.navy} strokeWidth={2.4} />
              </Pressable>
            </View>
          ) : (
            <View className="flex-row items-center justify-between gap-2">
              <Pressable
                onPress={handlePrev}
                disabled={isFirst}
                accessibilityRole="button"
                accessibilityLabel="Slide anterior"
                testID="rewind-prev-button"
                className="min-h-[44px] flex-row items-center justify-center gap-1 rounded-pill border border-white/20 bg-black/30 px-4 hover:bg-black/45"
              >
                <ChevronLeft size={16} color="#F7F5F0" strokeWidth={2.2} />
                <Text className="font-body-medium text-label-sm text-status-on-dark">
                  Voltar
                </Text>
              </Pressable>

              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Concluir e fechar Rewind"
                testID="rewind-next-button"
                className="min-h-[44px] flex-row items-center justify-center gap-1.5 rounded-pill border border-white/25 bg-white/15 px-5 hover:bg-white/25"
              >
                <Text className="font-headline-semibold text-label-sm text-status-on-dark">
                  Concluir
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </View>
  );

  return (
    <Modal
      visible={visible}
      transparent={!isDesktop ? false : true}
      statusBarTranslucent
      animationType={reducedMotion ? 'none' : 'fade'}
      onRequestClose={onClose}
    >
      <View
        accessibilityViewIsModal
        testID="rewind-modal"
        style={{
          flex: 1,
          backgroundColor: palette.desktopBackdrop,
        }}
      >
        {isDesktop ? (
          /* Palco cinematográfico full-screen no Desktop (Stitch RewindPalcoDesktop) */
          <View className="flex-1 justify-between px-8 py-5">
            {/* Barra superior de ações rápidas */}
            <View className="flex-row items-center justify-between gap-4">
              <View className="flex-row items-center gap-2.5">
                <View className="h-6 w-1.5 rounded-pill bg-brand-amber" />
                <Text className="font-headline text-title-md text-status-on-dark">
                  Trilou Rewind
                </Text>
                <Text className="font-body text-body-sm text-white/65">
                  · {data.periodLabel}
                </Text>
              </View>

              <View className="flex-row items-center gap-2">
                <Pressable
                  onPress={() => void handleShareChannel('download')}
                  disabled={Boolean(busyChannel)}
                  accessibilityRole="button"
                  accessibilityLabel="Baixar card PNG do Rewind"
                  className="min-h-[44px] flex-row items-center gap-2 rounded-pill bg-brand-amber px-4 hover:opacity-90"
                >
                  <Download size={15} color={BRAND_COLORS.navy} strokeWidth={2.2} />
                  <Text className="font-headline-semibold text-label-sm text-brand-navy">
                    Baixar Card PNG
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleJumpToShare}
                  accessibilityRole="button"
                  accessibilityLabel="Abrir opções de compartilhamento"
                  className="min-h-[44px] flex-row items-center gap-2 rounded-pill border border-white/20 bg-white/10 px-4 hover:bg-white/20"
                >
                  <Share2 size={15} color="#F7F5F0" strokeWidth={2} />
                  <Text className="font-body-medium text-label-sm text-status-on-dark">
                    Compartilhar
                  </Text>
                </Pressable>

                <Pressable
                  onPress={onClose}
                  accessibilityRole="button"
                  accessibilityLabel="Fechar palco do Rewind"
                  className="min-h-[44px] min-w-[44px] items-center justify-center rounded-pill border border-white/20 bg-white/10 hover:bg-white/20"
                >
                  <X size={18} color="#F7F5F0" strokeWidth={2.2} />
                </Pressable>
              </View>
            </View>

            {/* Centro: Setas laterais + Canvas 9:16 em destaque */}
            <View className="flex-1 flex-row items-center justify-center gap-8">
              <Pressable
                onPress={handlePrev}
                disabled={isFirst}
                accessibilityRole="button"
                accessibilityLabel="Voltar capítulo do Rewind"
                className={`h-12 w-12 items-center justify-center rounded-pill border border-white/20 bg-white/10 ${
                  isFirst ? 'opacity-30' : 'hover:bg-white/20'
                }`}
              >
                <ChevronLeft size={24} color="#F7F5F0" strokeWidth={2.2} />
              </Pressable>

              {storyCanvas}

              <Pressable
                onPress={handleNext}
                accessibilityRole="button"
                accessibilityLabel={
                  isLast ? 'Fechar Rewind' : 'Avançar capítulo do Rewind'
                }
                className="h-12 w-12 items-center justify-center rounded-pill border border-white/20 bg-white/10 hover:bg-white/20"
              >
                <ChevronRight size={24} color="#F7F5F0" strokeWidth={2.2} />
              </Pressable>
            </View>

            {/* Rodapé desktop: capítulos clicáveis + atalhos de teclado */}
            <View className="flex-row items-center justify-between gap-4">
              <View className="flex-row flex-wrap items-center gap-2">
                {data.slides.map((kind, idx) => {
                  const active = idx === safeIndex;
                  return (
                    <Pressable
                      key={kind}
                      onPress={() => {
                        setShareError(null);
                        setSlideIndex(idx);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Ir para capítulo ${SLIDE_CHAPTER_LABELS[kind]}`}
                      className={`min-h-[44px] items-center justify-center rounded-pill px-4 ${
                        active
                          ? 'bg-brand-amber'
                          : 'border border-white/15 bg-white/10 hover:bg-white/20'
                      }`}
                    >
                      <Text
                        className={`font-body-medium text-label-sm ${
                          active ? 'text-brand-navy' : 'text-white/85'
                        }`}
                      >
                        {SLIDE_CHAPTER_LABELS[kind]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text className="font-body text-label-sm text-white/60">
                ← → Navegar · Espaço Pausar · Esc Fechar
              </Text>
            </View>
          </View>
        ) : (
          /* Mobile: 100% tela cheia edge-to-edge */
          storyCanvas
        )}

        {/* Live region e aviso flutuante interno ao Modal (visível sobre portal nativo e dentro de aria-modal na web) */}
        <View
          accessible={false}
          accessibilityLiveRegion="polite"
          aria-live="polite"
          aria-atomic="true"
          testID="rewind-modal-live-region"
          style={{
            position: 'absolute',
            width: 1,
            height: 1,
            overflow: 'hidden',
            opacity: 0,
          }}
        >
          <Text>{modalNotice ?? ''}</Text>
        </View>

        {modalNotice ? (
          <View
            pointerEvents="box-none"
            className={
              isDesktop
                ? 'absolute bottom-6 right-8 z-50 max-w-sm'
                : 'absolute inset-x-4 bottom-20 z-50 items-center'
            }
          >
            <View
              testID="rewind-modal-notice"
              className="flex-row items-center gap-2.5 rounded-card border border-brand-amber/60 bg-brand-navy px-4 py-3"
              style={
                Platform.OS === 'web'
                  ? ({
                      boxShadow: '0 14px 34px rgba(0, 0, 0, 0.48)',
                    } as never)
                  : undefined
              }
            >
              <Check size={16} color={BRAND_COLORS.amber} strokeWidth={2.5} />
              <Text className="flex-1 font-body-medium text-body-sm text-status-on-dark">
                {modalNotice}
              </Text>
              <Pressable
                onPress={() => setModalNotice(null)}
                accessibilityRole="button"
                accessibilityLabel="Fechar aviso do Rewind"
                className="min-h-[44px] min-w-[44px] items-center justify-center rounded-pill hover:bg-white/10"
              >
                <X size={16} color="#F7F5F0" strokeWidth={2.2} />
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}
