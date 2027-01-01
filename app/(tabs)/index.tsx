import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  Check,
  Compass,
  Copy,
  Library,
  Plus,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react-native';

import { ActivityFeedCard } from '@/components/ActivityFeedCard';
import { InProgressCard } from '@/components/InProgressCard';
import { FadeInView, SkeletonShimmer } from '@/components/MotionPrimitives';
import { ThemeToggleButton } from '@/components/ThemeToggleButton';
import { useOptionalAuth } from '@/lib/auth';
import { fetchUserLibrary, subscribeLibraryChanged } from '@/lib/library';
import {
  DESKTOP_MAX_WIDTH_CLASS,
  useResponsiveLayout,
} from '@/lib/responsive';
import type { LibraryEntry } from '@/lib/library-schemas';
import {
  copyOrShareInviteLink,
  fetchFriendsActivityFeed,
  fetchPendingFollowRequestsCount,
  notifyReactionChanged,
  subscribeReactionChanged,
  subscribeSocialChanged,
  toggleReaction,
} from '@/lib/social';
import {
  applyOptimisticReaction,
  type ActivityFeedItem,
  type ReactionTipo,
} from '@/lib/social-schemas';
import { useTheme } from '@/lib/theme';
import { STATUS_TOKENS } from '@/lib/theme-tokens';

const SKELETON_ITEMS = [0, 1, 2] as const;

type HomeTabKey = 'em_andamento' | 'atividade';

