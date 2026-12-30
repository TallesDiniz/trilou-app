import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ShieldCheck,
  ShieldOff,
} from 'lucide-react-native';

import { SkeletonShimmer } from '@/components/MotionPrimitives';
import { useOptionalAuth } from '@/lib/auth';
import { getUserInitials } from '@/lib/journey-schemas';
import {
  fetchBlockedUsers,
  subscribeSocialChanged,
  unblockUser,
} from '@/lib/social';
import type { BlockedUserEntry } from '@/lib/social-schemas';
import { useTheme } from '@/lib/theme';

const SKELETON_ITEMS = [0, 1, 2] as const;

export default function ContasBloqueadasScreen() {
  const insets = useSafeAreaInsets();
  const { colors, brand, isDark } = useTheme();
  const auth = useOptionalAuth();
  const userId = auth?.user?.id ?? null;

  const [state, setState] = useState<{
    readonly ownerId: string | null;
    readonly items: BlockedUserEntry[];
    readonly hasLoaded: boolean;
    readonly error: string | null;
  }>({
    ownerId: null,
    items: [],
    hasLoaded: false,
    error: null,
  });
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const requestIdRef = useRef(0);
  const loadKey = userId ? `${userId}:${reloadNonce}` : null;
  const hasOwnerData = Boolean(userId && state.ownerId === userId);
  const isLoading = Boolean(loadKey && loadedKey !== loadKey && !hasOwnerData);

  useEffect(() => {
    return subscribeSocialChanged(() => {
      setReloadNonce((prev) => prev + 1);
    });
  }, []);

  useEffect(() => {
    const requestId = ++requestIdRef.current;

    if (!userId || !loadKey) {
      void Promise.resolve().then(() => {
        if (requestId !== requestIdRef.current) return;
        setState({ ownerId: null, items: [], hasLoaded: false, error: null });
        setLoadedKey(null);
      });
      return;
    }

    void fetchBlockedUsers()
      .then((res) => {
        if (requestId !== requestIdRef.current) return;
        if (!res.ok) {
          const message =
            res.error ?? 'Não foi possível carregar suas contas bloqueadas.';
          setState((prev) => {
            if (prev.ownerId === userId && prev.hasLoaded) {
              return prev;
            }
            return {
              ownerId: userId,
              items: [],
              hasLoaded: false,
              error: message,
            };
          });
          setLoadedKey(loadKey);
          return;
        }
        setState({
          ownerId: userId,
          items: res.blocked,
          hasLoaded: true,
          error: null,
        });
        setLoadedKey(loadKey);
      })
      .catch(() => {
        if (requestId !== requestIdRef.current) return;
        setState((prev) => {
          if (prev.ownerId === userId && prev.hasLoaded) {
            return prev;
          }
          return {
            ownerId: userId,
            items: [],
            hasLoaded: false,
            error: 'Não foi possível carregar suas contas bloqueadas.',
          };
        });
        setLoadedKey(loadKey);
      });
  }, [userId, loadKey]);

  const items = userId && state.ownerId === userId ? state.items : [];
  const loadError = userId && state.ownerId === userId ? state.error : null;

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/social');
    }
  };

  const handleRetry = useCallback(() => {
    setState({ ownerId: null, items: [], hasLoaded: false, error: null });
    setLoadedKey(null);
    setReloadNonce((prev) => prev + 1);
  }, []);

  const handleUnblock = async (entry: BlockedUserEntry) => {
    if (!userId || unblockingId) return;
    setActionError(null);
    setActionSuccess(null);
    setUnblockingId(entry.bloqueadoId);

    try {
      const res = await unblockUser(userId, entry.bloqueadoId);
      if (!res.ok) {
        setActionError(
          res.error ?? 'Não foi possível desbloquear esta conta agora.'
        );
        return;
      }
      setState((prev) => ({
        ...prev,
        items: prev.items.filter((i) => i.bloqueadoId !== entry.bloqueadoId),
      }));
      setActionSuccess(`@${entry.username} foi desbloqueado.`);
    } finally {
      setUnblockingId(null);
    }
  };

  return (
    <View className="flex-1 bg-background">
      {/* Cabeçalho empilhado (Stitch ContasBloqueadasClaro) */}
      <View
        className="border-b border-border bg-surface"
        style={{ paddingTop: insets.top }}
      >
        <View className="mx-auto w-full max-w-2xl flex-row items-center gap-2 px-4 py-3">
          <Pressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            testID="bloqueados-back-button"
            className="min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-pill active:bg-surface-elevated"
          >
            <ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2} />
          </Pressable>
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            className="flex-1 font-headline text-headline-md text-text-primary"
          >
            Contas bloqueadas
          </Text>
        </View>
      </View>

      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName="mx-auto w-full max-w-2xl flex-grow gap-4 px-4 py-4 pb-8"
      >
        {actionError ? (
          <View
            accessibilityRole="alert"
            testID="bloqueados-action-error"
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
            testID="bloqueados-action-success"
            className="flex-row items-center gap-3 rounded-card border border-status-done bg-surface p-3"
          >
            <Check size={18} color={colors.tabActive} strokeWidth={2.2} />
            <Text className="flex-1 font-body-medium text-body-sm text-text-primary">
              {actionSuccess}
            </Text>
          </View>
        ) : null}

        {isLoading ? (
          <View
            testID="bloqueados-loading-state"
            aria-busy
            accessibilityLabel="Carregando contas bloqueadas"
            className="gap-3"
          >
            {SKELETON_ITEMS.map((idx) => (
              <View
                key={idx}
                className="flex-row items-center justify-between gap-3 rounded-card border border-border bg-surface p-3"
              >
                <View className="flex-1 flex-row items-center gap-3">
                  <SkeletonShimmer className="h-10 w-10 rounded-pill bg-surface-elevated" />
                  <View className="flex-1 gap-2">
                    <SkeletonShimmer className="h-4 w-32 rounded-pill bg-surface-elevated" />
                    <SkeletonShimmer className="h-3 w-20 rounded-pill bg-surface-elevated" />
                  </View>
                </View>
                <SkeletonShimmer className="h-11 w-24 rounded-pill bg-surface-elevated" />
              </View>
            ))}
          </View>
        ) : loadError ? (
          <View className="flex-1 items-center justify-center py-8">
            <View
              accessibilityRole="alert"
              testID="bloqueados-error-state"
              className="w-full items-center gap-4 rounded-card border border-border bg-surface p-6"
            >
              <View className="h-14 w-14 items-center justify-center rounded-pill bg-error/10">
                <AlertCircle size={28} color={colors.error} strokeWidth={2} />
              </View>
              <View className="items-center gap-2">
                <Text className="text-center font-headline-semibold text-title-md text-text-primary">
                  Falha ao carregar contas bloqueadas
                </Text>
                <Text className="text-center font-body text-body-sm text-text-secondary">
                  {loadError}
                </Text>
              </View>
              <Pressable
                onPress={handleRetry}
                accessibilityRole="button"
                accessibilityLabel="Tentar novamente"
                testID="bloqueados-retry-button"
                className="min-h-[44px] w-full max-w-xs items-center justify-center rounded-pill bg-brand-amber px-6 py-3"
              >
                <Text className="font-body-medium text-label-md text-brand-navy">
                  Tentar novamente
                </Text>
              </Pressable>
            </View>
          </View>
        ) : items.length === 0 ? (
          /* Estado vazio (Stitch ContasBloqueadasVazioEscuro) */
          <View
            testID="bloqueados-empty-state"
            className="flex-1 items-center justify-center gap-4 px-4 py-8"
          >
            <View className="h-16 w-16 items-center justify-center rounded-pill border border-border bg-surface-elevated">
              <ShieldCheck size={28} color={colors.textPrimary} strokeWidth={2} />
            </View>
            <View className="max-w-xs items-center gap-2">
              <Text className="text-center font-headline-semibold text-title-md text-text-primary">
                Nenhuma conta bloqueada
              </Text>
              <Text className="text-center font-body text-body-sm text-text-secondary">
                Quando você bloquear alguém pela lista de seguidores ou pelo
                perfil, a conta aparecerá aqui para gerenciar ou desbloquear.
              </Text>
            </View>
          </View>
        ) : (
          <>
            {/* Cartão informativo sobre bloqueio bidirecional */}
            <View className="flex-row items-start gap-3 rounded-card border border-border bg-surface-elevated p-4">
              <View className="h-10 w-10 shrink-0 items-center justify-center rounded-pill border border-border bg-surface">
                <ShieldOff size={18} color={colors.textPrimary} strokeWidth={2} />
              </View>
              <Text className="flex-1 font-body text-body-sm text-text-primary">
                Bloqueios funcionam nos dois sentidos: pessoas bloqueadas não
                veem seu perfil, capas ou jornadas, e você também não vê o
                conteúdo delas.
              </Text>
            </View>

            {/* Lista de contas bloqueadas */}
            <View testID="bloqueados-list" className="gap-3">
              {items.map((entry, idx) => {
                const isBusy = unblockingId === entry.bloqueadoId;
                const useWineAvatar = idx % 2 === 1;
                return (
                  <View
                    key={entry.bloqueadoId}
                    testID={`bloqueado-card-${entry.bloqueadoId}`}
                    className="flex-row items-center justify-between gap-3 rounded-card border border-border bg-surface p-3"
                  >
                    <View className="min-w-0 flex-1 flex-row items-center gap-3">
                      <View
                        className={`h-10 w-10 shrink-0 items-center justify-center rounded-pill ${
                          useWineAvatar
                            ? 'bg-brand-wine'
                            : isDark
                              ? 'border border-border bg-surface-elevated'
                              : 'bg-brand-navy'
                        }`}
                      >
                        <Text
                          className={`font-headline-semibold text-label-sm ${
                            useWineAvatar || !isDark
                              ? 'text-status-on-dark'
                              : 'text-text-primary'
                          }`}
                        >
                          {getUserInitials(entry.nome)}
                        </Text>
                      </View>
                      <View className="min-w-0 flex-1">
                        <Text
                          numberOfLines={1}
                          className="font-body-medium text-label-md text-text-primary"
                        >
                          {entry.nome}
                        </Text>
                        <Text
                          numberOfLines={1}
                          className="font-body text-label-sm text-text-secondary"
                        >
                          @{entry.username}
                        </Text>
                      </View>
                    </View>

                    <Pressable
                      onPress={() => void handleUnblock(entry)}
                      disabled={Boolean(unblockingId)}
                      accessibilityRole="button"
                      accessibilityLabel={`Desbloquear ${entry.nome}`}
                      accessibilityState={{
                        disabled: Boolean(unblockingId),
                        busy: isBusy,
                      }}
                      aria-busy={isBusy}
                      testID={`desbloquear-btn-${entry.bloqueadoId}`}
                      className="min-h-[44px] shrink-0 flex-row items-center justify-center gap-2 rounded-pill border border-border bg-surface-elevated px-4 py-2 active:opacity-80"
                    >
                      {isBusy ? (
                        <ActivityIndicator
                          size="small"
                          color={isDark ? colors.tabActive : brand.wine}
                        />
                      ) : null}
                      <Text className="font-body-medium text-label-sm text-text-primary">
                        {isBusy ? 'Desbloqueando...' : 'Desbloquear'}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}
