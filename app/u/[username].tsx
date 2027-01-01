import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Globe,
  Lock,
  Share2,
  ShieldOff,
  Star,
  UserPlus,
} from 'lucide-react-native';

import { BadgeShowcase } from '@/components/BadgeShowcase';
import { CoverImage } from '@/components/CoverImage';
import { SkeletonShimmer } from '@/components/MotionPrimitives';
import { ProfileAvatar } from '@/components/ProfileAvatar';
import { ReactionBar } from '@/components/ReactionBar';
import { StatusIcon } from '@/components/StatusIcon';
import { useOptionalAuth } from '@/lib/auth';
import { computeUserBadges } from '@/lib/badges';
import { formatRelativeUpdatePtBr } from '@/lib/journey-schemas';
import { COMPACT_STATUS_LABELS } from '@/lib/library-schemas';
import {
  acceptFollowRequest,
  blockUser,
  cancelOrUnfollowUser,
  copyOrShareInviteLink,
  declineOrRemoveFollower,
  fetchFriendProfileByUsername,
  followUser,
  notifyReactionChanged,
  subscribeReactionChanged,
  subscribeSocialChanged,
  toggleReaction,
} from '@/lib/social';
import {
  applyOptimisticReaction,
  formatFriendProgressSentence,
  type FriendJourneyCard,
  type FriendProfileDetail,
  type ReactionTipo,
} from '@/lib/social-schemas';
import {
  DESKTOP_MAX_WIDTH_CLASS,
  chunkIntoColumns,
  useResponsiveLayout,
} from '@/lib/responsive';
import { formatRatingPtBr } from '@/lib/summary';
import { useTheme } from '@/lib/theme';
import { STATUS_TOKENS } from '@/lib/theme-tokens';