export default function InicioScreen() {
  const insets = useSafeAreaInsets();
  const { colors, brand, isDark } = useTheme();
  const { isDesktop, isWideDesktop } = useResponsiveLayout();
  const auth = useOptionalAuth();
  const userId = auth?.user?.id ?? null;
  const myUsername = auth?.profile?.username ?? null;

  const [activeTab, setActiveTab] = useState<HomeTabKey>('em_andamento');
  const [hasSwitchedTab, setHasSwitchedTab] = useState(false);

  // Estado da aba "Em andamento"
  const [homeState, setHomeState] = useState<{
    readonly ownerId: string | null;
    readonly entries: LibraryEntry[];
    readonly hasLoaded: boolean;
    readonly error: string | null;
  }>({
    ownerId: null,
    entries: [],
    hasLoaded: false,
    error: null,
  });
  const [loadedForKey, setLoadedForKey] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Estado da aba "Atividade" (feed de amigos + reações + paginação)
  const [activityState, setActivityState] = useState<{
    readonly ownerId: string | null;
    readonly items: ActivityFeedItem[];
    readonly hasAcceptedFollowings: boolean;
    readonly hasMore: boolean;
    readonly hasLoaded: boolean;
    readonly error: string | null;
  }>({
    ownerId: null,
    items: [],
    hasAcceptedFollowings: false,
    hasMore: false,
    hasLoaded: false,
    error: null,
  });
  const [activityLoadedKey, setActivityLoadedKey] = useState<string | null>(
    null
  );
  const [activityReloadNonce, setActivityReloadNonce] = useState(0);
  const [activityLimit, setActivityLimit] = useState(20);
  const [activityLiveAnnouncement, setActivityLiveAnnouncement] = useState<
    string | null
  >(null);
  const [busyReactionIds, setBusyReactionIds] = useState<
    Readonly<Record<string, boolean>>
  >({});
  const [activityActionError, setActivityActionError] = useState<string | null>(
    null
  );
  const [activityActionSuccess, setActivityActionSuccess] = useState<
    string | null
  >(null);

  // Badge de solicitações pendentes no atalho social do cabeçalho
  const [pendingBadgeState, setPendingBadgeState] = useState<{
    readonly ownerId: string | null;
    readonly count: number;
  }>({
    ownerId: null,
    count: 0,
  });
  const [socialNonce, setSocialNonce] = useState(0);

  const requestIdRef = useRef(0);
  const activityReqIdRef = useRef(0);
  const badgeReqIdRef = useRef(0);
  const reactionLockRef = useRef<Set<string>>(new Set());

  const loadKey = userId ? `${userId}:${reloadNonce}` : null;
  const hasOwnerHome = Boolean(
    userId && homeState.ownerId === userId && homeState.hasLoaded
  );
  const isLoading = Boolean(loadKey && loadedForKey !== loadKey && !hasOwnerHome);

  const activityLoadKey =
    userId && activeTab === 'atividade'
      ? `${userId}:${activityReloadNonce}:${activityLimit}`
      : null;
  const hasOwnerActivity = Boolean(
    userId && activityState.ownerId === userId && activityState.hasLoaded
  );
  const isActivityLoading = Boolean(
    activityLoadKey &&
      activityLoadedKey !== activityLoadKey &&
      !hasOwnerActivity
  );
  const isFetchingActivity = Boolean(
    activityLoadKey && activityLoadedKey !== activityLoadKey
  );

  useEffect(() => {
    return subscribeLibraryChanged(() => {
      setReloadNonce((prev) => prev + 1);
    });
  }, []);

  useEffect(() => {
    return subscribeSocialChanged(() => {
      setSocialNonce((prev) => prev + 1);
      setActivityReloadNonce((prev) => prev + 1);
    });
  }, []);

  useEffect(() => {
    return subscribeReactionChanged(({ registroId, summary }) => {
      setActivityState((prev) => {
        if (!prev.items.some((item) => item.registroId === registroId)) {
          return prev;
        }
        return {
          ...prev,
          items: prev.items.map((item) =>
            item.registroId === registroId
              ? { ...item, reactions: summary }
              : item
          ),
        };
      });
    });
  }, []);

  // Carrega badge de solicitações pendentes silenciosamente (não bloqueia o Início)
  useEffect(() => {
    const reqId = ++badgeReqIdRef.current;

    if (!userId) {
      void Promise.resolve().then(() => {
        if (reqId !== badgeReqIdRef.current) return;
        setPendingBadgeState({ ownerId: null, count: 0 });
      });
      return;
    }

    void fetchPendingFollowRequestsCount(userId)
      .then((res) => {
        if (reqId !== badgeReqIdRef.current || !res.ok) return;
        setPendingBadgeState({
          ownerId: userId,
          count: res.count,
        });
      })
      .catch(() => {
        // Falha silenciosa no contador auxiliar do cabeçalho
      });
  }, [userId, socialNonce]);

  // Carrega itens em andamento do usuário
  useEffect(() => {
    const requestId = ++requestIdRef.current;

    if (!userId || !loadKey) {
      void Promise.resolve().then(() => {
        if (requestId !== requestIdRef.current) return;
        setHomeState({
          ownerId: null,
          entries: [],
          hasLoaded: false,
          error: null,
        });
        setLoadedForKey(null);
      });
      return;
    }

    void fetchUserLibrary(userId, { status: 'em_andamento' })
      .then((result) => {
        if (requestId !== requestIdRef.current) return;
        if (!result.ok) {
          setHomeState((prev) => {
            if (prev.ownerId === userId && prev.hasLoaded) {
              return prev;
            }
            return {
              ownerId: userId,
              entries: [],
              hasLoaded: false,
              error:
                result.error ??
                'Não foi possível carregar seus itens em andamento.',
            };
          });
          setLoadedForKey(loadKey);
          return;
        }
        setHomeState({
          ownerId: userId,
          entries: result.entries,
          hasLoaded: true,
          error: null,
        });
        setLoadedForKey(loadKey);
      })
      .catch(() => {
        if (requestId !== requestIdRef.current) return;
        setHomeState((prev) => {
          if (prev.ownerId === userId && prev.hasLoaded) {
            return prev;
          }
          return {
            ownerId: userId,
            entries: [],
            hasLoaded: false,
            error:
              'Não foi possível carregar seus itens em andamento. Verifique sua conexão e tente novamente.',
          };
        });
        setLoadedForKey(loadKey);
      });
  }, [userId, loadKey]);

  // Carrega feed de atividade de amigos quando a aba "Atividade" está ativa
  useEffect(() => {
    const reqId = ++activityReqIdRef.current;

    if (!userId) {
      void Promise.resolve().then(() => {
        if (reqId !== activityReqIdRef.current) return;
        setActivityState({
          ownerId: null,
          items: [],
          hasAcceptedFollowings: false,
          hasMore: false,
          hasLoaded: false,
          error: null,
        });
        setActivityLoadedKey(null);
      });
      return;
    }

    if (!activityLoadKey) {
      return;
    }

    void fetchFriendsActivityFeed(userId, { limit: activityLimit })
      .then((res) => {
        if (reqId !== activityReqIdRef.current) return;
        if (!res.ok) {
          setActivityState((prev) => {
            if (prev.ownerId === userId && prev.hasLoaded) {
              setActivityActionError(
                res.error ??
                  'Não foi possível atualizar as atividades dos seus amigos.'
              );
              return prev;
            }
            return {
              ownerId: userId,
              items: [],
              hasAcceptedFollowings: res.hasAcceptedFollowings,
              hasMore: false,
              hasLoaded: false,
              error:
                res.error ??
                'Não foi possível carregar as atividades dos seus amigos.',
            };
          });
          setActivityLiveAnnouncement(null);
          setActivityLoadedKey(activityLoadKey);
          return;
        }
        setActivityState({
          ownerId: userId,
          items: res.items,
          hasAcceptedFollowings: res.hasAcceptedFollowings,
          hasMore: Boolean(res.hasMore),
          hasLoaded: true,
          error: null,
        });
        setActivityLiveAnnouncement(null);
        setActivityLoadedKey(activityLoadKey);
      })
      .catch(() => {
        if (reqId !== activityReqIdRef.current) return;
        setActivityState((prev) => {
          if (prev.ownerId === userId && prev.hasLoaded) {
            setActivityActionError(
              'Não foi possível atualizar as atividades. Verifique sua conexão e tente novamente.'
            );
            return prev;
          }
          return {
            ownerId: userId,
            items: [],
            hasAcceptedFollowings: false,
            hasMore: false,
            hasLoaded: false,
            error:
              'Não foi possível carregar as atividades. Verifique sua conexão e tente novamente.',
          };
        });
        setActivityLiveAnnouncement(null);
        setActivityLoadedKey(activityLoadKey);
      });
  }, [userId, activityLoadKey, activityLimit]);

  const inProgressEntries = useMemo(() => {
    if (!userId || homeState.ownerId !== userId) return [];
    return homeState.entries.filter((entry) => entry.status === 'em_andamento');
  }, [userId, homeState]);

  const errorMessage =
    userId && homeState.ownerId === userId && !homeState.hasLoaded
      ? homeState.error
      : null;

  const activityItems = useMemo(() => {
    if (!userId || activityState.ownerId !== userId) return [];
    return activityState.items;
  }, [userId, activityState]);

  const activityErrorMessage =
    userId && activityState.ownerId === userId && !activityState.hasLoaded
      ? activityState.error
      : null;

  const pendingRequestsCount =
    userId && pendingBadgeState.ownerId === userId
      ? pendingBadgeState.count
      : 0;

  const firstName = useMemo(() => {
    const raw = auth?.profile?.nome?.trim();
    if (!raw) return null;
    return raw.split(/\s+/)[0] ?? null;
  }, [auth?.profile?.nome]);

  const handleRetryHome = useCallback(() => {
    setHomeState({
      ownerId: null,
      entries: [],
      hasLoaded: false,
      error: null,
    });
    setLoadedForKey(null);
    setReloadNonce((prev) => prev + 1);
  }, []);

  const handleRetryActivity = useCallback(() => {
    setActivityActionError(null);
    setActivityState({
      ownerId: null,
      items: [],
      hasAcceptedFollowings: false,
      hasMore: false,
      hasLoaded: false,
      error: null,
    });
    setActivityLoadedKey(null);
    setActivityReloadNonce((prev) => prev + 1);
  }, []);

  const handleRefreshActivity = useCallback(() => {
    setActivityActionError(null);
    setActivityLiveAnnouncement('Atualizando feed de atividades...');
    setActivityReloadNonce((prev) => prev + 1);
  }, []);

  const handleOpenJourney = useCallback((jornadaId: string) => {
    router.push({
      pathname: '/jornada/[id]',
      params: { id: jornadaId },
    });
  }, []);

  const handleOpenAuthor = useCallback((username: string) => {
    router.push({
      pathname: '/u/[username]',
      params: { username },
    });
  }, []);

  const handleCopyInvite = useCallback(async () => {
    if (!myUsername) {
      router.push('/social');
      return;
    }
    setActivityActionError(null);
    setActivityActionSuccess(null);
    const res = await copyOrShareInviteLink(myUsername);
    if (!res.ok) {
      setActivityActionError(
        res.error ?? 'Não foi possível copiar seu link de convite.'
      );
      return;
    }
    setActivityActionSuccess(
      res.mode === 'copied'
        ? 'Link de convite copiado para a área de transferência.'
        : 'Link de convite pronto para compartilhar.'
    );
  }, [myUsername]);

  const handleToggleReaction = useCallback(
    async (registroId: string, tipo: ReactionTipo) => {
      if (!userId || reactionLockRef.current.has(registroId)) return;
      const target = activityItems.find(
        (item) => item.registroId === registroId
      );
      if (!target) return;

      const previousSummary = target.reactions;
      const { nextSummary } = applyOptimisticReaction(previousSummary, tipo);

      reactionLockRef.current.add(registroId);
      setActivityActionError(null);
      setBusyReactionIds((prev) => ({ ...prev, [registroId]: true }));
      setActivityState((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.registroId === registroId
            ? { ...item, reactions: nextSummary }
            : item
        ),
      }));

      const rollback = (message: string) => {
        setActivityState((prev) => ({
          ...prev,
          items: prev.items.map((item) =>
            item.registroId === registroId
              ? { ...item, reactions: previousSummary }
              : item
          ),
        }));
        setActivityActionError(message);
      };

      try {
        const res = await toggleReaction(
          userId,
          registroId,
          tipo,
          previousSummary.myReaction
        );

        if (!res.ok) {
          rollback(res.error ?? 'Não foi possível atualizar sua reação agora.');
          return;
        }

        notifyReactionChanged({ registroId, summary: nextSummary });
      } catch {
        rollback(
          'Não foi possível atualizar sua reação agora. Verifique sua conexão e tente novamente.'
        );
      } finally {
        reactionLockRef.current.delete(registroId);
        setBusyReactionIds((prev) => {
          const next = { ...prev };
          delete next[registroId];
          return next;
        });
      }
    },
    [userId, activityItems]
  );

  const whiteOnWine = STATUS_TOKENS.desistido.textColor;

  const tabsControl = isDesktop ? (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="Visão do Início"
      testID="inicio-tabs-underline"
      className="flex-row border-b border-border bg-surface"
    >
      {(
        [
          { key: 'em_andamento', label: 'Em andamento' },
          { key: 'atividade', label: 'Atividade' },
        ] as const
      ).map((tab) => {
        const selected = activeTab === tab.key;
        const indicatorBg = isDark ? 'bg-brand-amber' : 'bg-brand-navy';
        return (
          <Pressable
            key={tab.key}
            onPress={() => {
              if (tab.key !== activeTab) {
                setHasSwitchedTab(true);
              }
              setActiveTab(tab.key);
              setActivityActionError(null);
              setActivityActionSuccess(null);
            }}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected }}
            aria-selected={selected}
            testID={`inicio-tab-${tab.key}`}
            className="min-h-[48px] flex-1 items-center justify-center px-3 pt-2 hover:bg-surface-elevated/60"
          >
            <Text
              className={`pb-2 text-body-sm ${
                selected
                  ? 'font-headline-semibold text-text-primary'
                  : 'font-body-medium text-text-secondary'
              }`}
            >
              {tab.label}
            </Text>
            <View
              className={`h-1 w-16 rounded-pill ${
                selected ? indicatorBg : 'bg-transparent'
              }`}
            />
          </Pressable>
        );
      })}
    </View>
  ) : (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="Visão do Início"
      className="flex-row gap-1 rounded-pill border border-border bg-surface-elevated p-1"
    >
      {(
        [
          { key: 'em_andamento', label: 'Em andamento' },
          { key: 'atividade', label: 'Atividade' },
        ] as const
      ).map((tab) => {
        const selected = activeTab === tab.key;
        const activeBg = isDark ? 'bg-brand-amber' : 'bg-brand-navy';
        const activeText = isDark
          ? 'text-brand-navy'
          : 'text-status-on-dark';

        return (
          <Pressable
            key={tab.key}
            onPress={() => {
              if (tab.key !== activeTab) {
                setHasSwitchedTab(true);
              }
              setActiveTab(tab.key);
              setActivityActionError(null);
              setActivityActionSuccess(null);
            }}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected }}
            aria-selected={selected}
            testID={`inicio-tab-${tab.key}`}
            className={`min-h-[44px] flex-1 items-center justify-center rounded-pill px-3 py-2 ${
              selected ? activeBg : ''
            }`}
          >
            <Text
              className={`font-body-medium text-label-md ${
                selected ? activeText : 'text-text-secondary'
              }`}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View className="flex-1 bg-background">
      <View
        className={`flex-1 ${
          isDesktop
            ? `mx-auto w-full flex-row justify-center gap-6 px-4 ${
                isWideDesktop
                  ? DESKTOP_MAX_WIDTH_CLASS.feedWide
                  : DESKTOP_MAX_WIDTH_CLASS.feedNarrow
              }`
            : ''
        }`}
      >
        <View
          className={`flex-1 ${
            isDesktop
              ? 'max-w-[636px] border-x border-border bg-background'
              : ''
          }`}
        >
          {/* Cabeçalho com atalho social e alternância de tema */}
          <View
            className="border-b border-border bg-surface"
            style={{ paddingTop: insets.top }}
          >
            <View
              className={`flex-row items-center justify-between gap-3 px-4 pb-3 pt-4 ${
                isDesktop ? '' : 'mx-auto w-full max-w-2xl'
              }`}
            >
              <View className="min-w-0 flex-1 gap-1">
                {firstName ? (
                  <Text
                    numberOfLines={1}
                    className="font-body text-body-sm text-text-secondary"
                  >
                    Olá, {firstName}
                  </Text>
                ) : null}
                <Text
                  accessibilityRole="header"
                  className="font-headline text-headline-lg text-text-primary"
                >
                  Início
                </Text>
              </View>

              <View className="flex-row items-center gap-2">
                <ThemeToggleButton compact />
                {!isWideDesktop ? (
                  <Pressable
                    onPress={() => router.push('/social')}
                    accessibilityRole="button"
                    accessibilityLabel={
                      pendingRequestsCount > 0
                        ? `Amigos e solicitações (${pendingRequestsCount} ${pendingRequestsCount === 1 ? 'pendente' : 'pendentes'})`
                        : 'Amigos e solicitações'
                    }
                    testID="inicio-social-button"
                    className="relative h-11 w-11 items-center justify-center rounded-pill border border-border bg-surface active:opacity-80"
                  >
                    <Users
                      size={20}
                      color={colors.textPrimary}
                      strokeWidth={2}
                    />
                    {pendingRequestsCount > 0 ? (
                      <View
                        testID="inicio-social-badge"
                        className="absolute -right-1 -top-1 min-w-[20px] items-center justify-center rounded-pill bg-brand-wine px-1 py-0"
                      >
                        <Text className="font-body-medium text-label-sm text-status-on-dark">
                          {pendingRequestsCount > 99
                            ? '99+'
                            : pendingRequestsCount}
                        </Text>
                      </View>
                    ) : null}
                  </Pressable>
                ) : null}
              </View>
            </View>

            {isDesktop ? tabsControl : null}
          </View>

          <ScrollView
            className="flex-1 bg-background"
            refreshControl={
              <RefreshControl
                refreshing={
                  activeTab === 'em_andamento' ? isLoading : isActivityLoading
                }
                onRefresh={() => {
                  if (activeTab === 'em_andamento') {
                    setReloadNonce((prev) => prev + 1);
                  } else {
                    setActivityReloadNonce((prev) => prev + 1);
                  }
                }}
                tintColor={colors.tabActive}
              />
            }
            contentContainerClassName={`flex-grow gap-4 px-4 py-4 pb-8 ${
              isDesktop ? '' : 'mx-auto w-full max-w-2xl'
            }`}
          >
            {!isDesktop ? tabsControl : null}

            <FadeInView
              key={activeTab}
              animateOnMount={hasSwitchedTab}
              offsetY={6}
              containerClassName="flex-1"
              className="flex-1 gap-4"
            >
              {activeTab === 'em_andamento' ? (
                /* === ABA 1: EM ANDAMENTO (Entrega 1 preservada integralmente) === */
                isLoading ? (
                  <View
                    testID="inicio-loading-state"
                    aria-busy
                    accessibilityLabel="Carregando itens em andamento"
                    className="gap-4"
                  >
                    {SKELETON_ITEMS.map((idx) => (
                      <View
                        key={idx}
                        className="flex-row gap-4 rounded-card border border-border bg-surface p-4"
                      >
                        <SkeletonShimmer className="aspect-[2/3] w-20 rounded-cover bg-surface-elevated" />
                        <View className="flex-1 justify-between gap-3">
                          <View className="gap-2">
                            <SkeletonShimmer className="h-5 w-28 rounded-pill bg-surface-elevated" />
                            <SkeletonShimmer className="h-5 w-4/5 rounded-pill bg-surface-elevated" />
                          </View>
                          <View className="gap-2">
                            <SkeletonShimmer className="h-2 w-full rounded-pill bg-surface-elevated" />
                            <SkeletonShimmer className="h-4 w-1/2 rounded-pill bg-surface-elevated" />
                          </View>
                        </View>
                      </View>
                    ))}
                  </View>
                ) : errorMessage ? (
                  <View className="flex-1 items-center justify-center py-8">
                    <View
                      accessibilityRole="alert"
                      testID="inicio-error-state"
                      className="w-full items-center gap-4 rounded-card border border-border bg-surface p-6"
                    >
                      <View className="h-14 w-14 items-center justify-center rounded-pill bg-error/10">
                        <AlertCircle size={28} color={colors.error} strokeWidth={2} />
                      </View>
                      <View className="items-center gap-2">
                        <Text className="text-center font-headline-semibold text-headline-md text-text-primary">
                          Não foi possível carregar o Início
                        </Text>
                        <Text className="text-center font-body text-body-sm text-text-secondary">
                          {errorMessage}
                        </Text>
                      </View>
                      <Pressable
                        onPress={handleRetryHome}
                        accessibilityRole="button"
                        accessibilityLabel="Tentar novamente"
                        testID="inicio-retry-button"
                        className="min-h-[44px] items-center justify-center rounded-pill bg-brand-amber px-6 py-3"
                      >
                        <Text className="font-headline-semibold text-title-md text-brand-navy">
                          Tentar novamente
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : inProgressEntries.length === 0 ? (
                  <View
                    testID="inicio-empty-state"
                    className="flex-1 items-center justify-center gap-4 px-4 py-10"
                  >
                    <View className="h-16 w-16 items-center justify-center rounded-card border border-border bg-surface-elevated">
                      <Compass size={32} color={colors.tabActive} strokeWidth={1.75} />
                    </View>
                    <View className="max-w-xs items-center gap-2">
                      <Text className="text-center font-headline-semibold text-headline-md text-text-primary">
                        Nenhum item em andamento
                      </Text>
                      <Text className="text-center font-body text-body-sm text-text-secondary">
                        Adicione um livro, filme, série, jogo ou curso em andamento
                        para atualizar seu progresso rapidamente por aqui.
                      </Text>
                    </View>
                    <View className="w-full max-w-xs gap-3 pt-1">
                      <Pressable
                        onPress={() => router.navigate('/(tabs)/adicionar')}
                        accessibilityRole="button"
                        accessibilityLabel="Adicionar item"
                        testID="inicio-empty-add-button"
                        className="min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill bg-brand-amber px-6 py-3"
                      >
                        <Plus size={18} color={brand.navy} strokeWidth={2.2} />
                        <Text className="font-headline-semibold text-title-md text-brand-navy">
                          Adicionar item
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => router.navigate('/(tabs)/biblioteca')}
                        accessibilityRole="button"
                        accessibilityLabel="Abrir biblioteca"
                        testID="inicio-empty-library-button"
                        className="min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill border border-border bg-surface px-6 py-3"
                      >
                        <Library
                          size={18}
                          color={colors.textPrimary}
                          strokeWidth={2}
                        />
                        <Text className="font-body-medium text-label-md text-text-primary">
                          Ver Biblioteca
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <View testID="inicio-list" className="gap-4">
                    <View className="flex-row items-center justify-between">
                      <View
                        testID="inicio-count-pill"
                        className="rounded-pill border border-border bg-surface-elevated px-3 py-1"
                      >
                        <Text className="font-body-medium text-label-sm text-text-primary">
                          {inProgressEntries.length} em andamento
                        </Text>
                      </View>
                    </View>
                    {inProgressEntries.map((entry) => (
                      <InProgressCard key={entry.jornadaId} entry={entry} />
                    ))}
                  </View>
                )
              ) : (
                /* === ABA 2: ATIVIDADE DE AMIGOS E REAÇÕES (Entrega 3B) === */
                <>
                  {activityActionError ? (
                    <View
                      accessibilityRole="alert"
                      testID="inicio-activity-error-banner"
                      className="flex-row items-center gap-2 rounded-card border border-error bg-surface p-3"
                    >
                      <AlertCircle size={18} color={colors.error} strokeWidth={2} />
                      <Text className="flex-1 font-body text-body-sm text-error">
                        {activityActionError}
                      </Text>
                    </View>
                  ) : null}

                  {activityActionSuccess ? (
                    <View
                      testID="inicio-activity-success-banner"
                      className="flex-row items-center gap-2 rounded-card border border-status-done bg-surface p-3"
                    >
                      <Check size={18} color={colors.textPrimary} strokeWidth={2} />
                      <Text className="flex-1 font-body text-body-sm text-text-primary">
                        {activityActionSuccess}
                      </Text>
                    </View>
                  ) : null}

                  {isActivityLoading ? (
                    /* Estado carregando (Stitch InicioAtividadeCarregando) */
                    <View
                      testID="inicio-activity-loading"
                      aria-busy
                      accessibilityLabel="Carregando atividades dos amigos"
                      className="gap-4"
                    >
                      {SKELETON_ITEMS.map((idx) => (
                        <View
                          key={idx}
                          className="gap-3 rounded-card border border-border bg-surface p-4"
                        >
                          <View className="flex-row items-center gap-3">
                            <SkeletonShimmer className="h-10 w-10 rounded-pill bg-surface-elevated" />
                            <View className="flex-1 gap-2">
                              <SkeletonShimmer className="h-4 w-36 rounded-pill bg-surface-elevated" />
                              <SkeletonShimmer className="h-3 w-20 rounded-pill bg-surface-elevated" />
                            </View>
                          </View>
                          <View className="flex-row items-start gap-3">
                            <SkeletonShimmer className="aspect-[2/3] w-16 rounded-cover bg-surface-elevated" />
                            <View className="flex-1 gap-2 pt-1">
                              <SkeletonShimmer className="h-4 w-32 rounded-pill bg-surface-elevated" />
                              <SkeletonShimmer className="h-4 w-44 rounded-pill bg-surface-elevated" />
                              <SkeletonShimmer className="h-5 w-24 rounded-pill bg-surface-elevated" />
                            </View>
                          </View>
                          <View className="flex-row gap-2 border-t border-border pt-3">
                            <SkeletonShimmer className="h-11 w-20 rounded-pill bg-surface-elevated" />
                            <SkeletonShimmer className="h-11 w-20 rounded-pill bg-surface-elevated" />
                            <SkeletonShimmer className="h-11 w-20 rounded-pill bg-surface-elevated" />
                          </View>
                        </View>
                      ))}
                    </View>
                  ) : activityErrorMessage ? (
                    /* Estado erro (Stitch InicioAtividadeErro) */
                    <View className="flex-1 items-center justify-center py-8">
                      <View
                        accessibilityRole="alert"
                        testID="inicio-activity-error"
                        className="w-full items-center gap-4 rounded-card border border-border bg-surface p-6"
                      >
                        <View className="h-14 w-14 items-center justify-center rounded-pill bg-error/10">
                          <AlertCircle
                            size={28}
                            color={colors.error}
                            strokeWidth={2}
                          />
                        </View>
                        <View className="items-center gap-2">
                          <Text className="text-center font-headline-semibold text-title-md text-text-primary">
                            Não foi possível carregar as atividades
                          </Text>
                          <Text className="text-center font-body text-body-sm text-text-secondary">
                            {activityErrorMessage}
                          </Text>
                        </View>
                        <Pressable
                          onPress={handleRetryActivity}
                          accessibilityRole="button"
                          accessibilityLabel="Tentar novamente"
                          testID="inicio-activity-retry"
                          className="min-h-[44px] w-full max-w-xs flex-row items-center justify-center gap-2 rounded-pill bg-brand-amber px-6 py-3"
                        >
                          <RefreshCw size={16} color={brand.navy} strokeWidth={2.2} />
                          <Text className="font-body-medium text-label-md text-brand-navy">
                            Tentar novamente
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : activityItems.length === 0 ? (
                    /* Estado vazio acolhedor (Stitch InicioAtividadeVazio) */
                    <View
                      testID="inicio-activity-empty"
                      className="flex-1 items-center justify-center gap-4 px-4 py-8"
                    >
                      <View className="h-16 w-16 items-center justify-center rounded-pill border border-border bg-surface-elevated">
                        <Users
                          size={32}
                          color={isDark ? colors.tabActive : brand.wine}
                          strokeWidth={2}
                        />
                      </View>
                      <View className="max-w-xs items-center gap-2">
                        <Text className="text-center font-headline-semibold text-title-md text-text-primary">
                          Nenhuma atividade de amigos ainda
                        </Text>
                        <Text className="text-center font-body text-body-sm text-text-secondary">
                          {activityState.hasAcceptedFollowings
                            ? 'Os amigos que você segue ainda não registraram atualizações visíveis por aqui.'
                            : 'Siga amigos pelo nome de usuário ou compartilhe seu link de convite para acompanhar leituras, filmes, séries, jogos e cursos por aqui.'}
                        </Text>
                      </View>
                      <View className="w-full max-w-xs gap-3 pt-1">
                        <Pressable
                          onPress={() => router.push('/social')}
                          accessibilityRole="button"
                          accessibilityLabel="Encontrar amigos"
                          testID="inicio-activity-find-friends"
                          className="min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill bg-brand-wine px-6 py-3 active:opacity-90"
                        >
                          <Search size={16} color={whiteOnWine} strokeWidth={2} />
                          <Text className="font-body-medium text-label-md text-status-on-dark">
                            Encontrar amigos
                          </Text>
                        </Pressable>

                        <Pressable
                          onPress={() => void handleCopyInvite()}
                          accessibilityRole="button"
                          accessibilityLabel="Copiar link de convite"
                          testID="inicio-activity-copy-invite"
                          className="min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill border border-border bg-surface px-6 py-3 active:opacity-80"
                        >
                          <Copy
                            size={16}
                            color={colors.textPrimary}
                            strokeWidth={2}
                          />
                          <Text className="font-body-medium text-label-md text-text-primary">
                            Copiar link de convite
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    /* Feed de atividades dos amigos */
                    <View testID="inicio-activity-list" className="gap-4">
                      <View className="flex-row items-center justify-between gap-2">
                        <Text
                          aria-live="polite"
                          testID="inicio-activity-live-region"
                          className="font-body text-label-sm text-text-secondary"
                        >
                          {activityLiveAnnouncement ??
                            `${activityItems.length} ${
                              activityItems.length === 1
                                ? 'atividade recente'
                                : 'atividades recentes'
                            }`}
                        </Text>
                        <Pressable
                          onPress={handleRefreshActivity}
                          disabled={isFetchingActivity}
                          accessibilityRole="button"
                          accessibilityLabel="Atualizar feed de atividades"
                          accessibilityState={{
                            disabled: isFetchingActivity,
                            busy: isFetchingActivity,
                          }}
                          aria-busy={isFetchingActivity}
                          testID="inicio-activity-refresh-button"
                          className={`min-h-[44px] flex-row items-center gap-1.5 rounded-pill border border-border bg-surface px-3 py-1.5 ${
                            isFetchingActivity
                              ? 'opacity-60'
                              : 'hover:border-tab-active/50 active:bg-surface-elevated'
                          }`}
                        >
                          <RefreshCw
                            size={14}
                            color={colors.textPrimary}
                            strokeWidth={2}
                          />
                          <Text className="font-body-medium text-label-sm text-text-primary">
                            {isFetchingActivity ? 'Atualizando...' : 'Atualizar'}
                          </Text>
                        </Pressable>
                      </View>

                      {activityItems.map((item, idx) => (
                        <ActivityFeedCard
                          key={item.registroId}
                          item={item}
                          index={idx}
                          reactionBusy={Boolean(busyReactionIds[item.registroId])}
                          onOpenAuthor={handleOpenAuthor}
                          onOpenJourney={handleOpenJourney}
                          onToggleReaction={(registroId, tipo) => {
                            void handleToggleReaction(registroId, tipo);
                          }}
                        />
                      ))}

                      {activityState.hasMore ? (
                        <Pressable
                          onPress={() => setActivityLimit((prev) => prev + 20)}
                          disabled={isFetchingActivity}
                          accessibilityRole="button"
                          accessibilityLabel="Carregar mais atividades"
                          accessibilityState={{
                            disabled: isFetchingActivity,
                            busy: isFetchingActivity,
                          }}
                          aria-busy={isFetchingActivity}
                          testID="inicio-activity-load-more"
                          className={`min-h-[44px] w-full items-center justify-center rounded-pill border border-border bg-surface px-5 py-3 ${
                            isFetchingActivity
                              ? 'opacity-60'
                              : 'hover:border-tab-active/50 active:bg-surface-elevated'
                          }`}
                        >
                          <Text className="font-body-medium text-label-md text-text-primary">
                            {isFetchingActivity
                              ? 'Carregando...'
                              : 'Carregar mais atividades'}
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  )}
                </>
              )}
            </FadeInView>
          </ScrollView>
        </View>

        {/* Painel direito leve (estilo X Web) exibido apenas em desktop largo (>= 1280px) */}
        {isWideDesktop ? (
          <View
            testID="inicio-desktop-aside"
            accessibilityLabel="Painel auxiliar"
            className="w-[300px] shrink-0 gap-4 pt-4"
          >
            <View className="gap-3 rounded-card border border-border bg-surface p-4">
              <View className="flex-row items-center justify-between gap-2">
                <Text
                  accessibilityRole="header"
                  className="font-headline-semibold text-title-md text-text-primary"
                >
                  Social e solicitações
                </Text>
                {pendingRequestsCount > 0 ? (
                  <View
                    testID="inicio-social-badge"
                    className="rounded-pill bg-brand-wine px-2 py-0.5"
                  >
                    <Text className="font-body-medium text-label-sm text-status-on-dark">
                      {pendingRequestsCount > 99 ? '99+' : pendingRequestsCount}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text className="font-body text-body-sm text-text-secondary">
                {pendingRequestsCount > 0
                  ? `${pendingRequestsCount} ${
                      pendingRequestsCount === 1
                        ? 'solicitação pendente'
                        : 'solicitações pendentes'
                    } aguardando sua resposta.`
                  : 'Encontre amigos, gerencie seguidores e compartilhe seu link de convite.'}
              </Text>
              <Pressable
                onPress={() => router.push('/social')}
                accessibilityRole="button"
                accessibilityLabel={
                  pendingRequestsCount > 0
                    ? `Amigos e solicitações (${pendingRequestsCount} ${pendingRequestsCount === 1 ? 'pendente' : 'pendentes'})`
                    : 'Amigos e solicitações'
                }
                testID="inicio-social-button"
                className="min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill border border-border bg-surface-elevated px-4 py-2 active:opacity-80"
              >
                <Users size={16} color={colors.textPrimary} strokeWidth={2} />
                <Text className="font-body-medium text-label-md text-text-primary">
                  Abrir
                </Text>
              </Pressable>
            </View>

            <View className="gap-3 rounded-card border border-border bg-surface p-4">
              <Text
                accessibilityRole="header"
                className="font-headline-semibold text-title-md text-text-primary"
              >
                Resumo rápido
              </Text>
              <Text className="font-body text-body-sm text-text-secondary">
                {inProgressEntries.length === 1
                  ? '1 item em andamento agora.'
                  : `${inProgressEntries.length} itens em andamento agora.`}
              </Text>
              <View className="flex-row gap-2">
                <Pressable
                  onPress={() => router.navigate('/(tabs)/biblioteca')}
                  accessibilityRole="button"
                  accessibilityLabel="Abrir Biblioteca"
                  testID="inicio-aside-biblioteca-button"
                  className="min-h-[44px] flex-1 items-center justify-center rounded-pill border border-border bg-background px-3 py-2 active:bg-surface-elevated"
                >
                  <Text className="font-body-medium text-label-sm text-text-primary">
                    Biblioteca
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => router.navigate('/(tabs)/resumo')}
                  accessibilityRole="button"
                  accessibilityLabel="Abrir Resumo"
                  testID="inicio-aside-resumo-button"
                  className="min-h-[44px] flex-1 items-center justify-center rounded-pill border border-border bg-background px-3 py-2 active:bg-surface-elevated"
                >
                  <Text className="font-body-medium text-label-sm text-text-primary">
                    Resumo
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}
