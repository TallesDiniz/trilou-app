import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronRight,
  Download,
  FileText,
  Globe,
  Lock,
  LogOut,
  Moon,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  Sun,
  Trash2,
} from 'lucide-react-native';

import { DeleteAccountModal } from '@/components/DeleteAccountModal';
import { SkeletonShimmer } from '@/components/MotionPrimitives';
import { ProfileAvatar } from '@/components/ProfileAvatar';
import {
  deleteUserAccount,
  exportUserDataJson,
  updateProfilePrivacy,
  updateProfileTheme,
} from '@/lib/account';
import { useOptionalAuth } from '@/lib/auth';
import { fetchSocialOverview, subscribeSocialChanged } from '@/lib/social';
import { useTheme } from '@/lib/theme';
import type { ThemePreference } from '@/lib/theme-tokens';
import { useSignedAvatarUrl } from '@/lib/use-signed-avatar';

const SKELETON_SECTIONS = [0, 1, 2, 3] as const;

export default function ConfiguracoesScreen() {
  const insets = useSafeAreaInsets();
  const { theme, preference, isDark, colors, brand, setThemePreference } =
    useTheme();
  const auth = useOptionalAuth();

  const [signingOut, setSigningOut] = useState(false);
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [exportingData, setExportingData] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);

  const [blockedState, setBlockedState] = useState<{
    readonly ownerId: string | null;
    readonly count: number;
    readonly error: string | null;
    readonly hasLoaded: boolean;
  }>({
    ownerId: null,
    count: 0,
    error: null,
    hasLoaded: false,
  });
  const [blockedLoadedKey, setBlockedLoadedKey] = useState<string | null>(null);
  const [blockedReloadNonce, setBlockedReloadNonce] = useState(0);

  const themeRequestIdRef = useRef(0);
  const blockedReqIdRef = useRef(0);

  const userId = auth?.user?.id ?? null;
  const userEmail = auth?.user?.email ?? null;
  const profile = auth?.profile ?? null;
  const isPublic = profile?.publico ?? false;
  const isAuthLoading = auth?.status === 'loading';
  const signedAvatarUrl = useSignedAvatarUrl(profile?.avatar_url);

  const blockedLoadKey = userId ? `${userId}:${blockedReloadNonce}` : null;
  const isBlockedLoading = Boolean(
    blockedLoadKey && blockedLoadedKey !== blockedLoadKey
  );

  useEffect(() => {
    return subscribeSocialChanged(() => {
      setBlockedReloadNonce((prev) => prev + 1);
    });
  }, []);

  useEffect(() => {
    const reqId = ++blockedReqIdRef.current;

    if (!userId || !blockedLoadKey) {
      void Promise.resolve().then(() => {
        if (reqId !== blockedReqIdRef.current) return;
        setBlockedState({
          ownerId: null,
          count: 0,
          error: null,
          hasLoaded: false,
        });
        setBlockedLoadedKey(null);
      });
      return;
    }

    void fetchSocialOverview(userId)
      .then((res) => {
        if (reqId !== blockedReqIdRef.current) return;
        if (!res.ok || !res.data) {
          setBlockedState({
            ownerId: userId,
            count: 0,
            error:
              res.error ??
              'Não foi possível carregar o total de contas bloqueadas.',
            hasLoaded: false,
          });
          setBlockedLoadedKey(blockedLoadKey);
          return;
        }
        setBlockedState({
          ownerId: userId,
          count: res.data.blockedCount,
          error: null,
          hasLoaded: true,
        });
        setBlockedLoadedKey(blockedLoadKey);
      })
      .catch(() => {
        if (reqId !== blockedReqIdRef.current) return;
        setBlockedState({
          ownerId: userId,
          count: 0,
          error: 'Não foi possível carregar o total de contas bloqueadas.',
          hasLoaded: false,
        });
        setBlockedLoadedKey(blockedLoadKey);
      });
  }, [userId, blockedLoadKey]);

  const activeBlocked =
    userId && blockedState.ownerId === userId ? blockedState : null;

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/perfil');
    }
  };

  const handleReloadBlocked = useCallback(() => {
    setBlockedState({
      ownerId: null,
      count: 0,
      error: null,
      hasLoaded: false,
    });
    setBlockedLoadedKey(null);
    setBlockedReloadNonce((prev) => prev + 1);
  }, []);

  const handleSelectTheme = async (nextPreference: ThemePreference) => {
    setFeedbackError(null);
    setThemePreference(nextPreference);
    if (!userId) return;

    const requestId = ++themeRequestIdRef.current;
    const result = await updateProfileTheme(userId, nextPreference);
    if (requestId !== themeRequestIdRef.current) return;
    if (!result.ok) {
      setFeedbackError(
        result.error ?? 'Não foi possível salvar sua preferência de tema.'
      );
      return;
    }
    void auth?.refreshProfile();
  };

  const handleTogglePrivacy = async () => {
    if (!userId || !profile || savingPrivacy) return;
    setFeedbackError(null);
    setFeedbackSuccess(null);
    setSavingPrivacy(true);

    try {
      const nextPublico = !profile.publico;
      const result = await updateProfilePrivacy(userId, nextPublico);
      if (!result.ok) {
        setFeedbackError(
          result.error ?? 'Não foi possível atualizar a privacidade do perfil.'
        );
        return;
      }
      await auth?.refreshProfile();
      setFeedbackSuccess(
        nextPublico
          ? 'Seu perfil agora é público.'
          : 'Seu perfil agora é privado.'
      );
    } finally {
      setSavingPrivacy(false);
    }
  };

  const handleExportData = async () => {
    if (!userId || exportingData) return;
    setFeedbackError(null);
    setFeedbackSuccess(null);
    setExportError(null);
    setExportingData(true);

    try {
      const result = await exportUserDataJson(userId, userEmail);
      if (!result.ok) {
        setExportError(
          result.error ?? 'Não foi possível exportar seus dados agora.'
        );
        return;
      }
      setFeedbackSuccess(
        result.fileName
          ? `Dados exportados em ${result.fileName}.`
          : 'Seus dados foram exportados em JSON.'
      );
    } finally {
      setExportingData(false);
    }
  };

  const handleConfirmDeleteAccount = async () => {
    if (!userId || deletingAccount) return;
    setDeleteError(null);
    setDeletingAccount(true);

    try {
      const result = await deleteUserAccount();
      if (!result.ok) {
        setDeleteError(
          result.error ?? 'Não foi possível excluir sua conta. Tente novamente.'
        );
        return;
      }
      setDeleteModalOpen(false);
      await auth?.signOut({ localOnly: true });
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleSignOut = async () => {
    if (!auth || signingOut) return;
    setFeedbackError(null);
    setSigningOut(true);
    try {
      await auth.signOut();
    } catch {
      setFeedbackError('Não foi possível sair da conta agora. Tente novamente.');
    } finally {
      setSigningOut(false);
    }
  };

  const isLightSelected = preference === 'light';
  const isDarkSelected = preference === 'dark';
  const isSystemSelected = preference === 'system';

  return (
    <View className="flex-1 bg-background">
      {/* Cabeçalho dedicado fora da navbar */}
      <View
        className="border-b border-border bg-surface"
        style={{ paddingTop: insets.top }}
      >
        <View className="mx-auto w-full max-w-2xl flex-row items-center gap-3 px-4 py-3">
          <Pressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            testID="configuracoes-back-button"
            className="h-11 w-11 items-center justify-center rounded-pill border border-border bg-surface active:bg-surface-elevated"
          >
            <ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2} />
          </Pressable>
          <View className="flex-1">
            <Text
              accessibilityRole="header"
              className="font-headline text-headline-lg text-text-primary"
            >
              Configurações
            </Text>
          </View>
        </View>
      </View>

      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName="mx-auto w-full max-w-2xl gap-4 px-4 py-4 pb-10"
      >
        {isAuthLoading ? (
          <View
            accessibilityLabel="Carregando configurações"
            testID="configuracoes-loading-state"
            className="gap-4"
          >
            <View className="flex-row items-center gap-3 rounded-card border border-border bg-surface px-4 py-3">
              <ActivityIndicator size="small" color={colors.tabActive} />
              <Text className="font-body-medium text-body-sm text-text-secondary">
                Carregando suas configurações...
              </Text>
            </View>
            {SKELETON_SECTIONS.map((index) => (
              <View
                key={index}
                className="gap-3 rounded-card border border-border bg-surface p-4"
              >
                <SkeletonShimmer className="h-5 w-32 rounded-pill bg-surface-elevated" />
                <SkeletonShimmer className="h-11 w-full rounded-card bg-surface-elevated" />
                <SkeletonShimmer className="h-4 w-3/4 rounded-pill bg-surface-elevated" />
              </View>
            ))}
          </View>
        ) : (
          <>
            {feedbackError ? (
              <View
                accessibilityRole="alert"
                testID="configuracoes-error-banner"
                className="flex-row items-start gap-3 rounded-card border border-error bg-error/10 px-4 py-3"
              >
                <AlertCircle size={18} color={colors.error} strokeWidth={2} />
                <Text className="flex-1 font-body-medium text-body-sm text-error">
                  {feedbackError}
                </Text>
              </View>
            ) : null}

            {feedbackSuccess ? (
              <View
                accessibilityRole="alert"
                testID="configuracoes-success-banner"
                className="flex-row items-center gap-3 rounded-card border border-status-done bg-surface px-4 py-3"
              >
                <Check size={18} color={colors.tabActive} strokeWidth={2.2} />
                <Text className="flex-1 font-body-medium text-body-sm text-text-primary">
                  {feedbackSuccess}
                </Text>
              </View>
            ) : null}

            {/* Seção 1: Conta */}
            {profile ? (
              <View
                testID="configuracoes-section-conta"
                className="gap-3 rounded-card border border-border bg-surface p-4"
              >
                <Text className="font-headline-semibold text-title-md text-text-primary">
                  Conta
                </Text>

                <View className="flex-row items-center gap-3 rounded-card border border-border bg-background p-3">
                  <ProfileAvatar
                    nome={profile.nome}
                    avatarUrl={signedAvatarUrl}
                    avatarPreset={profile.avatar_preset}
                    size="md"
                    testID="configuracoes-profile-avatar"
                  />
                  <View className="min-w-0 flex-1 gap-0.5">
                    <Text
                      numberOfLines={1}
                      className="font-body-medium text-label-md text-text-primary"
                    >
                      {profile.nome}
                    </Text>
                    <Text
                      numberOfLines={1}
                      className="font-body text-label-sm text-text-secondary"
                    >
                      @{profile.username}
                      {userEmail ? ` · ${userEmail}` : ''}
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => void handleSignOut()}
                  disabled={signingOut}
                  accessibilityRole="button"
                  accessibilityLabel="Sair da conta"
                  accessibilityState={{ disabled: signingOut, busy: signingOut }}
                  aria-busy={signingOut}
                  testID="sign-out-button"
                  className="min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill border border-border bg-background px-4 py-3 active:bg-surface-elevated"
                >
                  {signingOut ? (
                    <ActivityIndicator
                      size="small"
                      color={colors.textPrimary}
                    />
                  ) : (
                    <LogOut
                      size={16}
                      color={colors.textPrimary}
                      strokeWidth={2}
                    />
                  )}
                  <Text className="font-body-medium text-label-md text-text-primary">
                    {signingOut ? 'Saindo...' : 'Sair da conta'}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {/* Seção 2: Aparência */}
            <View
              testID="configuracoes-section-aparencia"
              className="gap-3 rounded-card border border-border bg-surface p-4"
            >
              <Text className="font-headline-semibold text-title-md text-text-primary">
                Aparência
              </Text>

              <View
                accessibilityRole="radiogroup"
                accessibilityLabel="Tema do aplicativo"
                className="flex-row gap-2 rounded-pill border border-border bg-surface-elevated p-1"
              >
                <Pressable
                  onPress={() => void handleSelectTheme('light')}
                  accessibilityRole="radio"
                  accessibilityState={{
                    checked: isLightSelected,
                    selected: isLightSelected,
                  }}
                  aria-checked={isLightSelected}
                  accessibilityLabel="Ativar tema claro"
                  testID="theme-option-light"
                  className={`min-h-[44px] flex-1 flex-row items-center justify-center gap-1.5 rounded-pill px-2 py-2 ${
                    isLightSelected ? 'bg-brand-navy' : ''
                  }`}
                >
                  <Sun
                    size={16}
                    color={
                      isLightSelected ? brand.amber : colors.textSecondary
                    }
                    strokeWidth={2}
                  />
                  <Text
                    className={`font-body-medium text-label-sm ${
                      isLightSelected
                        ? 'text-status-on-dark'
                        : 'text-text-secondary'
                    }`}
                  >
                    Claro
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => void handleSelectTheme('dark')}
                  accessibilityRole="radio"
                  accessibilityState={{
                    checked: isDarkSelected,
                    selected: isDarkSelected,
                  }}
                  aria-checked={isDarkSelected}
                  accessibilityLabel="Ativar tema escuro"
                  testID="theme-option-dark"
                  className={`min-h-[44px] flex-1 flex-row items-center justify-center gap-1.5 rounded-pill px-2 py-2 ${
                    isDarkSelected ? 'bg-brand-amber' : ''
                  }`}
                >
                  <Moon
                    size={16}
                    color={isDarkSelected ? brand.navy : colors.textSecondary}
                    strokeWidth={2}
                  />
                  <Text
                    className={`font-body-medium text-label-sm ${
                      isDarkSelected
                        ? 'text-brand-navy'
                        : 'text-text-secondary'
                    }`}
                  >
                    Escuro
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => void handleSelectTheme('system')}
                  accessibilityRole="radio"
                  accessibilityState={{
                    checked: isSystemSelected,
                    selected: isSystemSelected,
                  }}
                  aria-checked={isSystemSelected}
                  accessibilityLabel="Usar tema do sistema"
                  testID="theme-option-system"
                  className={`min-h-[44px] flex-1 flex-row items-center justify-center gap-1.5 rounded-pill px-2 py-2 ${
                    isSystemSelected
                      ? isDark
                        ? 'bg-brand-amber'
                        : 'bg-brand-navy'
                      : ''
                  }`}
                >
                  <Smartphone
                    size={16}
                    color={
                      isSystemSelected
                        ? isDark
                          ? brand.navy
                          : brand.amber
                        : colors.textSecondary
                    }
                    strokeWidth={2}
                  />
                  <Text
                    className={`font-body-medium text-label-sm ${
                      isSystemSelected
                        ? isDark
                          ? 'text-brand-navy'
                          : 'text-status-on-dark'
                        : 'text-text-secondary'
                    }`}
                  >
                    Sistema
                  </Text>
                </Pressable>
              </View>

              <View className="rounded-card border border-border bg-surface-elevated p-3">
                <Text
                  testID="configuracoes-active-theme"
                  className="font-body-medium text-label-sm text-text-secondary"
                >
                  Tema ativo: {theme === 'dark' ? 'Escuro' : 'Claro'}
                </Text>
              </View>
            </View>

            {/* Seção 3: Privacidade e segurança */}
            {profile ? (
              <View
                testID="configuracoes-section-privacidade"
                className="gap-3 rounded-card border border-border bg-surface p-4"
              >
                <Text className="font-headline-semibold text-title-md text-text-primary">
                  Privacidade e segurança
                </Text>

                <View className="min-h-[44px] flex-row items-center justify-between gap-3">
                  <View className="flex-1 flex-row items-center gap-3">
                    {isPublic ? (
                      <Globe
                        size={20}
                        color={colors.tabActive}
                        strokeWidth={2}
                      />
                    ) : (
                      <Lock
                        size={20}
                        color={colors.tabActive}
                        strokeWidth={2}
                      />
                    )}
                    <Text className="font-body-medium text-label-md text-text-primary">
                      Perfil público
                    </Text>
                  </View>

                  <Pressable
                    onPress={() => void handleTogglePrivacy()}
                    disabled={savingPrivacy}
                    accessibilityRole="switch"
                    accessibilityLabel="Perfil público"
                    accessibilityState={{
                      checked: isPublic,
                      disabled: savingPrivacy,
                      busy: savingPrivacy,
                    }}
                    aria-checked={isPublic}
                    aria-busy={savingPrivacy}
                    testID="configuracoes-privacy-switch"
                    className="min-h-[44px] min-w-[48px] items-end justify-center"
                  >
                    {savingPrivacy ? (
                      <ActivityIndicator
                        size="small"
                        color={colors.tabActive}
                      />
                    ) : (
                      <View
                        className={`h-7 w-12 flex-row items-center rounded-pill border p-1 ${
                          isPublic
                            ? isDark
                              ? 'justify-end border-brand-amber bg-brand-amber'
                              : 'justify-end border-brand-navy bg-brand-navy'
                            : 'justify-start border-border bg-surface-elevated'
                        }`}
                      >
                        <View
                          className={`h-5 w-5 rounded-pill ${
                            isPublic
                              ? isDark
                                ? 'bg-brand-navy'
                                : 'bg-brand-amber'
                              : 'bg-text-secondary'
                          }`}
                        />
                      </View>
                    )}
                  </Pressable>
                </View>

                <Text className="font-body text-body-sm text-text-secondary">
                  {isPublic
                    ? 'Perfil público: qualquer pessoa autenticada no Trilou pode ver suas jornadas não privadas. Ao voltar para privado, seguidores atuais continuam e novos precisam de aprovação.'
                    : 'Perfil privado: só seguidores aprovados veem suas jornadas. Ao mudar de público para privado, seguidores atuais continuam e novos precisam de aprovação.'}
                </Text>

                <View className="h-px bg-border" />

                <Pressable
                  onPress={() => router.push('/bloqueados')}
                  accessibilityRole="button"
                  accessibilityLabel="Gerenciar contas bloqueadas"
                  testID="configuracoes-blocked-button"
                  className="min-h-[44px] flex-row items-center justify-between gap-3 rounded-card border border-border bg-background px-4 py-3 active:bg-surface-elevated"
                >
                  <View className="min-w-0 flex-1 flex-row items-center gap-3">
                    <ShieldOff
                      size={20}
                      color={colors.textSecondary}
                      strokeWidth={2}
                    />
                    <View className="min-w-0 flex-1 gap-0.5">
                      <Text className="font-body-medium text-label-md text-text-primary">
                        Contas bloqueadas
                      </Text>
                      <Text
                        testID="configuracoes-blocked-subtitle"
                        className="font-body text-label-sm text-text-secondary"
                      >
                        {isBlockedLoading
                          ? 'Verificando contas bloqueadas...'
                          : activeBlocked?.hasLoaded
                            ? activeBlocked.count === 0
                              ? 'Nenhuma conta bloqueada'
                              : `${activeBlocked.count} ${
                                  activeBlocked.count === 1
                                    ? 'conta bloqueada'
                                    : 'contas bloqueadas'
                                }`
                            : 'Gerencie quem está bloqueado'}
                      </Text>
                    </View>
                  </View>

                  <View className="shrink-0 flex-row items-center gap-2">
                    {activeBlocked?.hasLoaded && activeBlocked.count > 0 ? (
                      <View
                        testID="configuracoes-blocked-count"
                        className="rounded-pill border border-border bg-surface-elevated px-2.5 py-0.5"
                      >
                        <Text className="font-body-medium text-label-sm text-text-primary">
                          {activeBlocked.count}
                        </Text>
                      </View>
                    ) : null}
                    <ChevronRight
                      size={18}
                      color={colors.textSecondary}
                      strokeWidth={2}
                    />
                  </View>
                </Pressable>

                {activeBlocked?.error ? (
                  <View
                    accessibilityRole="alert"
                    testID="configuracoes-blocked-error"
                    className="gap-2 rounded-card border border-error bg-error/10 px-4 py-3"
                  >
                    <View className="flex-row items-start gap-2">
                      <AlertCircle
                        size={16}
                        color={colors.error}
                        strokeWidth={2}
                      />
                      <Text className="flex-1 font-body text-body-sm text-error">
                        {activeBlocked.error}
                      </Text>
                    </View>
                    <Pressable
                      onPress={handleReloadBlocked}
                      accessibilityRole="button"
                      accessibilityLabel="Recarregar contas bloqueadas"
                      testID="configuracoes-blocked-retry-button"
                      className="min-h-[44px] self-start flex-row items-center gap-2 rounded-pill border border-border bg-surface px-4 py-2 active:bg-surface-elevated"
                    >
                      <RefreshCw
                        size={15}
                        color={colors.textPrimary}
                        strokeWidth={2}
                      />
                      <Text className="font-body-medium text-label-sm text-text-primary">
                        Recarregar bloqueios
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Seção 4: Dados e LGPD */}
            {profile ? (
              <View
                testID="configuracoes-section-lgpd"
                className="gap-3 rounded-card border border-border bg-surface p-4"
              >
                <Text className="font-headline-semibold text-title-md text-text-primary">
                  Dados e LGPD
                </Text>

                <Pressable
                  onPress={() => void handleExportData()}
                  disabled={exportingData}
                  accessibilityRole="button"
                  accessibilityLabel="Exportar meus dados em JSON"
                  accessibilityState={{
                    disabled: exportingData,
                    busy: exportingData,
                  }}
                  aria-busy={exportingData}
                  testID="configuracoes-export-button"
                  className="min-h-[44px] flex-row items-start gap-3 rounded-card border border-border bg-background px-4 py-3 active:bg-surface-elevated"
                >
                  {exportingData ? (
                    <ActivityIndicator size="small" color={colors.tabActive} />
                  ) : (
                    <Download
                      size={20}
                      color={colors.tabActive}
                      strokeWidth={2}
                    />
                  )}
                  <View className="flex-1 gap-1">
                    <Text className="font-body-medium text-label-md text-text-primary">
                      {exportingData
                        ? 'Preparando exportação...'
                        : 'Exportar meus dados (JSON)'}
                    </Text>
                    <Text className="font-body text-body-sm text-text-secondary">
                      Baixe um arquivo JSON com seu perfil, itens, jornadas,
                      registros e comentários.
                    </Text>
                  </View>
                </Pressable>

                {exportError ? (
                  <View
                    accessibilityRole="alert"
                    testID="configuracoes-export-error"
                    className="gap-3 rounded-card border border-error bg-error/10 px-4 py-3"
                  >
                    <View className="flex-row items-start gap-2">
                      <AlertCircle
                        size={16}
                        color={colors.error}
                        strokeWidth={2}
                      />
                      <Text className="flex-1 font-body text-body-sm text-error">
                        {exportError} Nenhum dado foi perdido.
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => void handleExportData()}
                      disabled={exportingData}
                      accessibilityRole="button"
                      accessibilityLabel="Tentar exportar dados novamente"
                      accessibilityState={{
                        disabled: exportingData,
                        busy: exportingData,
                      }}
                      aria-busy={exportingData}
                      testID="configuracoes-export-retry-button"
                      className="min-h-[44px] self-start flex-row items-center justify-center gap-2 rounded-pill bg-brand-amber px-4 py-2"
                    >
                      <Text className="font-body-medium text-label-sm text-brand-navy">
                        Tentar novamente
                      </Text>
                    </Pressable>
                  </View>
                ) : null}

                <View className="flex-row flex-wrap gap-2">
                  <Pressable
                    onPress={() => router.push('/termos')}
                    accessibilityRole="link"
                    accessibilityLabel="Ler Termos de Uso"
                    testID="configuracoes-termos-button"
                    className="min-h-[44px] flex-1 flex-row items-center justify-between gap-2 rounded-card border border-border bg-background px-3 py-2 hover:border-tab-active/50 active:bg-surface-elevated"
                  >
                    <View className="flex-row items-center gap-2">
                      <FileText
                        size={16}
                        color={colors.textSecondary}
                        strokeWidth={2}
                      />
                      <Text className="font-body-medium text-label-sm text-text-primary">
                        Termos de Uso
                      </Text>
                    </View>
                    <ChevronRight
                      size={16}
                      color={colors.textSecondary}
                      strokeWidth={2}
                    />
                  </Pressable>

                  <Pressable
                    onPress={() => router.push('/privacidade')}
                    accessibilityRole="link"
                    accessibilityLabel="Ler Política de Privacidade"
                    testID="configuracoes-privacidade-button"
                    className="min-h-[44px] flex-1 flex-row items-center justify-between gap-2 rounded-card border border-border bg-background px-3 py-2 hover:border-tab-active/50 active:bg-surface-elevated"
                  >
                    <View className="flex-row items-center gap-2">
                      <ShieldCheck
                        size={16}
                        color={colors.textSecondary}
                        strokeWidth={2}
                      />
                      <Text className="font-body-medium text-label-sm text-text-primary">
                        Privacidade
                      </Text>
                    </View>
                    <ChevronRight
                      size={16}
                      color={colors.textSecondary}
                      strokeWidth={2}
                    />
                  </Pressable>
                </View>

                <View className="gap-3 rounded-card border border-error bg-error/10 p-4">
                  <View className="flex-row items-start gap-3">
                    <Trash2 size={20} color={colors.error} strokeWidth={2} />
                    <View className="flex-1 gap-1">
                      <Text className="font-headline-semibold text-label-md text-error">
                        Excluir conta
                      </Text>
                      <Text className="font-body text-body-sm text-text-secondary">
                        Remove permanentemente sua conta, capas, avatar e todos
                        os seus registros (LGPD). Essa ação não pode ser
                        desfeita.
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => {
                      setDeleteError(null);
                      setDeleteModalOpen(true);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Excluir conta permanentemente"
                    testID="configuracoes-delete-button"
                    className="min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill border border-error bg-surface px-4 py-3 active:bg-surface-elevated"
                  >
                    <Trash2 size={16} color={colors.error} strokeWidth={2} />
                    <Text className="font-body-medium text-label-md text-error">
                      Excluir minha conta
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      <DeleteAccountModal
        visible={deleteModalOpen}
        deleting={deletingAccount}
        errorMessage={deleteError}
        onCancel={() => {
          setDeleteModalOpen(false);
          setDeleteError(null);
        }}
        onConfirm={() => void handleConfirmDeleteAccount()}
      />
    </View>
  );
}
