import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  Check,
  Copy,
  Link2,
  Search,
  ShieldOff,
  UserPlus,
  Users,
  X,
} from 'lucide-react-native';

import { SkeletonShimmer } from '@/components/MotionPrimitives';
import { useOptionalAuth } from '@/lib/auth';
import { getUserInitials } from '@/lib/journey-schemas';
import {
  acceptFollowRequest,
  blockUser,
  cancelOrUnfollowUser,
  copyOrShareInviteLink,
  declineOrRemoveFollower,
  fetchSocialOverview,
  followUser,
  searchSocialProfiles,
  subscribeSocialChanged,
} from '@/lib/social';
import {
  buildInviteLink,
  socialSearchSchema,
  type SearchProfileResult,
  type SocialOverviewData,
} from '@/lib/social-schemas';
import { useTheme } from '@/lib/theme';
import { STATUS_TOKENS } from '@/lib/theme-tokens';

type SocialTabKey = 'solicitacoes' | 'seguidores' | 'seguindo';

type InlineConfirmState =
  | { readonly kind: 'remove_follower'; readonly targetId: string }
  | { readonly kind: 'block_user'; readonly targetId: string }
  | { readonly kind: 'unfollow'; readonly targetId: string }
  | null;

const SKELETON_ROWS = [0, 1, 2, 3] as const;

