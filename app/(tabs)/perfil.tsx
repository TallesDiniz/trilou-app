import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  AlertCircle,
  BookOpen,
  Globe,
  Link2,
  Lock,
  Pencil,
  Plus,
  Settings,
  Users,
} from 'lucide-react-native';

import { AnnualGoalCard } from '@/components/AnnualGoalCard';
import { BadgeShowcase } from '@/components/BadgeShowcase';
import { CoverImage } from '@/components/CoverImage';
import { EditProfileModal } from '@/components/EditProfileModal';
import { SkeletonShimmer } from '@/components/MotionPrimitives';
import { ProfileAvatar } from '@/components/ProfileAvatar';
import { QuickOnboardingCard } from '@/components/QuickOnboardingCard';
import { ScreenShell } from '@/components/ScreenShell';
import {
  clearAnnualGoal,
  dismissOnboarding,
  loadAnnualGoal,
  loadOnboardingDismissed,
  saveAnnualGoal,
} from '@/lib/annual-goal';
import { useOptionalAuth } from '@/lib/auth';
import { computeUserBadges, countAnnualCompletedWorks } from '@/lib/badges';
import { fetchUserLibrary, subscribeLibraryChanged } from '@/lib/library';
import type { LibraryEntry } from '@/lib/library-schemas';
import {
  DESKTOP_MAX_WIDTH_CLASS,
  chunkIntoColumns,
  useResponsiveLayout,
} from '@/lib/responsive';
import {
  copyOrShareInviteLink,
  fetchSocialOverview,
  notifySocialChanged,
  subscribeSocialChanged,
} from '@/lib/social';
import { useTheme } from '@/lib/theme';
import { showAppToast } from '@/lib/toast';
import { useSignedAvatarUrl } from '@/lib/use-signed-avatar';

