import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  AlertCircle,
  Check,
  ChevronRight,
  Globe,
  Link2,
  Lock,
  Settings,
  Users,
} from 'lucide-react-native';

import { ScreenShell } from '@/components/ScreenShell';
import { useOptionalAuth } from '@/lib/auth';
import { getUserInitials } from '@/lib/journey-schemas';
import {
  copyOrShareInviteLink,
  fetchSocialOverview,
  subscribeSocialChanged,
} from '@/lib/social';
import { useTheme } from '@/lib/theme';

export default function PerfilScreen() {
  const { isDark, colors, brand } = useTheme();
  const auth = useOptionalAuth();

  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);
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

  return (
    <ScreenShell
      title="Perfil"
      subtitle="Sua identidade e conexões no Trilou."
      showThemeToggle={false}
      headerRight={
        <Pressable
          onPress={() => router.push('/configuracoes')}
          accessibilityRole="button"
          accessibilityLabel="Abrir configurações"
          testID="perfil-open-settings-button"
          className="h-11 w-11 items-center justify-center rounded-pill border border-border bg-surface active:bg-surface-elevated"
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

      {/* Cartão da conta */}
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
                isDark ? 'text-brand-navy' : 'text-status-on-dark'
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

      {/* Cartão Conexões e convite */}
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
        </View>
      ) : null}
    </ScreenShell>
  );
}