export default function FriendProfileScreen() {
  const insets = useSafeAreaInsets();
  const { isDark, colors, brand } = useTheme();
  const { isDesktop, libraryColumns } = useResponsiveLayout();
  const containerMaxWidth = isDesktop
    ? DESKTOP_MAX_WIDTH_CLASS.grid
    : DESKTOP_MAX_WIDTH_CLASS.reading;
  const auth = useOptionalAuth();
  const params = useLocalSearchParams<{ username?: string | string[] }>();

  const rawUsername =
    typeof params.username === 'string'
      ? params.username
      : Array.isArray(params.username)
        ? (params.username[0] ?? '')
        : '';
  const userId = auth?.user?.id ?? null;
  const entityKey =
    userId && rawUsername ? `${userId}:${rawUsername.toLowerCase()}` : null;

  const [profileState, setProfileState] = useState<{
    readonly entityKey: string | null;
    readonly loadKey: string | null;
    readonly detail: FriendProfileDetail | null;
    readonly error: string | null;
    readonly notFound: boolean;
  }>({
    entityKey: null,
    loadKey: null,
    detail: null,
    error: null,
    notFound: false,
  });
  const [reloadNonce, setReloadNonce] = useState(0);

  const [uiState, setUiState] = useState<{
    readonly entityKey: string | null;
    readonly confirmBlock: boolean;
    readonly actionError: string | null;
    readonly actionSuccess: string | null;
  }>({
    entityKey,
    confirmBlock: false,
    actionError: null,
    actionSuccess: null,
  });

  const scopedUi =
    uiState.entityKey === entityKey
      ? uiState
      : {
          entityKey,
          confirmBlock: false,
          actionError: null,
          actionSuccess: null,
        };

  const updateUi = useCallback(
    (
      updater: (prev: typeof scopedUi) => typeof scopedUi
    ) => {
      setUiState((prev) => {
        const base =
          prev.entityKey === entityKey
            ? prev
            : {
                entityKey,
                confirmBlock: false,
                actionError: null,
                actionSuccess: null,
              };
        return updater(base);
      });
    },
    [entityKey]
  );

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [busyReactionIds, setBusyReactionIds] = useState<
    Readonly<Record<string, boolean>>
  >({});

  const requestIdRef = useRef(0);
  const reactionLockRef = useRef<Set<string>>(new Set());
  const loadKey = entityKey ? `${entityKey}:${reloadNonce}` : null;
  const hasSameEntityDetail = Boolean(
    entityKey && profileState.entityKey === entityKey && profileState.detail
  );
  const isLoading = Boolean(
    loadKey && profileState.loadKey !== loadKey && !hasSameEntityDetail
  );

  useEffect(() => {
    return subscribeSocialChanged(() => {
      setReloadNonce((prev) => prev + 1);
    });
  }, []);

  useEffect(() => {
    return subscribeReactionChanged(({ registroId, summary }) => {
      setProfileState((prev) => {
        if (
          !prev.detail ||
          !prev.detail.recentActivities.some((a) => a.registroId === registroId)
        ) {
          return prev;
        }
        return {
          ...prev,
          detail: {
            ...prev.detail,
            recentActivities: prev.detail.recentActivities.map((a) =>
              a.registroId === registroId ? { ...a, reactions: summary } : a
            ),
          },
        };
      });
    });
  }, []);

  useEffect(() => {
    const requestId = ++requestIdRef.current;

    if (!userId || !rawUsername || !entityKey || !loadKey) {
      return;
    }

    void fetchFriendProfileByUsername(userId, rawUsername)
      .then((res) => {
        if (requestId !== requestIdRef.current) return;
        if (!res.ok || !res.detail) {
          const isNotFound = Boolean(res.notFound);
          setProfileState((prev) => {
            if (!isNotFound && prev.entityKey === entityKey && prev.detail) {
              return { ...prev, loadKey };
            }
            return {
              entityKey,
              loadKey,
              detail: null,
              error:
                res.error ??
                'Não foi possível carregar este perfil. A conta pode estar indisponível ou bloqueada.',
              notFound: isNotFound,
            };
          });
          return;
        }
        setProfileState({
          entityKey,
          loadKey,
          detail: res.detail,
          error: null,
          notFound: false,
        });
      })
      .catch(() => {
        if (requestId !== requestIdRef.current) return;
        setProfileState((prev) => {
          if (prev.entityKey === entityKey && prev.detail) {
            return { ...prev, loadKey };
          }
          return {
            entityKey,
            loadKey,
            detail: null,
            error:
              'Não foi possível carregar este perfil. Verifique sua conexão e tente novamente.',
            notFound: false,
          };
        });
      });
  }, [userId, rawUsername, entityKey, loadKey]);

  const detail =
    entityKey && profileState.entityKey === entityKey
      ? profileState.detail
      : null;
  const loadError =
    entityKey && profileState.entityKey === entityKey && !detail
      ? profileState.error
      : null;
  const isNotFound = Boolean(
    entityKey &&
      profileState.entityKey === entityKey &&
      profileState.notFound &&
      !detail
  );

  const currentYear = useMemo(() => new Date().getFullYear(), []);

  const friendBadgesSummary = useMemo(
    () =>
      detail?.canViewContent
        ? computeUserBadges(detail.journeys, currentYear)
        : null,
    [detail, currentYear]
  );

  const completedJourneysCount = useMemo(
    () =>
      detail?.journeys.filter((j) => j.status === 'concluido').length ?? 0,
    [detail]
  );

  const journeyRows = useMemo(
    () => chunkIntoColumns<FriendJourneyCard>(detail?.journeys ?? [], libraryColumns),
    [detail?.journeys, libraryColumns]
  );

  const skeletonCols = useMemo(
    () => Array.from({ length: libraryColumns }, (_, idx) => idx),
    [libraryColumns]
  );

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/social');
    }
  };

  const handleRetry = useCallback(() => {
    setProfileState({
      entityKey: null,
      loadKey: null,
      detail: null,
      error: null,
      notFound: false,
    });
    setReloadNonce((prev) => prev + 1);
  }, []);

  const handleToggleReaction = useCallback(
    async (registroId: string, tipo: ReactionTipo) => {
      if (!userId || !detail || reactionLockRef.current.has(registroId)) return;
      const target = detail.recentActivities.find(
        (act) => act.registroId === registroId
      );
      if (!target) return;

      const previousSummary = target.reactions;
      const { nextSummary } = applyOptimisticReaction(previousSummary, tipo);

      reactionLockRef.current.add(registroId);
      updateUi((u) => ({ ...u, actionError: null }));
      setBusyReactionIds((prev) => ({ ...prev, [registroId]: true }));
      setProfileState((prev) => {
        if (!prev.detail || prev.entityKey !== entityKey) return prev;
        return {
          ...prev,
          detail: {
            ...prev.detail,
            recentActivities: prev.detail.recentActivities.map((act) =>
              act.registroId === registroId
                ? { ...act, reactions: nextSummary }
                : act
            ),
          },
        };
      });

      const rollback = (message: string) => {
        setProfileState((prev) => {
          if (!prev.detail || prev.entityKey !== entityKey) return prev;
          return {
            ...prev,
            detail: {
              ...prev.detail,
              recentActivities: prev.detail.recentActivities.map((act) =>
                act.registroId === registroId
                  ? { ...act, reactions: previousSummary }
                  : act
              ),
            },
          };
        });
        updateUi((u) => ({
          ...u,
          actionError: message,
        }));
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
    [userId, detail, entityKey, updateUi]
  );

  const handleFollow = async () => {
    if (!userId || !detail || busyAction) return;
    updateUi((u) => ({ ...u, actionError: null, actionSuccess: null }));
    setBusyAction('follow');
    try {
      const res = await followUser(userId, detail.profile);
      if (!res.ok) {
        updateUi((u) => ({
          ...u,
          actionError:
            res.error ?? 'Não foi possível seguir este usuário agora.',
        }));
        return;
      }
      updateUi((u) => ({
        ...u,
        actionSuccess:
          res.estado === 'aceito'
            ? `Agora você segue @${detail.profile.username}.`
            : 'Solicitação para seguir enviada.',
      }));
    } finally {
      setBusyAction(null);
    }
  };

  const handleCancelOrUnfollow = async () => {
    if (!userId || !detail || busyAction) return;
    updateUi((u) => ({ ...u, actionError: null, actionSuccess: null }));
    setBusyAction('unfollow');
    try {
      const wasPending = detail.relation === 'pending_outgoing';
      const res = await cancelOrUnfollowUser(userId, detail.profile.id);
      if (!res.ok) {
        updateUi((u) => ({
          ...u,
          actionError:
            res.error ?? 'Não foi possível atualizar seu seguimento.',
        }));
        return;
      }
      updateUi((u) => ({
        ...u,
        actionSuccess: wasPending
          ? 'Solicitação cancelada.'
          : `Você deixou de seguir @${detail.profile.username}.`,
      }));
    } finally {
      setBusyAction(null);
    }
  };

  const handleAcceptIncoming = async () => {
    if (!userId || !detail || busyAction) return;
    updateUi((u) => ({ ...u, actionError: null, actionSuccess: null }));
    setBusyAction('accept');
    try {
      const res = await acceptFollowRequest(userId, detail.profile.id);
      if (!res.ok) {
        updateUi((u) => ({
          ...u,
          actionError: res.error ?? 'Não foi possível aceitar a solicitação.',
        }));
        return;
      }
      updateUi((u) => ({
        ...u,
        actionSuccess: `@${detail.profile.username} agora segue você.`,
      }));
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeclineIncoming = async () => {
    if (!userId || !detail || busyAction) return;
    updateUi((u) => ({ ...u, actionError: null, actionSuccess: null }));
    setBusyAction('decline');
    try {
      const res = await declineOrRemoveFollower(userId, detail.profile.id);
      if (!res.ok) {
        updateUi((u) => ({
          ...u,
          actionError: res.error ?? 'Não foi possível recusar a solicitação.',
        }));
        return;
      }
      updateUi((u) => ({ ...u, actionSuccess: 'Solicitação recusada.' }));
    } finally {
      setBusyAction(null);
    }
  };

  const handleShareProfile = async () => {
    if (!detail || busyAction) return;
    updateUi((u) => ({ ...u, actionError: null, actionSuccess: null }));
    const res = await copyOrShareInviteLink(detail.profile.username, {
      isSelf: detail.isSelf,
    });
    if (!res.ok) {
      updateUi((u) => ({
        ...u,
        actionError:
          res.error ?? 'Não foi possível compartilhar este perfil agora.',
      }));
      return;
    }
    updateUi((u) => ({
      ...u,
      actionSuccess:
        res.mode === 'copied'
          ? `Link de @${detail.profile.username} copiado.`
          : `Link de @${detail.profile.username} pronto para compartilhar.`,
    }));
  };

  const handleConfirmBlock = async () => {
    if (!userId || !detail || busyAction) return;
    updateUi((u) => ({ ...u, actionError: null, actionSuccess: null }));
    setBusyAction('block');
    try {
      const res = await blockUser(userId, detail.profile.id);
      if (!res.ok) {
        updateUi((u) => ({
          ...u,
          actionError: res.error ?? 'Não foi possível bloquear esta conta.',
        }));
        return;
      }
      updateUi((u) => ({ ...u, confirmBlock: false }));
      router.replace('/bloqueados');
    } finally {
      setBusyAction(null);
    }
  };

  const headerTitle = detail
    ? `@${detail.profile.username}`
    : rawUsername
      ? `@${rawUsername.replace(/^@+/, '')}`
      : 'Perfil';

  const starStrokeColor = isDark ? brand.amber : brand.navy;

  return (
    <View className="flex-1 bg-background">
      {/* Cabeçalho empilhado */}
      <View
        className="border-b border-border bg-surface"
        style={{ paddingTop: insets.top }}
      >
        <View
          className={`mx-auto w-full ${containerMaxWidth} flex-row items-center justify-between gap-2 px-4 py-3`}
        >
          <Pressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            testID="friend-back-button"
            className="min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-pill active:bg-surface-elevated"
          >
            <ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2} />
          </Pressable>

          <Text
            accessibilityRole="header"
            numberOfLines={1}
            testID="friend-header-username"
            className="flex-1 font-headline text-headline-md text-text-primary"
          >
            {headerTitle}
          </Text>

          {detail ? (
            <View className="flex-row items-center gap-2">
              <Pressable
                onPress={() => void handleShareProfile()}
                disabled={Boolean(busyAction)}
                accessibilityRole="button"
                accessibilityLabel={`Compartilhar perfil de ${detail.profile.nome}`}
                testID="friend-share-button"
                className="min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-pill border border-border bg-surface hover:border-tab-active/50 active:bg-surface-elevated"
              >
                <Share2 size={18} color={colors.textPrimary} strokeWidth={2} />
              </Pressable>

              {!detail.isSelf ? (
                <Pressable
                  onPress={() =>
                    updateUi((u) => ({ ...u, confirmBlock: !u.confirmBlock }))
                  }
                  disabled={Boolean(busyAction)}
                  accessibilityRole="button"
                  accessibilityLabel={`Bloquear ${detail.profile.nome}`}
                  accessibilityState={{
                    expanded: scopedUi.confirmBlock,
                    disabled: Boolean(busyAction),
                  }}
                  testID="friend-block-trigger"
                  className="min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-pill border border-border bg-surface active:bg-error/10"
                >
                  <ShieldOff size={20} color={colors.error} strokeWidth={2} />
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>
      </View>

      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName={`mx-auto w-full ${containerMaxWidth} flex-grow gap-4 px-4 py-4 pb-8`}
      >
        {scopedUi.actionError ? (
          <View
            accessibilityRole="alert"
            testID="friend-action-error"
            className="flex-row items-start gap-3 rounded-card border border-error bg-error/10 p-3"
          >
            <AlertCircle size={18} color={colors.error} strokeWidth={2} />
            <Text className="flex-1 font-body-medium text-body-sm text-error">
              {scopedUi.actionError}
            </Text>
          </View>
        ) : null}

        {scopedUi.actionSuccess ? (
          <View
            accessibilityRole="alert"
            testID="friend-action-success"
            className="flex-row items-center gap-3 rounded-card border border-status-done bg-surface p-3"
          >
            <Check size={18} color={colors.tabActive} strokeWidth={2.2} />
            <Text className="flex-1 font-body-medium text-body-sm text-text-primary">
              {scopedUi.actionSuccess}
            </Text>
          </View>
        ) : null}

        {isLoading ? (
          /* Estado carregando (Stitch PerfilAmigoEstadosClaro) */
          <View
            testID="friend-loading-state"
            aria-busy
            accessibilityLabel="Carregando perfil e capas"
            className="gap-4"
          >
            <View className="gap-4 rounded-card border border-border bg-surface p-4">
              <View className="flex-row items-center gap-4">
                <SkeletonShimmer className="h-20 w-20 rounded-pill bg-surface-elevated" />
                <View className="flex-1 gap-2">
                  <SkeletonShimmer className="h-5 w-36 rounded-pill bg-surface-elevated" />
                  <SkeletonShimmer className="h-4 w-24 rounded-pill bg-surface-elevated" />
                </View>
              </View>
              <SkeletonShimmer className="h-11 w-full rounded-pill bg-surface-elevated" />
            </View>
            <View className="flex-row gap-2">
              {skeletonCols.map((idx) => (
                <View key={idx} className="flex-1">
                  <SkeletonShimmer className="aspect-[2/3] w-full rounded-cover border border-border bg-surface-elevated" />
                </View>
              ))}
            </View>
          </View>
        ) : loadError || !detail ? (
          /* Estado erro / indisponível ou bloqueado (Stitch PerfilAmigoEstadosClaro) */
          <View
            accessibilityRole="alert"
            testID="friend-error-state"
            className="gap-3 rounded-card border border-error/30 bg-surface p-4"
          >
            <View className="flex-row items-start gap-3 rounded-cover bg-error p-3">
              <AlertCircle
                size={20}
                color={isDark ? brand.navy : colors.surface}
                strokeWidth={2}
              />
              <Text
                className={`flex-1 font-body text-body-sm ${
                  isDark ? 'text-brand-navy' : 'text-status-on-dark'
                }`}
              >
                {loadError ??
                  'Não foi possível carregar este perfil. A conta pode estar indisponível ou bloqueada.'}
              </Text>
            </View>
            {isNotFound ? (
              <Pressable
                onPress={() => router.replace('/social')}
                accessibilityRole="button"
                accessibilityLabel="Voltar para Conexões"
                testID="friend-back-to-social-button"
                className="min-h-[44px] w-full items-center justify-center rounded-pill bg-brand-amber px-4 py-3"
              >
                <Text className="font-body-medium text-label-md text-brand-navy">
                  Voltar para Conexões
                </Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={handleRetry}
                accessibilityRole="button"
                accessibilityLabel="Tentar novamente"
                testID="friend-retry-button"
                className="min-h-[44px] w-full items-center justify-center rounded-pill bg-brand-amber px-4 py-3"
              >
                <Text className="font-body-medium text-label-md text-brand-navy">
                  Tentar novamente
                </Text>
              </Pressable>
            )}
          </View>
        ) : (
          <>
            {/* Barra de confirmação inline de bloqueio */}
            {scopedUi.confirmBlock ? (
              <View
                testID="friend-block-confirm-bar"
                className="gap-3 rounded-card border border-error bg-error/10 p-4"
              >
                <View className="gap-1">
                  <Text className="font-headline-semibold text-title-md text-text-primary">
                    Bloquear @{detail.profile.username}?
                  </Text>
                  <Text className="font-body text-body-sm text-text-secondary">
                    Seguimentos entre vocês serão removidos e nenhum dos dois
                    verá perfil, capas ou jornadas do outro.
                  </Text>
                </View>
                <View className="flex-row gap-2">
                  <Pressable
                    onPress={() =>
                      updateUi((u) => ({ ...u, confirmBlock: false }))
                    }
                    disabled={Boolean(busyAction)}
                    accessibilityRole="button"
                    accessibilityLabel="Cancelar bloqueio"
                    testID="friend-block-cancel-button"
                    className="min-h-[44px] flex-1 items-center justify-center rounded-pill border border-border bg-surface px-4 py-2"
                  >
                    <Text className="font-body-medium text-label-md text-text-primary">
                      Cancelar
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void handleConfirmBlock()}
                    disabled={Boolean(busyAction)}
                    accessibilityRole="button"
                    accessibilityLabel={`Confirmar bloqueio de ${detail.profile.nome}`}
                    testID="friend-block-confirm-button"
                    className="min-h-[44px] flex-1 flex-row items-center justify-center gap-2 rounded-pill bg-error px-4 py-2"
                  >
                    {busyAction === 'block' ? (
                      <ActivityIndicator
                        size="small"
                        color={isDark ? brand.navy : colors.surface}
                      />
                    ) : null}
                    <Text
                      className={`font-body-medium text-label-md ${
                        isDark ? 'text-brand-navy' : 'text-status-on-dark'
                      }`}
                    >
                      Bloquear
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            {/* Cartão do perfil do amigo */}
            <View
              testID="friend-profile-card"
              className="gap-4 rounded-card border border-border bg-surface p-4"
            >
              <View className="flex-row items-center gap-4">
                <ProfileAvatar
                  nome={detail.profile.nome}
                  avatarUrl={detail.profile.avatarUrl}
                  avatarPreset={detail.profile.avatarPreset}
                  size="xl"
                  variant={!detail.canViewContent ? 'private' : 'default'}
                  testID="friend-profile-avatar"
                />
                <View className="min-w-0 flex-1 gap-1">
                  <Text
                    testID="friend-profile-name"
                    numberOfLines={1}
                    className="font-headline text-headline-md text-text-primary"
                  >
                    {detail.profile.nome}
                  </Text>
                  <View className="flex-row flex-wrap items-center gap-2">
                    <Text className="font-body text-body-sm text-text-secondary">
                      @{detail.profile.username}
                    </Text>
                    <View className="flex-row items-center gap-1 rounded-pill border border-border bg-surface-elevated px-3 py-1">
                      {detail.profile.publico ? (
                        <Globe
                          size={12}
                          color={colors.textSecondary}
                          strokeWidth={2}
                        />
                      ) : (
                        <Lock
                          size={12}
                          color={colors.textSecondary}
                          strokeWidth={2}
                        />
                      )}
                      <Text className="font-body-medium text-label-sm text-text-secondary">
                        {detail.profile.publico
                          ? 'Perfil público'
                          : 'Perfil privado'}
                      </Text>
                    </View>
                    {!detail.isSelf && detail.followsMe ? (
                      <View
                        testID="friend-relation-badge"
                        className="rounded-pill border border-tab-active/40 bg-surface-elevated px-3 py-1"
                      >
                        <Text className="font-body-medium text-label-sm text-tab-active">
                          {detail.relation === 'following'
                            ? 'Mútuo'
                            : 'Segue você'}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  {detail.profile.bio ? (
                    <Text
                      testID="friend-profile-bio"
                      className="pt-1 font-body text-body-sm text-text-primary"
                    >
                      {detail.profile.bio}
                    </Text>
                  ) : null}
                </View>
              </View>

              {detail.canViewContent ||
              typeof detail.followersCount === 'number' ||
              typeof detail.followingCount === 'number' ? (
                <View
                  testID="friend-profile-stats"
                  className="flex-row flex-wrap items-center gap-4 border-t border-border pt-3"
                >
                  {detail.canViewContent ? (
                    <>
                      <Text className="font-body-medium text-label-sm text-text-primary">
                        {detail.journeys.length}{' '}
                        <Text className="font-body text-text-secondary">
                          {detail.journeys.length === 1 ? 'obra' : 'obras'}
                        </Text>
                      </Text>
                      <Text className="font-body-medium text-label-sm text-text-primary">
                        {completedJourneysCount}{' '}
                        <Text className="font-body text-text-secondary">
                          {completedJourneysCount === 1
                            ? 'concluído'
                            : 'concluídos'}
                        </Text>
                      </Text>
                    </>
                  ) : null}
                  {typeof detail.followersCount === 'number' ? (
                    <Text
                      testID="friend-followers-count"
                      className="font-body-medium text-label-sm text-text-primary"
                    >
                      {detail.followersCount}{' '}
                      <Text className="font-body text-text-secondary">
                        {detail.followersCount === 1
                          ? 'seguidor'
                          : 'seguidores'}
                      </Text>
                    </Text>
                  ) : null}
                  {typeof detail.followingCount === 'number' ? (
                    <Text
                      testID="friend-following-count"
                      className="font-body-medium text-label-sm text-text-primary"
                    >
                      {detail.followingCount}{' '}
                      <Text className="font-body text-text-secondary">
                        seguindo
                      </Text>
                    </Text>
                  ) : null}
                </View>
              ) : null}

              {/* Ações de seguimento */}
              {detail.isSelf ? (
                <Pressable
                  onPress={() => router.navigate('/(tabs)/perfil')}
                  accessibilityRole="button"
                  accessibilityLabel="Abrir meu perfil"
                  testID="friend-self-profile-button"
                  className="min-h-[44px] w-full items-center justify-center rounded-pill border border-border bg-surface-elevated px-4 py-3 hover:border-tab-active/50"
                >
                  <Text className="font-body-medium text-label-md text-text-primary">
                    Este é o seu perfil · Abrir meu perfil
                  </Text>
                </Pressable>
              ) : detail.relation === 'none' ? (
                <Pressable
                  onPress={() => void handleFollow()}
                  disabled={Boolean(busyAction)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    detail.profile.publico
                      ? `Seguir ${detail.profile.nome}`
                      : `Solicitar para seguir ${detail.profile.nome}`
                  }
                  accessibilityState={{
                    disabled: Boolean(busyAction),
                    busy: busyAction === 'follow',
                  }}
                  aria-busy={busyAction === 'follow'}
                  testID="friend-follow-button"
                  className="min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill bg-brand-wine px-4 py-3 active:opacity-90"
                >
                  {busyAction === 'follow' ? (
                    <ActivityIndicator
                      size="small"
                      color={STATUS_TOKENS.desistido.textColor}
                    />
                  ) : (
                    <UserPlus
                      size={16}
                      color={STATUS_TOKENS.desistido.textColor}
                      strokeWidth={2}
                    />
                  )}
                  <Text className="font-body-medium text-label-md text-status-on-dark">
                    {detail.profile.publico
                      ? 'Seguir'
                      : 'Solicitar para seguir'}
                  </Text>
                </Pressable>
              ) : detail.relation === 'pending_outgoing' ? (
                <Pressable
                  onPress={() => void handleCancelOrUnfollow()}
                  disabled={Boolean(busyAction)}
                  accessibilityRole="button"
                  accessibilityLabel="Cancelar solicitação para seguir"
                  accessibilityState={{
                    disabled: Boolean(busyAction),
                    busy: busyAction === 'unfollow',
                  }}
                  aria-busy={busyAction === 'unfollow'}
                  testID="friend-pending-button"
                  className="min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill border border-border bg-surface-elevated px-4 py-3 active:opacity-80"
                >
                  {busyAction === 'unfollow' ? (
                    <ActivityIndicator size="small" color={colors.textPrimary} />
                  ) : null}
                  <Text className="font-body-medium text-label-md text-text-primary">
                    Solicitação pendente · Cancelar
                  </Text>
                </Pressable>
              ) : (
                <View className="flex-row flex-wrap items-center gap-3">
                  <View
                    testID="friend-following-badge"
                    className="min-h-[44px] flex-row items-center gap-2 rounded-pill border border-border bg-surface-elevated px-4 py-2"
                  >
                    <Check size={16} color={colors.textPrimary} strokeWidth={2.2} />
                    <Text className="font-body-medium text-label-md text-text-primary">
                      Seguindo
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => void handleCancelOrUnfollow()}
                    disabled={Boolean(busyAction)}
                    accessibilityRole="button"
                    accessibilityLabel={`Deixar de seguir ${detail.profile.nome}`}
                    testID="friend-unfollow-button"
                    className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-pill border border-border bg-surface px-4 py-2 active:bg-surface-elevated"
                  >
                    {busyAction === 'unfollow' ? (
                      <ActivityIndicator
                        size="small"
                        color={colors.textSecondary}
                      />
                    ) : null}
                    <Text className="font-body-medium text-label-md text-text-secondary">
                      Deixar de seguir
                    </Text>
                  </Pressable>
                </View>
              )}

              {/* Se a pessoa enviou solicitação pendente para você */}
              {detail.incomingPending ? (
                <View
                  testID="friend-incoming-request-box"
                  className="gap-3 border-t border-border pt-3"
                >
                  <Text className="font-body text-body-sm text-text-secondary">
                    {detail.profile.nome} pediu para seguir você.
                  </Text>
                  <View className="flex-row gap-2">
                    <Pressable
                      onPress={() => void handleAcceptIncoming()}
                      disabled={Boolean(busyAction)}
                      accessibilityRole="button"
                      accessibilityLabel={`Aceitar solicitação de ${detail.profile.nome}`}
                      testID="friend-accept-incoming-button"
                      className="min-h-[44px] flex-1 items-center justify-center rounded-pill bg-brand-wine px-4 py-2"
                    >
                      <Text className="font-body-medium text-label-md text-status-on-dark">
                        Aceitar
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void handleDeclineIncoming()}
                      disabled={Boolean(busyAction)}
                      accessibilityRole="button"
                      accessibilityLabel={`Recusar solicitação de ${detail.profile.nome}`}
                      testID="friend-decline-incoming-button"
                      className="min-h-[44px] flex-1 items-center justify-center rounded-pill border border-border bg-surface-elevated px-4 py-2"
                    >
                      <Text className="font-body-medium text-label-md text-text-primary">
                        Recusar
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}
            </View>

            {/* Conteúdo protegido vs. Jornadas e atividades visíveis */}
            {!detail.canViewContent ? (
              <View
                testID="friend-private-lock-state"
                className="flex-1 items-center justify-center gap-3 rounded-card border border-border bg-surface px-4 py-10"
              >
                <View className="h-16 w-16 items-center justify-center rounded-pill border border-border bg-surface-elevated">
                  <Lock size={28} color={colors.textPrimary} strokeWidth={2} />
                </View>
                <Text className="text-center font-headline-semibold text-title-md text-text-primary">
                  Este perfil é privado
                </Text>
                <Text className="max-w-xs text-center font-body text-body-sm text-text-secondary">
                  Apenas seguidores aprovados podem ver as capas, jornadas,
                  registros e comentários públicos de {detail.profile.nome}.
                </Text>
              </View>
            ) : (
              <>
                {friendBadgesSummary ? (
                  <BadgeShowcase
                    summary={friendBadgesSummary}
                    compact
                    hideWhenEmpty
                    testIDPrefix="friend-badges"
                  />
                ) : null}

                {/* Jornadas visíveis (grade responsiva 2/3/4 colunas com capas 2:3 protagonistas) */}
                <View testID="friend-journeys-section" className="gap-3">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="font-headline-semibold text-title-md text-text-primary">
                      Jornadas visíveis
                    </Text>
                    <Text className="font-body text-label-sm text-text-secondary">
                      {detail.journeys.length === 1
                        ? '1 item'
                        : `${detail.journeys.length} itens`}
                    </Text>
                  </View>

                  {detail.journeys.length === 0 ? (
                    <View
                      testID="friend-journeys-empty"
                      className="rounded-card border border-border bg-surface p-4"
                    >
                      <Text className="text-center font-body text-body-sm text-text-secondary">
                        Nenhuma jornada visível neste perfil ainda.
                      </Text>
                    </View>
                  ) : (
                    <View testID="friend-journeys-grid" className="gap-3">
                      {journeyRows.map((row, rowIdx) => {
                        const rowKey = row[0]?.jornadaId ?? `row-${rowIdx}`;
                        return (
                          <View
                            key={rowKey}
                            className="flex-row items-start gap-2"
                          >
                            {row.map((card, slotIdx) => {
                              if (!card) {
                                return (
                                  <View
                                    key={`spacer-${rowKey}-${slotIdx}`}
                                    className="min-w-0 flex-1"
                                  />
                                );
                              }
                            const statusToken = STATUS_TOKENS[card.status];
                            return (
                              <Pressable
                                key={card.jornadaId}
                                onPress={() =>
                                  router.push({
                                    pathname: '/jornada/[id]',
                                    params: { id: card.jornadaId },
                                  })
                                }
                                accessibilityRole="button"
                                accessibilityLabel={`Abrir jornada de ${card.titulo}`}
                                testID={`friend-journey-card-${card.jornadaId}`}
                                className="min-w-0 flex-1 gap-2 rounded-cover hover:opacity-90 active:opacity-85"
                              >
                                <View className="relative w-full">
                                  <CoverImage
                                    uri={card.coverUrl}
                                    tipo={card.tipo}
                                    titulo={card.titulo}
                                  />
                                  {card.nota !== null ? (
                                    <View className="absolute bottom-1 right-1 rounded-pill border border-border bg-surface px-2 py-1">
                                      <Text className="font-body-medium text-label-sm text-tab-active">
                                        {formatRatingPtBr(card.nota)}
                                      </Text>
                                    </View>
                                  ) : null}
                                </View>
                                <View
                                  accessibilityRole="text"
                                  accessibilityLabel={`Status: ${statusToken.label}`}
                                  className={`max-w-full flex-row items-center gap-1 self-start rounded-pill px-2 py-1 ${statusToken.bgClassName}`}
                                >
                                  <StatusIcon
                                    name={statusToken.iconName}
                                    size={10}
                                    color={statusToken.textColor}
                                  />
                                  <Text
                                    numberOfLines={1}
                                    className={`shrink font-body-medium text-label-sm ${statusToken.textClassName}`}
                                  >
                                    {COMPACT_STATUS_LABELS[card.status]}
                                  </Text>
                                </View>
                                <Text
                                  numberOfLines={1}
                                  className="font-body-medium text-label-sm text-text-primary"
                                >
                                  {card.titulo}
                                </Text>
                              </Pressable>
                            );
                          })}
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>

                {/* Atividade recente do amigo (registros + comentários públicos liberados pelo RLS) */}
                {detail.recentActivities.length > 0 ? (
                  <View testID="friend-activity-section" className="gap-3">
                    <Text className="font-headline-semibold text-title-md text-text-primary">
                      Atividade recente
                    </Text>

                    <View className="gap-3">
                      {detail.recentActivities.map((act) => (
                        <View
                          key={act.registroId}
                          testID={`friend-activity-${act.registroId}`}
                          className="gap-3 rounded-card border border-border bg-surface p-4"
                        >
                          <Pressable
                            onPress={() =>
                              router.push({
                                pathname: '/jornada/[id]',
                                params: { id: act.jornadaId },
                              })
                            }
                            accessibilityRole="button"
                            accessibilityLabel={`Abrir jornada de ${act.titulo}`}
                            testID={`friend-activity-open-${act.registroId}`}
                            className="flex-row items-start gap-3 rounded-card p-1 hover:bg-surface-elevated/60 active:opacity-85"
                          >
                            <View className="w-16 shrink-0">
                              <CoverImage
                                uri={act.coverUrl}
                                tipo={act.tipo}
                                titulo={act.titulo}
                              />
                            </View>
                            <View className="min-w-0 flex-1 gap-1">
                              <View className="flex-row items-center justify-between gap-2">
                                <Text
                                  numberOfLines={1}
                                  className="min-w-0 flex-1 font-headline-semibold text-title-md text-text-primary"
                                >
                                  {act.titulo}
                                </Text>
                                <Text className="shrink-0 font-body text-label-sm text-text-secondary">
                                  {formatRelativeUpdatePtBr(act.data)}
                                </Text>
                              </View>

                              <Text className="font-body text-body-sm text-text-secondary">
                                {formatFriendProgressSentence(act)}
                              </Text>

                              {act.nota !== null ? (
                                <View className="flex-row items-center gap-1 pt-1">
                                  <Star
                                    size={14}
                                    color={starStrokeColor}
                                    fill={brand.amber}
                                    strokeWidth={1.6}
                                  />
                                  <Text className="font-body-medium text-label-sm text-tab-active">
                                    {formatRatingPtBr(act.nota)}
                                  </Text>
                                </View>
                              ) : null}

                              {act.comentarioTexto ? (
                                <View
                                  testID={`friend-comment-${act.registroId}`}
                                  className="mt-1 rounded-cover bg-surface-elevated px-3 py-2"
                                >
                                  <Text
                                    numberOfLines={4}
                                    className="font-body text-body-sm text-text-primary"
                                  >
                                    “{act.comentarioTexto}”
                                  </Text>
                                </View>
                              ) : null}
                            </View>
                          </Pressable>

                          {/* 4 reações oficiais (Stitch PerfilAmigoVisivelClaro) */}
                          <ReactionBar
                            registroId={act.registroId}
                            reactions={act.reactions}
                            busy={Boolean(busyReactionIds[act.registroId])}
                            onToggle={(registroId, tipo) => {
                              void handleToggleReaction(registroId, tipo);
                            }}
                          />
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}