export default function PerfilScreen() {
  const { isDark, colors, brand } = useTheme();
  const { libraryColumns, isTablet, isDesktop } = useResponsiveLayout();
  const isCompactMobile = !isTablet && !isDesktop;
  const auth = useOptionalAuth();

  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);

  const [socialCounts, setSocialCounts] = useState<{
    readonly ownerId: string | null;
    readonly requests: number;
    readonly followers: number;
    readonly following: number;
  }>({
    ownerId: null,
    requests: 0,
    followers: 0,
    following: 0,
  });
  const [socialNonce, setSocialNonce] = useState(0);
  const socialReqIdRef = useRef(0);

  const [libraryState, setLibraryState] = useState<{
    readonly ownerId: string | null;
    readonly entries: readonly LibraryEntry[];
    readonly error: string | null;
  }>({
    ownerId: null,
    entries: [],
    error: null,
  });
  const [libraryLoadedKey, setLibraryLoadedKey] = useState<string | null>(null);
  const [libraryNonce, setLibraryNonce] = useState(0);
  const libraryReqIdRef = useRef(0);

  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const [goalState, setGoalState] = useState<{
    readonly ownerId: string | null;
    readonly target: number | null;
  }>({ ownerId: null, target: null });
  const [onboardingState, setOnboardingState] = useState<{
    readonly ownerId: string | null;
    readonly dismissed: boolean;
  }>({ ownerId: null, dismissed: false });

  const userId = auth?.user?.id ?? null;
  const userEmail = auth?.user?.email ?? null;
  const profile = auth?.profile ?? null;
  const isPublic = profile?.publico ?? false;
  const activeSignedAvatarUrl = useSignedAvatarUrl(profile?.avatar_url);
  const libraryLoadKey = userId ? `${userId}:${libraryNonce}` : null;

  useEffect(() => {
    const unsubSocial = subscribeSocialChanged(() => {
      setSocialNonce((prev) => prev + 1);
    });
    const unsubLibrary = subscribeLibraryChanged(() => {
      setLibraryNonce((prev) => prev + 1);
    });
    return () => {
      unsubSocial();
      unsubLibrary();
    };
  }, []);

  useEffect(() => {
    const reqId = ++socialReqIdRef.current;
    if (!userId) {
      void Promise.resolve().then(() => {
        if (reqId !== socialReqIdRef.current) return;
        setSocialCounts({
          ownerId: null,
          requests: 0,
          followers: 0,
          following: 0,
        });
      });
      return;
    }

    void fetchSocialOverview(userId)
      .then((res) => {
        if (reqId !== socialReqIdRef.current || !res.ok || !res.data) return;
        setSocialCounts({
          ownerId: userId,
          requests: res.data.requests.length,
          followers: res.data.followers.length,
          following: res.data.following.filter((f) => f.estado === 'aceito')
            .length,
        });
      })
      .catch(() => {
        // Falha silenciosa nos contadores sociais
      });
  }, [userId, socialNonce]);

  useEffect(() => {
    const reqId = ++libraryReqIdRef.current;
    if (!userId || !libraryLoadKey) {
      return;
    }

    void fetchUserLibrary(userId, { includeProgress: false })
      .then((res) => {
        if (reqId !== libraryReqIdRef.current) return;
        if (!res.ok) {
          setLibraryState({
            ownerId: userId,
            entries: [],
            error:
              res.error ??
              'Não foi possível carregar sua estante de obras agora.',
          });
          setLibraryLoadedKey(libraryLoadKey);
          return;
        }
        setLibraryState({
          ownerId: userId,
          entries: res.entries,
          error: null,
        });
        setLibraryLoadedKey(libraryLoadKey);
      })
      .catch(() => {
        if (reqId !== libraryReqIdRef.current) return;
        setLibraryState({
          ownerId: userId,
          entries: [],
          error: 'Não foi possível carregar sua estante de obras agora.',
        });
        setLibraryLoadedKey(libraryLoadKey);
      });
  }, [userId, libraryLoadKey]);

  useEffect(() => {
    let active = true;
    if (!userId) return;
    void Promise.all([
      loadAnnualGoal(userId, currentYear),
      loadOnboardingDismissed(userId),
    ]).then(([target, dismissed]) => {
      if (!active) return;
      setGoalState({ ownerId: userId, target });
      setOnboardingState({ ownerId: userId, dismissed });
    });
    return () => {
      active = false;
    };
  }, [userId, currentYear]);

  const activeSocialCounts =
    userId && socialCounts.ownerId === userId ? socialCounts : null;
  const activeEntries = useMemo(
    () =>
      userId && libraryState.ownerId === userId ? libraryState.entries : [],
    [userId, libraryState]
  );
  const completedCount = useMemo(
    () => activeEntries.filter((e) => e.status === 'concluido').length,
    [activeEntries]
  );
  const annualCompletedCount = useMemo(
    () => countAnnualCompletedWorks(activeEntries, currentYear),
    [activeEntries, currentYear]
  );
  const badgesSummary = useMemo(
    () => computeUserBadges(activeEntries, currentYear),
    [activeEntries, currentYear]
  );
  const activeGoalTarget =
    userId && goalState.ownerId === userId ? goalState.target : null;
  const isOnboardingReady = Boolean(userId && onboardingState.ownerId === userId);
  const isOnboardingDismissed = isOnboardingReady
    ? onboardingState.dismissed
    : true;
  const isLibraryLoading = Boolean(userId && libraryState.ownerId !== userId);
  const isRefreshing = Boolean(
    libraryLoadKey &&
      libraryLoadedKey !== libraryLoadKey &&
      libraryState.ownerId === userId
  );
  const libraryError =
    userId && libraryState.ownerId === userId ? libraryState.error : null;

  const gridRows = useMemo(
    () => chunkIntoColumns<LibraryEntry>(activeEntries, libraryColumns),
    [activeEntries, libraryColumns]
  );

  const profileUsername = profile?.username ?? null;

  const handleCopyInvite = useCallback(async () => {
    if (!profileUsername) return;
    setFeedbackError(null);
    const res = await copyOrShareInviteLink(profileUsername);
    if (!res.ok) {
      setFeedbackError(
        res.error ?? 'Não foi possível compartilhar seu link de convite.'
      );
      return;
    }
    showAppToast(
      res.mode === 'copied'
        ? 'Link de convite copiado para a área de transferência.'
        : 'Link de convite pronto para compartilhar.'
    );
  }, [profileUsername]);

  const handleRefresh = useCallback(() => {
    setSocialNonce((prev) => prev + 1);
    setLibraryNonce((prev) => prev + 1);
  }, []);

  const handleSaveGoal = useCallback(
    async (target: number) => {
      if (!userId) return;
      await saveAnnualGoal(userId, currentYear, target);
      setGoalState({ ownerId: userId, target });
      showAppToast(`Meta de ${currentYear} atualizada para ${target} obras.`);
    },
    [userId, currentYear]
  );

  const handleClearGoal = useCallback(async () => {
    if (!userId) return;
    await clearAnnualGoal(userId, currentYear);
    setGoalState({ ownerId: userId, target: null });
    showAppToast('Meta anual removida.');
  }, [userId, currentYear]);

  const handleDismissOnboarding = useCallback(() => {
    if (!userId) return;
    setOnboardingState({ ownerId: userId, dismissed: true });
    void dismissOnboarding(userId);
  }, [userId]);

  const handleProfileSaved = useCallback(() => {
    setEditModalOpen(false);
    setFeedbackError(null);
    showAppToast('Perfil atualizado com sucesso.');
    notifySocialChanged();
    void auth?.refreshProfile?.();
  }, [auth]);

  return (
    <ScreenShell
      title="Perfil"
      subtitle="Sua identidade, estante e conexões no Trilou."
      showThemeToggle={false}
      refreshControl={
        <RefreshControl
          refreshing={isLibraryLoading || isRefreshing}
          onRefresh={handleRefresh}
          tintColor={colors.tabActive}
        />
      }
      maxWidthClass={
        isDesktop
          ? DESKTOP_MAX_WIDTH_CLASS.grid
          : DESKTOP_MAX_WIDTH_CLASS.reading
      }
      headerRight={
        <Pressable
          onPress={() => router.push('/configuracoes')}
          accessibilityRole="button"
          accessibilityLabel="Abrir configurações"
          testID="perfil-open-settings-button"
          className="h-11 w-11 items-center justify-center rounded-pill border border-border bg-surface hover:border-tab-active/50 active:bg-surface-elevated"
        >
          <Settings size={20} color={colors.textPrimary} strokeWidth={2} />
        </Pressable>
      }
    >
      {feedbackError ? (
        <View
          accessibilityRole="alert"
          testID="perfil-error-banner"
          className="flex-row items-start gap-3 rounded-card border border-error bg-error/10 px-4 py-3"
        >
          <AlertCircle size={18} color={colors.error} strokeWidth={2} />
          <Text className="flex-1 font-body-medium text-body-sm text-error">
            {feedbackError}
          </Text>
        </View>
      ) : null}

      {/* Cabeçalho estilo Instagram */}
      {profile ? (
        <View
          testID="perfil-account-card"
          className="gap-4 rounded-card border border-border bg-surface p-4"
        >
          {isCompactMobile ? (
            <>
              {/* Mobile: Avatar + Identidade no topo e KPIs em grade 2x2 respirada */}
              <View className="flex-row items-center gap-4">
                <Pressable
                  onPress={() => setEditModalOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Alterar foto e editar perfil"
                  testID="perfil-avatar-button"
                  className="rounded-pill active:opacity-85"
                >
                  <ProfileAvatar
                    nome={profile.nome}
                    avatarUrl={activeSignedAvatarUrl}
                    avatarPreset={profile.avatar_preset}
                    size="xl"
                    testID="perfil-avatar"
                  />
                </Pressable>

                <View className="min-w-0 flex-1 gap-0.5">
                  <Text
                    testID="perfil-user-name"
                    numberOfLines={1}
                    className="font-headline-semibold text-title-md text-text-primary"
                  >
                    {profile.nome}
                  </Text>
                  <Text
                    testID="perfil-user-username"
                    numberOfLines={1}
                    className="font-body text-body-sm text-text-secondary"
                  >
                    @{profile.username}
                  </Text>
                  {userEmail ? (
                    <Text
                      testID="perfil-user-email"
                      numberOfLines={1}
                      className="font-body text-label-sm text-text-secondary"
                    >
                      {userEmail}
                    </Text>
                  ) : null}
                </View>
              </View>

              <View testID="perfil-stats-grid" className="gap-2">
                <View className="flex-row gap-2">
                  <View
                    testID="perfil-stat-works"
                    className="min-w-0 flex-1 items-center justify-center gap-0.5 rounded-card border border-border/70 bg-surface-elevated/60 px-3 py-2.5"
                  >
                    <Text className="font-headline text-headline-md text-text-primary">
                      {activeEntries.length}
                    </Text>
                    <Text
                      numberOfLines={1}
                      className="font-body text-label-sm text-text-secondary"
                    >
                      Obras
                    </Text>
                  </View>

                  <View
                    testID="perfil-stat-completed"
                    className="min-w-0 flex-1 items-center justify-center gap-0.5 rounded-card border border-border/70 bg-surface-elevated/60 px-3 py-2.5"
                  >
                    <Text className="font-headline text-headline-md text-text-primary">
                      {completedCount}
                    </Text>
                    <Text
                      numberOfLines={1}
                      className="font-body text-label-sm text-text-secondary"
                    >
                      Concluídos
                    </Text>
                  </View>
                </View>

                <View className="flex-row gap-2">
                  <Pressable
                    onPress={() => router.push('/social')}
                    accessibilityRole="button"
                    accessibilityLabel="Ver seguidores"
                    testID="perfil-stat-followers"
                    className="min-h-[44px] min-w-0 flex-1 items-center justify-center gap-0.5 rounded-card border border-border/70 bg-surface-elevated/60 px-3 py-2.5 hover:border-tab-active/50 active:bg-surface-elevated"
                  >
                    <Text className="font-headline text-headline-md text-text-primary">
                      {activeSocialCounts ? activeSocialCounts.followers : '—'}
                    </Text>
                    <Text
                      numberOfLines={1}
                      className="font-body text-label-sm text-text-secondary"
                    >
                      Seguidores
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => router.push('/social')}
                    accessibilityRole="button"
                    accessibilityLabel="Ver quem você segue"
                    testID="perfil-stat-following"
                    className="min-h-[44px] min-w-0 flex-1 items-center justify-center gap-0.5 rounded-card border border-border/70 bg-surface-elevated/60 px-3 py-2.5 hover:border-tab-active/50 active:bg-surface-elevated"
                  >
                    <Text className="font-headline text-headline-md text-text-primary">
                      {activeSocialCounts ? activeSocialCounts.following : '—'}
                    </Text>
                    <Text
                      numberOfLines={1}
                      className="font-body text-label-sm text-text-secondary"
                    >
                      Seguindo
                    </Text>
                  </Pressable>
                </View>
              </View>
            </>
          ) : (
            <>
              <View className="flex-row items-center gap-6">
                <Pressable
                  onPress={() => setEditModalOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Alterar foto e editar perfil"
                  testID="perfil-avatar-button"
                  className="rounded-pill active:opacity-85"
                >
                  <ProfileAvatar
                    nome={profile.nome}
                    avatarUrl={activeSignedAvatarUrl}
                    avatarPreset={profile.avatar_preset}
                    size="xl"
                    testID="perfil-avatar"
                  />
                </Pressable>

                {/* Contadores estilo Instagram Web */}
                <View
                  testID="perfil-stats-grid"
                  className="min-w-0 flex-1 flex-row items-center justify-between gap-3"
                >
                  <View
                    testID="perfil-stat-works"
                    className="min-w-[68px] flex-1 items-center gap-0.5 px-2 py-1"
                  >
                    <Text className="font-headline text-headline-md text-text-primary">
                      {activeEntries.length}
                    </Text>
                    <Text
                      numberOfLines={1}
                      className="font-body text-label-sm text-text-secondary"
                    >
                      Obras
                    </Text>
                  </View>

                  <View
                    testID="perfil-stat-completed"
                    className="min-w-[68px] flex-1 items-center gap-0.5 px-2 py-1"
                  >
                    <Text className="font-headline text-headline-md text-text-primary">
                      {completedCount}
                    </Text>
                    <Text
                      numberOfLines={1}
                      className="font-body text-label-sm text-text-secondary"
                    >
                      Concluídos
                    </Text>
                  </View>

                  <Pressable
                    onPress={() => router.push('/social')}
                    accessibilityRole="button"
                    accessibilityLabel="Ver seguidores"
                    testID="perfil-stat-followers"
                    className="min-h-[44px] min-w-[68px] flex-1 items-center justify-center gap-0.5 rounded-card px-2 py-1 hover:bg-surface-elevated"
                  >
                    <Text className="font-headline text-headline-md text-text-primary">
                      {activeSocialCounts ? activeSocialCounts.followers : '—'}
                    </Text>
                    <Text
                      numberOfLines={1}
                      className="font-body text-label-sm text-text-secondary"
                    >
                      Seguidores
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => router.push('/social')}
                    accessibilityRole="button"
                    accessibilityLabel="Ver quem você segue"
                    testID="perfil-stat-following"
                    className="min-h-[44px] min-w-[68px] flex-1 items-center justify-center gap-0.5 rounded-card px-2 py-1 hover:bg-surface-elevated"
                  >
                    <Text className="font-headline text-headline-md text-text-primary">
                      {activeSocialCounts ? activeSocialCounts.following : '—'}
                    </Text>
                    <Text
                      numberOfLines={1}
                      className="font-body text-label-sm text-text-secondary"
                    >
                      Seguindo
                    </Text>
                  </Pressable>
                </View>
              </View>

              {/* Identidade no tablet/desktop */}
              <View className="gap-1">
                <Text
                  testID="perfil-user-name"
                  numberOfLines={1}
                  className="font-headline-semibold text-title-md text-text-primary"
                >
                  {profile.nome}
                </Text>
                <Text
                  testID="perfil-user-username"
                  numberOfLines={1}
                  className="font-body text-body-sm text-text-secondary"
                >
                  @{profile.username}
                </Text>
                {userEmail ? (
                  <Text
                    testID="perfil-user-email"
                    numberOfLines={1}
                    className="font-body text-label-sm text-text-secondary"
                  >
                    {userEmail}
                  </Text>
                ) : null}
              </View>
            </>
          )}

          {/* Bio */}
          <View className="gap-1">

            {profile.bio ? (
              <Text
                testID="perfil-user-bio"
                className="pt-1 font-body text-body-sm text-text-primary"
              >
                {profile.bio}
              </Text>
            ) : (
              <Pressable
                onPress={() => setEditModalOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Adicionar bio ao perfil"
                className="min-h-[44px] justify-center self-start pt-1"
              >
                <Text className="font-body text-body-sm text-text-secondary underline">
                  Adicione uma bio sobre o que você gosta de consumir...
                </Text>
              </Pressable>
            )}

            <View className="self-start pt-2">
              <View
                testID="perfil-privacy-badge"
                className="flex-row items-center gap-1 rounded-pill border border-border bg-surface-elevated px-3 py-1"
              >
                {isPublic ? (
                  <Globe size={14} color={colors.tabActive} strokeWidth={2} />
                ) : (
                  <Lock size={14} color={colors.tabActive} strokeWidth={2} />
                )}
                <Text className="font-body-medium text-label-sm text-text-primary">
                  {isPublic ? 'Perfil público' : 'Perfil privado'}
                </Text>
              </View>
            </View>
          </View>

          {/* Ações rápidas */}
          <View className="flex-row flex-wrap gap-2 pt-1">
            <Pressable
              onPress={() => setEditModalOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Editar perfil e foto"
              testID="perfil-edit-profile-button"
              className={`min-h-[44px] flex-1 flex-row items-center justify-center gap-2 rounded-pill px-4 py-2 ${
                isDark ? 'bg-brand-amber' : 'bg-brand-navy'
              } hover:opacity-90`}
            >
              <Pencil
                size={15}
                color={isDark ? brand.navy : colors.surface}
                strokeWidth={2}
              />
              <Text
                className={`font-body-medium text-label-sm ${
                  isDark ? 'text-brand-navy' : 'text-status-on-dark'
                }`}
              >
                Editar perfil
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/social')}
              accessibilityRole="button"
              accessibilityLabel="Abrir Conexões, seguidores e solicitações"
              testID="perfil-open-social-button"
              className="min-h-[44px] flex-1 flex-row items-center justify-center gap-2 rounded-pill border border-border bg-surface-elevated px-4 py-2 hover:border-tab-active/50"
            >
              <Users size={15} color={colors.textPrimary} strokeWidth={2} />
              <Text className="font-body-medium text-label-sm text-text-primary">
                Conexões
              </Text>
              {activeSocialCounts && activeSocialCounts.requests > 0 ? (
                <View
                  testID="perfil-pending-requests-badge"
                  className="rounded-pill bg-brand-wine px-1.5 py-0.5"
                >
                  <Text className="font-body-medium text-label-sm text-status-on-dark">
                    {activeSocialCounts.requests}
                  </Text>
                </View>
              ) : null}
            </Pressable>

            <Pressable
              onPress={() => void handleCopyInvite()}
              accessibilityRole="button"
              accessibilityLabel="Copiar link de convite do meu perfil"
              testID="perfil-invite-link-button"
              className="min-h-[44px] min-w-[44px] flex-row items-center justify-center gap-1.5 rounded-pill border border-border bg-surface-elevated px-3 py-2 hover:border-tab-active/50"
            >
              <Link2 size={15} color={colors.textPrimary} strokeWidth={2} />
              <Text className="font-body-medium text-label-sm text-text-primary">
                Convite
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Onboarding curto opcional quando o acervo está vazio */}
      {profile &&
      !isLibraryLoading &&
      !libraryError &&
      activeEntries.length === 0 &&
      !isOnboardingDismissed ? (
        <QuickOnboardingCard
          hasCustomizedProfile={Boolean(
            profile.bio || profile.avatar_url || profile.avatar_preset
          )}
          hasAnnualGoal={Boolean(activeGoalTarget)}
          onEditProfile={() => setEditModalOpen(true)}
          onAddFirstWork={() => router.navigate('/(tabs)/adicionar')}
          onDismiss={handleDismissOnboarding}
        />
      ) : null}

      {/* Meta anual opcional */}
      {profile ? (
        <AnnualGoalCard
          year={currentYear}
          completedCount={annualCompletedCount}
          goalTarget={activeGoalTarget}
          onSaveGoal={handleSaveGoal}
          onClearGoal={handleClearGoal}
        />
      ) : null}

      {/* Vitrine de conquistas evolutivas estilo GitHub */}
      {profile ? (
        <BadgeShowcase
          summary={badgesSummary}
          loading={isLibraryLoading}
          error={libraryError}
          testIDPrefix="perfil-badges"
        />
      ) : null}

      {/* Grade de capas 2:3 limpa (estilo Instagram) */}
      {profile ? (
        <View testID="perfil-grid-section" className="gap-3">
          <View className="flex-row items-center justify-between">
            <Text className="font-headline-semibold text-title-md text-text-primary">
              Minha estante
            </Text>
            {activeEntries.length > 0 ? (
              <Text className="font-body text-label-sm text-text-secondary">
                {activeEntries.length}{' '}
                {activeEntries.length === 1 ? 'obra' : 'obras'}
              </Text>
            ) : null}
          </View>

          {isLibraryLoading ? (
            <View
              testID="perfil-grid-loading"
              aria-busy
              accessibilityLabel="Carregando estante de obras"
              className="flex-row gap-3"
            >
              {Array.from({ length: libraryColumns }, (_, idx) => (
                <View
                  key={idx}
                  className="aspect-[2/3] flex-1 overflow-hidden rounded-cover bg-surface-elevated"
                >
                  <SkeletonShimmer
                    style={{ width: '100%', height: '100%' }}
                    className="h-full w-full bg-border/60"
                  />
                </View>
              ))}
            </View>
          ) : libraryError ? (
            <View
              testID="perfil-grid-error"
              className="gap-2 rounded-card border border-error bg-error/10 p-4"
            >
              <Text className="font-body-medium text-body-sm text-error">
                {libraryError}
              </Text>
            </View>
          ) : activeEntries.length === 0 ? (
            <View
              testID="perfil-grid-empty"
              className="items-center gap-3 rounded-card border border-dashed border-border bg-surface px-4 py-8"
            >
              <BookOpen
                size={28}
                color={colors.textSecondary}
                strokeWidth={1.75}
              />
              <Text className="text-center font-body text-body-sm text-text-secondary">
                Sua estante ainda está vazia. Adicione seu primeiro livro,
                filme, série, jogo ou curso.
              </Text>
              <Pressable
                onPress={() => router.navigate('/(tabs)/adicionar')}
                accessibilityRole="button"
                accessibilityLabel="Adicionar primeiro item"
                className="min-h-[44px] flex-row items-center gap-2 rounded-pill bg-brand-amber px-5 py-2.5 hover:opacity-90"
              >
                <Plus size={16} color={brand.navy} strokeWidth={2.2} />
                <Text className="font-body-medium text-label-md text-brand-navy">
                  Adicionar item
                </Text>
              </Pressable>
            </View>
          ) : (
            <View testID="perfil-grid" className="gap-3">
              {gridRows.map((row, rowIdx) => (
                <View key={rowIdx} className="flex-row gap-3">
                  {row.map((entry, colIdx) =>
                    entry ? (
                      <Pressable
                        key={entry.jornadaId}
                        onPress={() =>
                          router.push({
                            pathname: '/jornada/[id]',
                            params: { id: entry.jornadaId },
                          })
                        }
                        accessibilityRole="button"
                        accessibilityLabel={`Abrir ${entry.titulo}`}
                        testID={`perfil-grid-item-${entry.jornadaId}`}
                        className="group relative min-w-0 flex-1 overflow-hidden rounded-cover hover:opacity-95 active:opacity-85"
                      >
                        <CoverImage
                          uri={entry.coverUrl}
                          tipo={entry.tipo}
                          titulo={entry.titulo}
                        />
                        {isDesktop ? (
                          <View
                            pointerEvents="none"
                            className="absolute inset-x-0 bottom-0 bg-brand-navy/85 px-2.5 py-2 opacity-0 transition-opacity group-hover:opacity-100"
                          >
                            <Text
                              numberOfLines={2}
                              className="font-body-medium text-label-sm text-status-on-dark"
                            >
                              {entry.titulo}
                            </Text>
                          </View>
                        ) : null}
                      </Pressable>
                    ) : (
                      <View
                        key={`spacer-${rowIdx}-${colIdx}`}
                        className="min-w-0 flex-1"
                      />
                    )
                  )}
                </View>
              ))}
            </View>
          )}
        </View>
      ) : null}

      {profile && userId ? (
        <EditProfileModal
          visible={editModalOpen}
          userId={userId}
          nome={profile.nome}
          initialBio={profile.bio}
          initialAvatarPreset={profile.avatar_preset}
          initialAvatarPath={profile.avatar_url}
          initialSignedAvatarUrl={activeSignedAvatarUrl}
          onClose={() => setEditModalOpen(false)}
          onSaved={handleProfileSaved}
        />
      ) : null}
    </ScreenShell>
  );
}