export default function SocialScreen() {
  const insets = useSafeAreaInsets();
  const { isDark, colors, brand } = useTheme();
  const auth = useOptionalAuth();
  const userId = auth?.user?.id ?? null;
  const myUsername = auth?.profile?.username ?? null;

  const [activeTab, setActiveTab] = useState<SocialTabKey>('solicitacoes');
  const [searchText, setSearchText] = useState('');
  const [searchState, setSearchState] = useState<{
    readonly loading: boolean;
    readonly results: SearchProfileResult[];
    readonly error: string | null;
    readonly queryUsed: string;
  }>({
    loading: false,
    results: [],
    error: null,
    queryUsed: '',
  });

  const [overviewState, setOverviewState] = useState<{
    readonly ownerId: string | null;
    readonly data: SocialOverviewData | null;
    readonly error: string | null;
  }>({
    ownerId: null,
    data: null,
    error: null,
  });
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [confirmState, setConfirmState] = useState<InlineConfirmState>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [inviteCopied, setInviteCopied] = useState(false);

  const overviewReqIdRef = useRef(0);
  const searchReqIdRef = useRef(0);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadKey = userId ? `${userId}:${reloadNonce}` : null;
  const hasOwnerOverview = Boolean(
    userId && overviewState.ownerId === userId && overviewState.data
  );
  const isLoading = Boolean(
    loadKey && loadedKey !== loadKey && !hasOwnerOverview
  );

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    return subscribeSocialChanged(() => {
      setReloadNonce((prev) => prev + 1);
    });
  }, []);

  useEffect(() => {
    const reqId = ++overviewReqIdRef.current;

    if (!userId || !loadKey) {
      void Promise.resolve().then(() => {
        if (reqId !== overviewReqIdRef.current) return;
        setOverviewState({ ownerId: null, data: null, error: null });
        setLoadedKey(null);
      });
      return;
    }

    void fetchSocialOverview(userId)
      .then((res) => {
        if (reqId !== overviewReqIdRef.current) return;
        if (!res.ok || !res.data) {
          setOverviewState((prev) => {
            if (prev.ownerId === userId && prev.data) {
              return prev;
            }
            return {
              ownerId: userId,
              data: null,
              error:
                res.error ??
                'Não foi possível atualizar suas conexões. Verifique sua conexão e tente novamente.',
            };
          });
          setLoadedKey(loadKey);
          return;
        }
        setOverviewState({
          ownerId: userId,
          data: res.data,
          error: null,
        });
        setLoadedKey(loadKey);
      })
      .catch(() => {
        if (reqId !== overviewReqIdRef.current) return;
        setOverviewState((prev) => {
          if (prev.ownerId === userId && prev.data) {
            return prev;
          }
          return {
            ownerId: userId,
            data: null,
            error:
              'Não foi possível atualizar suas conexões. Verifique sua conexão e tente novamente.',
          };
        });
        setLoadedKey(loadKey);
      });
  }, [userId, loadKey]);

  // Busca com debounce e validação Zod (lib/social-schemas)
  useEffect(() => {
    const reqId = ++searchReqIdRef.current;
    const parsed = socialSearchSchema.safeParse(searchText);

    if (!userId || !parsed.success) {
      void Promise.resolve().then(() => {
        if (reqId !== searchReqIdRef.current) return;
        setSearchState({
          loading: false,
          results: [],
          error: null,
          queryUsed: '',
        });
      });
      return;
    }

    const query = parsed.data;
    const timer = setTimeout(() => {
      setSearchState((prev) => ({
        ...prev,
        loading: true,
        error: null,
        queryUsed: query,
      }));

      void searchSocialProfiles(userId, query)
        .then((res) => {
          if (reqId !== searchReqIdRef.current) return;
          if (!res.ok) {
            setSearchState({
              loading: false,
              results: [],
              error: res.error ?? 'Não foi possível buscar perfis agora.',
              queryUsed: query,
            });
            return;
          }
          setSearchState({
            loading: false,
            results: res.results,
            error: null,
            queryUsed: query,
          });
        })
        .catch(() => {
          if (reqId !== searchReqIdRef.current) return;
          setSearchState({
            loading: false,
            results: [],
            error: 'Não foi possível buscar perfis agora.',
            queryUsed: query,
          });
        });
    }, 250);

    return () => clearTimeout(timer);
  }, [userId, searchText, reloadNonce]);

  const overview =
    userId && overviewState.ownerId === userId ? overviewState.data : null;
  const loadError =
    userId && overviewState.ownerId === userId && !overview
      ? overviewState.error
      : null;

  const inviteInfo = useMemo(() => {
    if (!myUsername) return null;
    const origin =
      Platform.OS === 'web' && typeof window !== 'undefined'
        ? window.location?.origin
        : null;
    return buildInviteLink(myUsername, origin);
  }, [myUsername]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/perfil');
    }
  };

  const handleRetry = useCallback(() => {
    setOverviewState({ ownerId: null, data: null, error: null });
    setLoadedKey(null);
    setReloadNonce((prev) => prev + 1);
  }, []);

  const handleCopyInvite = async () => {
    if (!myUsername) return;
    setActionError(null);
    const res = await copyOrShareInviteLink(myUsername);
    if (!res.ok) {
      setActionError(res.error ?? 'Não foi possível compartilhar o convite.');
      return;
    }
    setInviteCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setInviteCopied(false);
    }, 2500);
  };

  const handleOpenFriend = (username: string) => {
    router.push({
      pathname: '/u/[username]',
      params: { username },
    });
  };

  const handleAcceptRequest = async (seguidorId: string, username: string) => {
    if (!userId || busyKey) return;
    setActionError(null);
    setActionSuccess(null);
    setBusyKey(`accept:${seguidorId}`);
    try {
      const res = await acceptFollowRequest(userId, seguidorId);
      if (!res.ok) {
        setActionError(
          res.error ?? 'Não foi possível aceitar esta solicitação.'
        );
        return;
      }
      setActionSuccess(`@${username} agora segue você.`);
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeclineOrRemove = async (
    seguidorId: string,
    username: string,
    isRequest: boolean
  ) => {
    if (!userId || busyKey) return;
    setActionError(null);
    setActionSuccess(null);
    setConfirmState(null);
    setBusyKey(`remove:${seguidorId}`);
    try {
      const res = await declineOrRemoveFollower(userId, seguidorId);
      if (!res.ok) {
        setActionError(
          res.error ??
            (isRequest
              ? 'Não foi possível recusar esta solicitação.'
              : 'Não foi possível remover este seguidor.')
        );
        return;
      }
      setActionSuccess(
        isRequest
          ? `Solicitação de @${username} recusada.`
          : `@${username} removido dos seus seguidores.`
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleBlock = async (targetId: string, username: string) => {
    if (!userId || busyKey) return;
    setActionError(null);
    setActionSuccess(null);
    setConfirmState(null);
    setBusyKey(`block:${targetId}`);
    try {
      const res = await blockUser(userId, targetId);
      if (!res.ok) {
        setActionError(res.error ?? 'Não foi possível bloquear esta conta.');
        return;
      }
      setActionSuccess(`@${username} foi bloqueado.`);
    } finally {
      setBusyKey(null);
    }
  };

  const handleUnfollowOrCancel = async (
    targetId: string,
    username: string,
    wasPending: boolean
  ) => {
    if (!userId || busyKey) return;
    setActionError(null);
    setActionSuccess(null);
    setConfirmState(null);
    setBusyKey(`unfollow:${targetId}`);
    try {
      const res = await cancelOrUnfollowUser(userId, targetId);
      if (!res.ok) {
        setActionError(
          res.error ?? 'Não foi possível atualizar este seguimento.'
        );
        return;
      }
      setActionSuccess(
        wasPending
          ? `Solicitação para @${username} cancelada.`
          : `Você deixou de seguir @${username}.`
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleFollowFromSearch = async (target: SearchProfileResult) => {
    if (!userId || busyKey) return;
    setActionError(null);
    setActionSuccess(null);
    setBusyKey(`follow:${target.id}`);
    try {
      if (target.relation === 'none') {
        const res = await followUser(userId, target);
        if (!res.ok) {
          setActionError(res.error ?? 'Não foi possível seguir este usuário.');
          return;
        }
        setActionSuccess(
          res.estado === 'aceito'
            ? `Agora você segue @${target.username}.`
            : `Solicitação enviada para @${target.username}.`
        );
      } else {
        const wasPending = target.relation === 'pending_outgoing';
        const res = await cancelOrUnfollowUser(userId, target.id);
        if (!res.ok) {
          setActionError(res.error ?? 'Não foi possível atualizar o seguimento.');
          return;
        }
        setActionSuccess(
          wasPending
            ? `Solicitação para @${target.username} cancelada.`
            : `Você deixou de seguir @${target.username}.`
        );
      }
    } finally {
      setBusyKey(null);
    }
  };

  const requests = overview?.requests ?? [];
  const followers = overview?.followers ?? [];
  const following = overview?.following ?? [];
  const acceptedFollowing = following.filter((p) => p.estado === 'aceito');
  const pendingOutgoing = following.filter((p) => p.estado === 'pendente');
  const hasValidSearch = socialSearchSchema.safeParse(searchText).success;
  const showShortSearchHint =
    searchText.trim().replace(/^@+/, '').length === 1;

  const whiteOnWine = STATUS_TOKENS.desistido.textColor;

  return (
    <View className="flex-1 bg-background">
      {/* Cabeçalho empilhado (Stitch SocialSolicitacoesClaro / SocialSeguidoresEscuro) */}
      <View
        className="border-b border-border bg-surface"
        style={{ paddingTop: insets.top }}
      >
        <View className="mx-auto w-full max-w-2xl flex-row items-center justify-between gap-2 px-4 py-3">
          <Pressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            testID="social-back-button"
            className="min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-pill active:bg-surface-elevated"
          >
            <ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2} />
          </Pressable>

          <Text
            accessibilityRole="header"
            numberOfLines={1}
            className="flex-1 font-headline text-headline-md text-text-primary"
          >
            Conexões
          </Text>

          <Pressable
            onPress={() => router.push('/bloqueados')}
            accessibilityRole="button"
            accessibilityLabel="Contas bloqueadas"
            testID="social-blocked-button"
            className="min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-pill border border-border bg-surface active:bg-surface-elevated"
          >
            <ShieldOff size={20} color={colors.textPrimary} strokeWidth={2} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="mx-auto w-full max-w-2xl flex-grow gap-4 px-4 py-4 pb-8"
      >
        {actionError ? (
          <View
            accessibilityRole="alert"
            testID="social-action-error"
            className="flex-row items-start gap-3 rounded-card border border-error bg-error/10 p-3"
          >
            <AlertCircle size={18} color={colors.error} strokeWidth={2} />
            <Text className="flex-1 font-body-medium text-body-sm text-error">
              {actionError}
            </Text>
          </View>
        ) : null}

        {actionSuccess ? (
          <View
            accessibilityRole="alert"
            testID="social-action-success"
            className="flex-row items-center gap-3 rounded-card border border-status-done bg-surface p-3"
          >
            <Check size={18} color={colors.tabActive} strokeWidth={2.2} />
            <Text className="flex-1 font-body-medium text-body-sm text-text-primary">
              {actionSuccess}
            </Text>
          </View>
        ) : null}

        {/* Estado de erro principal (Stitch SocialErro) */}
        {loadError ? (
          <View className="flex-1 gap-4">
            <View
              accessibilityRole="alert"
              className="flex-row items-start gap-3 rounded-card bg-error p-4"
            >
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
                {loadError}
              </Text>
            </View>

            <View className="flex-1 items-center justify-center py-8">
              <View
                testID="social-error-state"
                className="w-full items-center gap-4 rounded-card border border-border bg-surface p-6"
              >
                <View className="h-14 w-14 items-center justify-center rounded-pill bg-error/10">
                  <AlertCircle size={28} color={colors.error} strokeWidth={2} />
                </View>
                <View className="items-center gap-1">
                  <Text className="text-center font-headline-semibold text-title-md text-text-primary">
                    Falha ao carregar conexões
                  </Text>
                  <Text className="text-center font-body text-body-sm text-text-secondary">
                    Suas solicitações e seguidores não puderam ser carregados
                    agora.
                  </Text>
                </View>
                <Pressable
                  onPress={handleRetry}
                  accessibilityRole="button"
                  accessibilityLabel="Tentar novamente"
                  testID="social-retry-button"
                  className="min-h-[44px] w-full max-w-xs items-center justify-center rounded-pill bg-brand-amber px-6 py-3"
                >
                  <Text className="font-body-medium text-label-md text-brand-navy">
                    Tentar novamente
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : (
          <>
            {/* Campo de busca por nome ou @usuario */}
            <View className="gap-2">
              <View
                testID="social-search-input-group"
                className="trilou-input-group flex-row items-center gap-2 overflow-hidden rounded-pill border border-border bg-surface px-3"
              >
                <View className="shrink-0">
                  <Search
                    size={16}
                    color={colors.textSecondary}
                    strokeWidth={2}
                  />
                </View>
                <TextInput
                  value={searchText}
                  onChangeText={setSearchText}
                  placeholder="Buscar por nome ou @usuario..."
                  placeholderTextColor={colors.textSecondary}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!isLoading}
                  accessibilityLabel="Buscar por nome ou @usuario"
                  testID="social-search-input"
                  className="min-h-[44px] min-w-0 flex-1 py-2 font-body text-body-sm text-text-primary"
                />
                {searchText.length > 0 ? (
                  <Pressable
                    onPress={() => setSearchText('')}
                    accessibilityRole="button"
                    accessibilityLabel="Limpar busca"
                    testID="social-search-clear"
                    className="min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-pill"
                  >
                    <X size={16} color={colors.textSecondary} strokeWidth={2} />
                  </Pressable>
                ) : null}
              </View>

              {showShortSearchHint ? (
                <Text className="px-2 font-body text-label-sm text-text-secondary">
                  Digite pelo menos 2 caracteres para buscar amigos.
                </Text>
              ) : null}
            </View>

            {/* Resultados de busca quando usuário está pesquisando */}
            {hasValidSearch ? (
              <View
                testID="social-search-results"
                className="gap-3 rounded-card border border-border bg-surface p-4"
              >
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="font-headline-semibold text-title-md text-text-primary">
                    Resultados da busca
                  </Text>
                  {searchState.loading ? (
                    <ActivityIndicator
                      size="small"
                      color={isDark ? colors.tabActive : brand.wine}
                    />
                  ) : null}
                </View>

                {searchState.error ? (
                  <Text className="font-body text-body-sm text-error">
                    {searchState.error}
                  </Text>
                ) : !searchState.loading && searchState.results.length === 0 ? (
                  <Text
                    testID="social-search-empty"
                    className="font-body text-body-sm text-text-secondary"
                  >
                    Nenhum perfil encontrado para “{searchState.queryUsed}”.
                  </Text>
                ) : (
                  <View className="gap-2">
                    {searchState.results.map((item) => {
                      const isRowBusy = busyKey === `follow:${item.id}`;
                      const actionLabel =
                        item.relation === 'following'
                          ? 'Seguindo'
                          : item.relation === 'pending_outgoing'
                            ? 'Pendente'
                            : item.publico
                              ? 'Seguir'
                              : 'Solicitar';

                      return (
                        <View
                          key={item.id}
                          testID={`social-search-card-${item.username}`}
                          className="flex-row items-center justify-between gap-3 rounded-card border border-border bg-background p-3"
                        >
                          <Pressable
                            onPress={() => handleOpenFriend(item.username)}
                            accessibilityRole="button"
                            accessibilityLabel={`Abrir perfil de ${item.nome}`}
                            className="min-h-[44px] min-w-0 flex-1 flex-row items-center gap-3"
                          >
                            <View
                              className={`h-10 w-10 shrink-0 items-center justify-center rounded-pill ${
                                isDark
                                  ? 'border border-border bg-surface-elevated'
                                  : 'bg-brand-navy'
                              }`}
                            >
                              <Text
                                className={`font-headline-semibold text-label-sm ${
                                  isDark
                                    ? 'text-text-primary'
                                    : 'text-status-on-dark'
                                }`}
                              >
                                {getUserInitials(item.nome)}
                              </Text>
                            </View>
                            <View className="min-w-0 flex-1">
                              <Text
                                numberOfLines={1}
                                className="font-body-medium text-label-md text-text-primary"
                              >
                                {item.nome}
                              </Text>
                              <Text
                                numberOfLines={1}
                                className="font-body text-label-sm text-text-secondary"
                              >
                                @{item.username}
                              </Text>
                              {item.incomingPending ? (
                                <Text
                                  testID={`social-search-incoming-${item.username}`}
                                  numberOfLines={1}
                                  className={`font-body-medium text-label-sm ${
                                    isDark ? 'text-tab-active' : 'text-brand-wine'
                                  }`}
                                >
                                  Pediu para seguir você
                                </Text>
                              ) : null}
                            </View>
                          </Pressable>

                          <Pressable
                            onPress={() => void handleFollowFromSearch(item)}
                            disabled={Boolean(busyKey)}
                            accessibilityRole="button"
                            accessibilityLabel={`${actionLabel} ${item.nome}`}
                            testID={`social-search-follow-${item.username}`}
                            className={`min-h-[44px] shrink-0 flex-row items-center justify-center gap-1 rounded-pill px-4 py-2 ${
                              item.relation === 'none'
                                ? 'bg-brand-wine'
                                : 'border border-border bg-surface-elevated'
                            }`}
                          >
                            {isRowBusy ? (
                              <ActivityIndicator
                                size="small"
                                color={
                                  item.relation === 'none'
                                    ? whiteOnWine
                                    : colors.textPrimary
                                }
                              />
                            ) : null}
                            <Text
                              className={`font-body-medium text-label-sm ${
                                item.relation === 'none'
                                  ? 'text-status-on-dark'
                                  : 'text-text-primary'
                              }`}
                            >
                              {actionLabel}
                            </Text>
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            ) : null}

            {/* Cartão Link de convite (Stitch SocialSolicitacoesClaro) */}
            {inviteInfo && !isLoading ? (
              <View
                testID="social-invite-card"
                className="gap-3 rounded-card border border-brand-wine/30 bg-surface p-4"
              >
                <View className="flex-row items-start gap-3">
                  <View className="h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-brand-wine/15">
                    <Link2
                      size={18}
                      color={isDark ? colors.tabActive : brand.wine}
                      strokeWidth={2}
                    />
                  </View>
                  <View className="min-w-0 flex-1 gap-1">
                    <Text className="font-headline-semibold text-title-md text-text-primary">
                      Seu link de convite
                    </Text>
                    <Text
                      testID="social-invite-url"
                      numberOfLines={1}
                      className={`font-body-medium text-label-md ${
                        isDark ? 'text-tab-active' : 'text-brand-wine'
                      }`}
                    >
                      {inviteInfo.display}
                    </Text>
                    <Text className="font-body text-label-sm text-text-secondary">
                      Perfis privados: novos seguidores passam pela sua
                      aprovação.
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => void handleCopyInvite()}
                  accessibilityRole="button"
                  accessibilityLabel="Copiar link de convite"
                  testID="social-copy-invite-button"
                  className="min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill bg-brand-wine px-4 py-3 active:opacity-90"
                >
                  {inviteCopied ? (
                    <Check size={16} color={whiteOnWine} strokeWidth={2.2} />
                  ) : (
                    <Copy size={16} color={whiteOnWine} strokeWidth={2} />
                  )}
                  <Text
                    testID="social-copy-invite-label"
                    className="font-body-medium text-label-md text-status-on-dark"
                  >
                    {inviteCopied ? 'Link copiado!' : 'Copiar link'}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {/* Abas segmentadas 3 colunas (Solicitações / Seguidores / Seguindo) */}
            <View
              accessibilityRole="tablist"
              accessibilityLabel="Categorias de conexões"
              className="flex-row gap-1 rounded-pill border border-border bg-surface-elevated p-1"
            >
              {(
                [
                  {
                    key: 'solicitacoes',
                    shortLabel: 'Solicit.',
                    fullLabel: 'Solicitações',
                    count: isLoading ? null : requests.length,
                  },
                  {
                    key: 'seguidores',
                    shortLabel: 'Seguidores',
                    fullLabel: 'Seguidores',
                    count: isLoading ? null : followers.length,
                  },
                  {
                    key: 'seguindo',
                    shortLabel: 'Seguindo',
                    fullLabel: 'Seguindo',
                    count: isLoading ? null : acceptedFollowing.length,
                  },
                ] as const
              ).map((tab) => {
                const selected = activeTab === tab.key;
                const accessibilityLabel =
                  tab.count === null
                    ? tab.fullLabel
                    : `${tab.fullLabel} (${tab.count})`;
                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => {
                      setActiveTab(tab.key);
                      setConfirmState(null);
                    }}
                    accessibilityRole="tab"
                    accessibilityLabel={accessibilityLabel}
                    accessibilityState={{ selected }}
                    aria-selected={selected}
                    testID={`social-tab-${tab.key}`}
                    className={`min-h-[44px] min-w-0 flex-1 flex-row items-center justify-center gap-1 rounded-pill px-1 py-2 ${
                      selected ? 'bg-brand-wine' : 'hover:bg-surface'
                    }`}
                  >
                    {tab.shortLabel !== tab.fullLabel ? (
                      <>
                        <Text
                          numberOfLines={1}
                          className={`shrink font-body-medium text-label-sm sm:hidden ${
                            selected
                              ? 'text-status-on-dark'
                              : 'text-text-secondary'
                          }`}
                        >
                          {tab.shortLabel}
                        </Text>
                        <Text
                          numberOfLines={1}
                          className={`hidden shrink font-body-medium text-label-sm sm:flex ${
                            selected
                              ? 'text-status-on-dark'
                              : 'text-text-secondary'
                          }`}
                        >
                          {tab.fullLabel}
                        </Text>
                      </>
                    ) : (
                      <Text
                        numberOfLines={1}
                        className={`shrink font-body-medium text-label-sm ${
                          selected
                            ? 'text-status-on-dark'
                            : 'text-text-secondary'
                        }`}
                      >
                        {tab.shortLabel}
                      </Text>
                    )}
                    {tab.count !== null ? (
                      <View
                        className={`shrink-0 rounded-pill px-1 py-0.5 ${
                          selected
                            ? 'bg-status-on-dark/20'
                            : 'border border-border bg-surface'
                        }`}
                      >
                        <Text
                          className={`font-body-medium text-label-sm ${
                            selected
                              ? 'text-status-on-dark'
                              : 'text-text-primary'
                          }`}
                        >
                          {tab.count > 99 ? '99+' : tab.count}
                        </Text>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>

            {/* Conteúdo das abas */}
            {isLoading ? (
              /* Estado carregando (Stitch SocialCarregando) */
              <View
                testID="social-loading-state"
                aria-busy
                accessibilityLabel="Carregando conexões"
                className="gap-3"
              >
                {SKELETON_ROWS.map((idx) => (
                  <View
                    key={idx}
                    className="flex-row items-center justify-between gap-3 rounded-card border border-border bg-surface p-4"
                  >
                    <View className="flex-1 flex-row items-center gap-3">
                      <SkeletonShimmer className="h-11 w-11 rounded-pill bg-surface-elevated" />
                      <View className="flex-1 gap-2">
                        <SkeletonShimmer className="h-4 w-32 rounded-pill bg-surface-elevated" />
                        <SkeletonShimmer className="h-3 w-20 rounded-pill bg-surface-elevated" />
                      </View>
                    </View>
                    <SkeletonShimmer className="h-11 w-20 rounded-pill bg-surface-elevated" />
                  </View>
                ))}
              </View>
            ) : activeTab === 'solicitacoes' ? (
              requests.length === 0 ? (
                <View
                  testID="social-empty-solicitacoes"
                  className="flex-1 items-center justify-center gap-3 px-4 py-8"
                >
                  <View className="h-16 w-16 items-center justify-center rounded-pill border border-border bg-surface-elevated">
                    <UserPlus
                      size={28}
                      color={isDark ? colors.tabActive : brand.wine}
                      strokeWidth={2}
                    />
                  </View>
                  <Text className="text-center font-headline-semibold text-title-md text-text-primary">
                    Nenhuma solicitação pendente
                  </Text>
                  <Text className="max-w-xs text-center font-body text-body-sm text-text-secondary">
                    Compartilhe seu link de convite ou busque amigos pelo
                    @usuario para começar a trocar reações no Trilou.
                  </Text>
                </View>
              ) : (
                <View testID="social-requests-list" className="gap-3">
                  {requests.map((req, idx) => {
                    const accepting = busyKey === `accept:${req.id}`;
                    const declining = busyKey === `remove:${req.id}`;
                    return (
                      <View
                        key={req.id}
                        testID={`social-request-card-${req.username}`}
                        className="gap-3 rounded-card border border-border bg-surface p-4"
                      >
                        <Pressable
                          onPress={() => handleOpenFriend(req.username)}
                          accessibilityRole="button"
                          accessibilityLabel={`Abrir perfil de ${req.nome}`}
                          className="flex-row items-center gap-3"
                        >
                          <View
                            className={`h-11 w-11 shrink-0 items-center justify-center rounded-pill ${
                              idx % 2 === 1
                                ? 'bg-brand-wine'
                                : isDark
                                  ? 'border border-border bg-surface-elevated'
                                  : 'bg-brand-navy'
                            }`}
                          >
                            <Text
                              className={`font-headline-semibold text-label-md ${
                                idx % 2 === 1 || !isDark
                                  ? 'text-status-on-dark'
                                  : 'text-text-primary'
                              }`}
                            >
                              {getUserInitials(req.nome)}
                            </Text>
                          </View>
                          <View className="min-w-0 flex-1">
                            <View className="flex-row items-center gap-2">
                              <Text
                                numberOfLines={1}
                                className="shrink font-headline-semibold text-title-md text-text-primary"
                              >
                                {req.nome}
                              </Text>
                              <Text
                                numberOfLines={1}
                                className="font-body text-label-sm text-text-secondary"
                              >
                                @{req.username}
                              </Text>
                            </View>
                            <Text className="font-body text-body-sm text-text-secondary">
                              Pediu para seguir você
                            </Text>
                          </View>
                        </Pressable>

                        <View className="flex-row gap-3">
                          <Pressable
                            onPress={() =>
                              void handleAcceptRequest(req.id, req.username)
                            }
                            disabled={Boolean(busyKey)}
                            accessibilityRole="button"
                            accessibilityLabel={`Aceitar solicitação de ${req.nome}`}
                            testID={`social-accept-${req.username}`}
                            className="min-h-[44px] flex-1 flex-row items-center justify-center gap-2 rounded-pill bg-brand-wine px-4 py-2 active:opacity-90"
                          >
                            {accepting ? (
                              <ActivityIndicator
                                size="small"
                                color={whiteOnWine}
                              />
                            ) : null}
                            <Text className="font-body-medium text-label-md text-status-on-dark">
                              Aceitar
                            </Text>
                          </Pressable>

                          <Pressable
                            onPress={() =>
                              void handleDeclineOrRemove(
                                req.id,
                                req.username,
                                true
                              )
                            }
                            disabled={Boolean(busyKey)}
                            accessibilityRole="button"
                            accessibilityLabel={`Recusar solicitação de ${req.nome}`}
                            testID={`social-decline-${req.username}`}
                            className="min-h-[44px] flex-1 flex-row items-center justify-center gap-2 rounded-pill border border-border bg-surface-elevated px-4 py-2 active:opacity-80"
                          >
                            {declining ? (
                              <ActivityIndicator
                                size="small"
                                color={colors.textPrimary}
                              />
                            ) : null}
                            <Text className="font-body-medium text-label-md text-text-primary">
                              Recusar
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )
            ) : activeTab === 'seguidores' ? (
              followers.length === 0 ? (
                <View
                  testID="social-empty-seguidores"
                  className="flex-1 items-center justify-center gap-3 px-4 py-8"
                >
                  <View className="h-16 w-16 items-center justify-center rounded-pill border border-border bg-surface-elevated">
                    <Users
                      size={28}
                      color={isDark ? colors.tabActive : brand.wine}
                      strokeWidth={2}
                    />
                  </View>
                  <Text className="text-center font-headline-semibold text-title-md text-text-primary">
                    Nenhum seguidor ainda
                  </Text>
                  <Text className="max-w-xs text-center font-body text-body-sm text-text-secondary">
                    Compartilhe seu link de convite para que amigos possam
                    acompanhar suas leituras, filmes, séries, jogos e cursos.
                  </Text>
                </View>
              ) : (
                <View testID="social-followers-list" className="gap-3">
                  {followers.map((follower, idx) => {
                    const confirmingRemove =
                      confirmState?.kind === 'remove_follower' &&
                      confirmState.targetId === follower.id;
                    const confirmingBlock =
                      confirmState?.kind === 'block_user' &&
                      confirmState.targetId === follower.id;
                    return (
                      <View
                        key={follower.id}
                        testID={`social-follower-card-${follower.username}`}
                        className="gap-3 rounded-card border border-border bg-surface p-3"
                      >
                        <View className="flex-row items-center justify-between gap-2">
                          <Pressable
                            onPress={() => handleOpenFriend(follower.username)}
                            accessibilityRole="button"
                            accessibilityLabel={`Abrir perfil de ${follower.nome}`}
                            className="min-h-[44px] min-w-0 flex-1 flex-row items-center gap-3"
                          >
                            <View
                              className={`h-10 w-10 shrink-0 items-center justify-center rounded-pill ${
                                idx % 2 === 1
                                  ? 'bg-brand-wine'
                                  : 'border border-border bg-surface-elevated'
                              }`}
                            >
                              <Text
                                className={`font-headline-semibold text-label-sm ${
                                  idx % 2 === 1
                                    ? 'text-status-on-dark'
                                    : 'text-text-primary'
                                }`}
                              >
                                {getUserInitials(follower.nome)}
                              </Text>
                            </View>
                            <View className="min-w-0 flex-1">
                              <Text
                                numberOfLines={1}
                                className="font-body-medium text-label-md text-text-primary"
                              >
                                {follower.nome}
                              </Text>
                              <Text
                                numberOfLines={1}
                                className="font-body text-label-sm text-text-secondary"
                              >
                                @{follower.username}
                              </Text>
                            </View>
                          </Pressable>

                          <View className="shrink-0 flex-row items-center gap-2">
                            <Pressable
                              onPress={() =>
                                setConfirmState(
                                  confirmingRemove
                                    ? null
                                    : {
                                        kind: 'remove_follower',
                                        targetId: follower.id,
                                      }
                                )
                              }
                              disabled={Boolean(busyKey)}
                              accessibilityRole="button"
                              accessibilityLabel={`Remover seguidor ${follower.nome}`}
                              testID={`social-remove-follower-${follower.username}`}
                              className="min-h-[44px] items-center justify-center rounded-pill border border-border bg-surface-elevated px-3 py-2"
                            >
                              <Text className="font-body-medium text-label-sm text-text-primary">
                                Remover
                              </Text>
                            </Pressable>

                            <Pressable
                              onPress={() =>
                                setConfirmState(
                                  confirmingBlock
                                    ? null
                                    : {
                                        kind: 'block_user',
                                        targetId: follower.id,
                                      }
                                )
                              }
                              disabled={Boolean(busyKey)}
                              accessibilityRole="button"
                              accessibilityLabel={`Bloquear ${follower.nome}`}
                              testID={`social-block-follower-${follower.username}`}
                              className="min-h-[44px] min-w-[44px] items-center justify-center rounded-pill border border-border bg-surface-elevated"
                            >
                              <Ban
                                size={16}
                                color={colors.error}
                                strokeWidth={2}
                              />
                            </Pressable>
                          </View>
                        </View>

                        {confirmingRemove || confirmingBlock ? (
                          <View
                            testID={`social-confirm-bar-${follower.username}`}
                            className="flex-row items-center justify-between gap-2 rounded-card border border-error bg-error/10 px-3 py-2"
                          >
                            <Text className="flex-1 font-body-medium text-label-sm text-text-primary">
                              {confirmingBlock
                                ? `Bloquear @${follower.username}?`
                                : `Remover @${follower.username}?`}
                            </Text>
                            <View className="flex-row items-center gap-2">
                              <Pressable
                                onPress={() => setConfirmState(null)}
                                disabled={Boolean(busyKey)}
                                accessibilityRole="button"
                                accessibilityLabel="Cancelar"
                                className="min-h-[44px] items-center justify-center rounded-pill border border-border bg-surface px-3 py-2"
                              >
                                <Text className="font-body-medium text-label-sm text-text-primary">
                                  Cancelar
                                </Text>
                              </Pressable>
                              <Pressable
                                onPress={() =>
                                  confirmingBlock
                                    ? void handleBlock(
                                        follower.id,
                                        follower.username
                                      )
                                    : void handleDeclineOrRemove(
                                        follower.id,
                                        follower.username,
                                        false
                                      )
                                }
                                disabled={Boolean(busyKey)}
                                accessibilityRole="button"
                                accessibilityLabel="Confirmar ação"
                                testID={`social-confirm-action-${follower.username}`}
                                className="min-h-[44px] items-center justify-center rounded-pill bg-error px-3 py-2"
                              >
                                <Text
                                  className={`font-body-medium text-label-sm ${
                                    isDark
                                      ? 'text-brand-navy'
                                      : 'text-status-on-dark'
                                  }`}
                                >
                                  Confirmar
                                </Text>
                              </Pressable>
                            </View>
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              )
            ) : following.length === 0 ? (
              <View
                testID="social-empty-seguindo"
                className="flex-1 items-center justify-center gap-3 px-4 py-8"
              >
                <View className="h-16 w-16 items-center justify-center rounded-pill border border-border bg-surface-elevated">
                  <Search
                    size={28}
                    color={isDark ? colors.tabActive : brand.wine}
                    strokeWidth={2}
                  />
                </View>
                <Text className="text-center font-headline-semibold text-title-md text-text-primary">
                  Você ainda não segue ninguém
                </Text>
                <Text className="max-w-xs text-center font-body text-body-sm text-text-secondary">
                  Use a busca acima para encontrar amigos pelo nome ou @usuario.
                </Text>
              </View>
            ) : (
              <View testID="social-following-list" className="gap-4">
                {[
                  ...(pendingOutgoing.length > 0
                    ? [
                        {
                          key: 'pending',
                          title: `Solicitações enviadas (${pendingOutgoing.length})`,
                          testId: 'social-pending-outgoing-section',
                          items: pendingOutgoing,
                        },
                      ]
                    : []),
                  ...(acceptedFollowing.length > 0
                    ? [
                        {
                          key: 'accepted',
                          title:
                            pendingOutgoing.length > 0
                              ? `Seguindo (${acceptedFollowing.length})`
                              : null,
                          testId: 'social-accepted-following-section',
                          items: acceptedFollowing,
                        },
                      ]
                    : []),
                ].map((group) => (
                  <View
                    key={group.key}
                    testID={group.testId}
                    className="gap-3"
                  >
                    {group.title ? (
                      <Text className="font-body-medium text-label-sm text-text-secondary">
                        {group.title}
                      </Text>
                    ) : null}
                    {group.items.map((person) => {
                      const isPending = person.estado === 'pendente';
                      const confirmingUnfollow =
                        confirmState?.kind === 'unfollow' &&
                        confirmState.targetId === person.id;
                      return (
                        <View
                          key={person.id}
                          testID={`social-following-card-${person.username}`}
                          className="gap-3 rounded-card border border-border bg-surface p-3"
                        >
                          <View className="flex-row items-center justify-between gap-2">
                            <Pressable
                              onPress={() => handleOpenFriend(person.username)}
                              accessibilityRole="button"
                              accessibilityLabel={`Abrir perfil de ${person.nome}`}
                              className="min-h-[44px] min-w-0 flex-1 flex-row items-center gap-3"
                            >
                              <View className="h-10 w-10 shrink-0 items-center justify-center rounded-pill border border-border bg-surface-elevated">
                                <Text className="font-headline-semibold text-label-sm text-text-primary">
                                  {getUserInitials(person.nome)}
                                </Text>
                              </View>
                              <View className="min-w-0 flex-1">
                                <Text
                                  numberOfLines={1}
                                  className="font-body-medium text-label-md text-text-primary"
                                >
                                  {person.nome}
                                </Text>
                                <Text
                                  numberOfLines={1}
                                  className="font-body text-label-sm text-text-secondary"
                                >
                                  @{person.username}
                                </Text>
                              </View>
                            </Pressable>

                            <Pressable
                              onPress={() =>
                                setConfirmState(
                                  confirmingUnfollow
                                    ? null
                                    : { kind: 'unfollow', targetId: person.id }
                                )
                              }
                              disabled={Boolean(busyKey)}
                              accessibilityRole="button"
                              accessibilityLabel={
                                isPending
                                  ? `Cancelar solicitação para ${person.nome}`
                                  : `Deixar de seguir ${person.nome}`
                              }
                              testID={`social-following-action-${person.username}`}
                              className={`min-h-[44px] shrink-0 items-center justify-center rounded-pill px-4 py-2 ${
                                isPending
                                  ? 'border border-border bg-surface-elevated'
                                  : 'bg-brand-wine'
                              }`}
                            >
                              <Text
                                className={`font-body-medium text-label-sm ${
                                  isPending
                                    ? 'text-text-secondary'
                                    : 'text-status-on-dark'
                                }`}
                              >
                                {isPending ? 'Pendente' : 'Seguindo'}
                              </Text>
                            </Pressable>
                          </View>

                          {confirmingUnfollow ? (
                            <View
                              testID={`social-unfollow-confirm-${person.username}`}
                              className="flex-row items-center justify-between gap-2 rounded-card border border-border bg-surface-elevated px-3 py-2"
                            >
                              <Text className="flex-1 font-body-medium text-label-sm text-text-primary">
                                {isPending
                                  ? `Cancelar solicitação para @${person.username}?`
                                  : `Deixar de seguir @${person.username}?`}
                              </Text>
                              <View className="flex-row items-center gap-2">
                                <Pressable
                                  onPress={() => setConfirmState(null)}
                                  disabled={Boolean(busyKey)}
                                  accessibilityRole="button"
                                  accessibilityLabel="Cancelar"
                                  className="min-h-[44px] items-center justify-center rounded-pill border border-border bg-surface px-3 py-2"
                                >
                                  <Text className="font-body-medium text-label-sm text-text-primary">
                                    Manter
                                  </Text>
                                </Pressable>
                                <Pressable
                                  onPress={() =>
                                    void handleUnfollowOrCancel(
                                      person.id,
                                      person.username,
                                      isPending
                                    )
                                  }
                                  disabled={Boolean(busyKey)}
                                  accessibilityRole="button"
                                  accessibilityLabel="Confirmar"
                                  testID={`social-unfollow-confirm-btn-${person.username}`}
                                  className="min-h-[44px] items-center justify-center rounded-pill bg-brand-wine px-3 py-2"
                                >
                                  <Text className="font-body-medium text-label-sm text-status-on-dark">
                                    Confirmar
                                  </Text>
                                </Pressable>
                              </View>
                            </View>
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}
