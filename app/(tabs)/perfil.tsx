import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  AlertCircle,
  Check,
  ChevronRight,
  Download,
  Globe,
  Link2,
  Lock,
  LogOut,
  Moon,
  ShieldOff,
  Smartphone,
  Sun,
  Trash2,
  Users,
} from 'lucide-react-native';

import { DeleteAccountModal } from '@/components/DeleteAccountModal';
import { ScreenShell } from '@/components/ScreenShell';
import {
  deleteUserAccount,
  exportUserDataJson,
  updateProfilePrivacy,
  updateProfileTheme,
} from '@/lib/account';
import { useOptionalAuth } from '@/lib/auth';
import { getUserInitials } from '@/lib/journey-schemas';
import {
  copyOrShareInviteLink,
  fetchSocialOverview,
  subscribeSocialChanged,
} from '@/lib/social';
import { useTheme } from '@/lib/theme';
import type { ThemePreference } from '@/lib/theme-tokens';

export default function PerfilScreen() {
  const { theme, preference, isDark, colors, brand, setThemePreference } =
    useTheme();
  const auth = useOptionalAuth();

  const [signingOut, setSigningOut] = useState(false);
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [exportingData, setExportingData] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);
  const [socialCounts, setSocialCounts] = useState<{
    readonly ownerId: string | null;
    readonly requests: number;
    readonly followers: number;
    readonly following: number;
    readonly blocked: number;
  }>({
    ownerId: null,
    requests: 0,
    followers: 0,
    following: 0,
    blocked: 0,
  });
  const [socialNonce, setSocialNonce] = useState(0);
  const themeRequestIdRef = useRef(0);
  const socialReqIdRef = useRef(0);

  const userId = auth?.user?.id ?? null;
  const userEmail = auth?.user?.email ?? null;
  const profile = auth?.profile ?? null;
  const isPublic = profile?.publico ?? false;

  useEffect(() => {
    return subscribeSocialChanged(() => {
      setSocialNonce((prev) => prev + 1);
    });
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
          blocked: 0,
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
          blocked: res.data.blockedCount,
        });
      })
      .catch(() => {
        // Falha silenciosa nos contadores do resumo social no Perfil
      });
  }, [userId, socialNonce]);

  const activeSocialCounts =
    userId && socialCounts.ownerId === userId ? socialCounts : null;

  const handleCopyInvite = async () => {
    if (!profile?.username) return;
    setFeedbackError(null);
    setFeedbackSuccess(null);
    const res = await copyOrShareInviteLink(profile.username);
    if (!res.ok) {
      setFeedbackError(
        res.error ?? 'Não foi possível compartilhar seu link de convite.'
      );
      return;
    }
    setFeedbackSuccess(
      res.mode === 'copied'
        ? 'Link de convite copiado para a área de transferência.'
        : 'Link de convite pronto para compartilhar.'
    );
  };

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
    setExportingData(true);

    try {
      const result = await exportUserDataJson(userId, userEmail);
      if (!result.ok) {
        setFeedbackError(
          result.error ?? 'Não foi possível exportar seus dados.'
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
    if (!auth) return;
    setSigningOut(true);
    try {
      await auth.signOut();
    } finally {
      setSigningOut(false);
    }
  };

  const isLightSelected = preference === 'light';
  const isDarkSelected = preference === 'dark';
  const isSystemSelected = preference === 'system';

  return (
    <ScreenShell
      title="Perfil"
      subtitle="Aparência, privacidade e controle dos seus dados (LGPD)."
      showThemeToggle={false}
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

      {feedbackSuccess ? (
        <View
          accessibilityRole="alert"
          testID="perfil-success-banner"
          className="flex-row items-center gap-3 rounded-card border border-status-done bg-surface px-4 py-3"
        >
          <Check size={18} color={colors.tabActive} strokeWidth={2.2} />
          <Text className="flex-1 font-body-medium text-body-sm text-text-primary">
            {feedbackSuccess}
          </Text>
        </View>
      ) : null}

      {/* Cartão da conta (Stitch PerfilClaro / PerfilEscuro) */}
      {profile ? (
        <View
          testID="perfil-account-card"
          className="flex-row items-center gap-4 rounded-card border border-border bg-surface p-4"
        >
          <View
            className={`h-14 w-14 items-center justify-center rounded-pill ${
              isDark ? 'bg-brand-amber' : 'bg-brand-navy'
            }`}
          >
            <Text
              className={`font-headline-semibold text-title-md ${
                isDark ? 'text-brand-navy' : 'text-dark-text-primary'
              }`}
            >
              {getUserInitials(profile.nome)}
            </Text>
          </View>

          <View className="flex-1 gap-1">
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
              {userEmail ? ` · ${userEmail}` : ''}
            </Text>
            <View className="self-start pt-1">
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
        </View>
      ) : null}

      {/* Cartão Conexões e Social (Entrega 3A) */}
      {profile ? (
        <View
          testID="perfil-social-card"
          className="gap-3 rounded-card border border-border bg-surface p-4"
        >
          <Text className="font-headline-semibold text-title-md text-text-primary">
            Conexões e convite
          </Text>

          <Pressable
            onPress={() => router.push('/social')}
            accessibilityRole="button"
            accessibilityLabel="Abrir Conexões, seguidores e solicitações"
            testID="perfil-open-social-button"
            className="min-h-[44px] flex-row items-center justify-between gap-3 rounded-card border border-border bg-background px-4 py-3 active:bg-surface-elevated"
          >
            <View className="min-w-0 flex-1 flex-row items-center gap-3">
              <Users
                size={20}
                color={isDark ? colors.tabActive : brand.wine}
                strokeWidth={2}
              />
              <View className="min-w-0 flex-1 gap-1">
                <Text className="font-body-medium text-label-md text-text-primary">
                  Conexões e busca
                </Text>
                <Text className="font-body text-label-sm text-text-secondary">
                  {activeSocialCounts
                    ? `${activeSocialCounts.followers} ${
                        activeSocialCounts.followers === 1
                          ? 'seguidor'
                          : 'seguidores'
                      } · ${activeSocialCounts.following} seguindo`
                    : 'Seguidores, solicitações e busca de amigos'}
                </Text>
              </View>
            </View>

            <View className="shrink-0 flex-row items-center gap-2">
              {activeSocialCounts && activeSocialCounts.requests > 0 ? (
                <View
                  testID="perfil-pending-requests-badge"
                  className="rounded-pill bg-brand-wine px-2 py-1"
                >
                  <Text className="font-body-medium text-label-sm text-status-on-dark">
                    {activeSocialCounts.requests}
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

          <Pressable
            onPress={() => void handleCopyInvite()}
            accessibilityRole="button"
            accessibilityLabel="Copiar link de convite do meu perfil"
            testID="perfil-invite-link-button"
            className="min-h-[44px] flex-row items-center justify-between gap-3 rounded-card border border-border bg-background px-4 py-3 active:bg-surface-elevated"
          >
            <View className="min-w-0 flex-1 flex-row items-center gap-3">
              <Link2
                size={20}
                color={isDark ? colors.tabActive : brand.wine}
                strokeWidth={2}
              />
              <View className="min-w-0 flex-1 gap-1">
                <Text className="font-body-medium text-label-md text-text-primary">
                  Link de convite
                </Text>
                <Text
                  numberOfLines={1}
                  className="font-body text-label-sm text-text-secondary"
                >
                  Compartilhe /u/{profile.username} com amigos
                </Text>
              </View>
            </View>
            <ChevronRight
              size={18}
              color={colors.textSecondary}
              strokeWidth={2}
            />
          </Pressable>

          <Pressable
            onPress={() => router.push('/bloqueados')}
            accessibilityRole="button"
            accessibilityLabel="Gerenciar contas bloqueadas"
            testID="perfil-open-blocked-button"
            className="min-h-[44px] flex-row items-center justify-between gap-3 rounded-card border border-border bg-background px-4 py-3 active:bg-surface-elevated"
          >
            <View className="min-w-0 flex-1 flex-row items-center gap-3">
              <ShieldOff
                size={20}
                color={colors.textSecondary}
                strokeWidth={2}
              />
              <View className="min-w-0 flex-1 gap-1">
                <Text className="font-body-medium text-label-md text-text-primary">
                  Contas bloqueadas
                </Text>
                <Text className="font-body text-label-sm text-text-secondary">
                  {activeSocialCounts && activeSocialCounts.blocked > 0
                    ? `${activeSocialCounts.blocked} ${
                        activeSocialCounts.blocked === 1
                          ? 'conta bloqueada'
                          : 'contas bloqueadas'
                      }`
                    : 'Gerencie quem está bloqueado'}
                </Text>
              </View>
            </View>
            <ChevronRight
              size={18}
              color={colors.textSecondary}
              strokeWidth={2}
            />
          </Pressable>
        </View>
      ) : null}

      {/* Cartão Tema (Claro / Escuro / Sistema) */}
      <View className="gap-3 rounded-card border border-border bg-surface p-4">
        <Text className="font-headline-semibold text-title-md text-text-primary">
          Tema
        </Text>

        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Tema do aplicativo"
          className="flex-row gap-2 rounded-pill border border-border bg-surface-elevated p-1"
        >
          <Pressable
            onPress={() => handleSelectTheme('light')}
            accessibilityRole="radio"
            accessibilityState={{
              checked: isLightSelected,
              selected: isLightSelected,
            }}
            aria-checked={isLightSelected}
            accessibilityLabel="Ativar tema claro"
            testID="theme-option-light"
            className={`min-h-[44px] flex-1 flex-row items-center justify-center gap-2 rounded-pill px-3 py-2 ${
              isLightSelected ? 'bg-brand-navy' : ''
            }`}
          >
            <Sun
              size={16}
              color={isLightSelected ? brand.amber : colors.textSecondary}
              strokeWidth={2}
            />
            <Text
              className={`font-body-medium text-label-sm ${
                isLightSelected
                  ? 'text-dark-text-primary'
                  : 'text-text-secondary'
              }`}
            >
              Claro
            </Text>
          </Pressable>

          <Pressable
            onPress={() => handleSelectTheme('dark')}
            accessibilityRole="radio"
            accessibilityState={{
              checked: isDarkSelected,
              selected: isDarkSelected,
            }}
            aria-checked={isDarkSelected}
            accessibilityLabel="Ativar tema escuro"
            testID="theme-option-dark"
            className={`min-h-[44px] flex-1 flex-row items-center justify-center gap-2 rounded-pill px-3 py-2 ${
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
                isDarkSelected ? 'text-brand-navy' : 'text-text-secondary'
              }`}
            >
              Escuro
            </Text>
          </Pressable>

          <Pressable
            onPress={() => handleSelectTheme('system')}
            accessibilityRole="radio"
            accessibilityState={{
              checked: isSystemSelected,
              selected: isSystemSelected,
            }}
            aria-checked={isSystemSelected}
            accessibilityLabel="Usar tema do sistema"
            testID="theme-option-system"
            className={`min-h-[44px] flex-1 flex-row items-center justify-center gap-2 rounded-pill px-3 py-2 ${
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
                    : 'text-dark-text-primary'
                  : 'text-text-secondary'
              }`}
            >
              Sistema
            </Text>
          </Pressable>
        </View>

        <View className="rounded-card border border-border bg-surface-elevated p-3">
          <Text
            testID="perfil-active-theme"
            className="font-body-medium text-label-sm text-text-secondary"
          >
            Tema ativo: {theme === 'dark' ? 'Escuro' : 'Claro'}
          </Text>
        </View>
      </View>

      {/* Cartão Privacidade (Público / Privado) */}
      {profile ? (
        <View className="gap-3 rounded-card border border-border bg-surface p-4">
          <View className="min-h-[44px] flex-row items-center justify-between gap-3">
            <View className="flex-1 flex-row items-center gap-3">
              <Globe size={20} color={colors.tabActive} strokeWidth={2} />
              <Text className="font-headline-semibold text-title-md text-text-primary">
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
              testID="perfil-privacy-switch"
              className="min-h-[44px] min-w-[48px] items-end justify-center"
            >
              {savingPrivacy ? (
                <ActivityIndicator size="small" color={colors.tabActive} />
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
        </View>
      ) : null}

      {/* Cartão Dados e privacidade (LGPD) */}
      {profile ? (
        <View className="gap-3 rounded-card border border-border bg-surface p-4">
          <Text className="font-headline-semibold text-title-md text-text-primary">
            Dados e privacidade (LGPD)
          </Text>

          <Pressable
            onPress={() => void handleExportData()}
            disabled={exportingData}
            accessibilityRole="button"
            accessibilityLabel="Exportar dados em JSON"
            accessibilityState={{
              disabled: exportingData,
              busy: exportingData,
            }}
            aria-busy={exportingData}
            testID="perfil-export-button"
            className="min-h-[44px] flex-row items-start gap-3 rounded-card py-2 active:bg-surface-elevated"
          >
            {exportingData ? (
              <ActivityIndicator size="small" color={colors.tabActive} />
            ) : (
              <Download size={20} color={colors.tabActive} strokeWidth={2} />
            )}
            <View className="flex-1 gap-1">
              <Text className="font-body-medium text-label-md text-text-primary">
                {exportingData
                  ? 'Preparando exportação...'
                  : 'Exportar dados (JSON)'}
              </Text>
              <Text className="font-body text-body-sm text-text-secondary">
                Baixe um arquivo JSON com seu perfil, itens, jornadas, registros
                e comentários.
              </Text>
            </View>
          </Pressable>

          <View className="h-px bg-border" />

          <Pressable
            onPress={() => {
              setDeleteError(null);
              setDeleteModalOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Excluir conta permanentemente"
            testID="perfil-delete-button"
            className="min-h-[44px] flex-row items-start gap-3 rounded-card py-2 active:bg-surface-elevated"
          >
            <Trash2 size={20} color={colors.error} strokeWidth={2} />
            <View className="flex-1 gap-1">
              <Text className="font-body-medium text-label-md text-error">
                Excluir conta
              </Text>
              <Text className="font-body text-body-sm text-text-secondary">
                Remove permanentemente sua conta e todos os seus dados (LGPD).
              </Text>
            </View>
          </Pressable>
        </View>
      ) : null}

      {/* Botão Sair da conta */}
      {profile ? (
        <Pressable
          onPress={() => void handleSignOut()}
          disabled={signingOut}
          accessibilityRole="button"
          accessibilityLabel="Sair da conta"
          accessibilityState={{ disabled: signingOut, busy: signingOut }}
          aria-busy={signingOut}
          testID="sign-out-button"
          className="min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill border border-border bg-surface px-4 py-3 active:bg-surface-elevated"
        >
          {signingOut ? (
            <ActivityIndicator size="small" color={colors.textPrimary} />
          ) : (
            <LogOut size={16} color={colors.textPrimary} strokeWidth={2} />
          )}
          <Text className="font-body-medium text-label-md text-text-primary">
            {signingOut ? 'Saindo...' : 'Sair da conta'}
          </Text>
        </Pressable>
      ) : null}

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
    </ScreenShell>
  );
}
