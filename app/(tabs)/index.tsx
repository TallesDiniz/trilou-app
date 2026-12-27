import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, Compass, Library, Plus } from 'lucide-react-native';

import { InProgressCard } from '@/components/InProgressCard';
import { ThemeToggleButton } from '@/components/ThemeToggleButton';
import { useOptionalAuth } from '@/lib/auth';
import { fetchUserLibrary, subscribeLibraryChanged } from '@/lib/library';
import type { LibraryEntry } from '@/lib/library-schemas';
import { useTheme } from '@/lib/theme';

const SKELETON_ITEMS = [0, 1, 2] as const;

export default function InicioScreen() {
  const insets = useSafeAreaInsets();
  const { colors, brand } = useTheme();
  const auth = useOptionalAuth();
  const userId = auth?.user?.id ?? null;

  const [homeState, setHomeState] = useState<{
    readonly ownerId: string | null;
    readonly entries: LibraryEntry[];
    readonly error: string | null;
  }>({
    ownerId: null,
    entries: [],
    error: null,
  });
  const [loadedForKey, setLoadedForKey] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const requestIdRef = useRef(0);
  const loadKey = userId ? `${userId}:${reloadNonce}` : null;
  const isLoading = Boolean(loadKey && loadedForKey !== loadKey);

  useEffect(() => {
    return subscribeLibraryChanged(() => {
      setReloadNonce((prev) => prev + 1);
    });
  }, []);

  useEffect(() => {
    const requestId = ++requestIdRef.current;

    if (!userId || !loadKey) {
      void Promise.resolve().then(() => {
        if (requestId !== requestIdRef.current) return;
        setHomeState({ ownerId: null, entries: [], error: null });
        setLoadedForKey(null);
      });
      return;
    }

    void fetchUserLibrary(userId, { status: 'em_andamento' })
      .then((result) => {
        if (requestId !== requestIdRef.current) return;
        if (!result.ok) {
          setHomeState({
            ownerId: userId,
            entries: [],
            error:
              result.error ??
              'Não foi possível carregar seus itens em andamento.',
          });
          setLoadedForKey(loadKey);
          return;
        }
        setHomeState({
          ownerId: userId,
          entries: result.entries,
          error: null,
        });
        setLoadedForKey(loadKey);
      })
      .catch(() => {
        if (requestId !== requestIdRef.current) return;
        setHomeState({
          ownerId: userId,
          entries: [],
          error:
            'Não foi possível carregar seus itens em andamento. Verifique sua conexão e tente novamente.',
        });
        setLoadedForKey(loadKey);
      });
  }, [userId, loadKey]);

  const inProgressEntries = useMemo(() => {
    if (!userId || homeState.ownerId !== userId) return [];
    return homeState.entries.filter((entry) => entry.status === 'em_andamento');
  }, [userId, homeState]);

  const errorMessage =
    userId && homeState.ownerId === userId ? homeState.error : null;

  const firstName = useMemo(() => {
    const raw = auth?.profile?.nome?.trim();
    if (!raw) return null;
    return raw.split(/\s+/)[0] ?? null;
  }, [auth?.profile?.nome]);

  const handleRetry = useCallback(() => {
    setHomeState((prev) => ({ ...prev, error: null }));
    setReloadNonce((prev) => prev + 1);
  }, []);

  return (
    <View
      className="flex-1 bg-background"
      style={{ paddingTop: insets.top }}
    >
      {/* Cabeçalho editorial limpo (Stitch InicioClaro / InicioEscuro) */}
      <View className="border-b border-border bg-background">
        <View className="mx-auto w-full max-w-2xl flex-row items-end justify-between gap-3 px-4 pb-3 pt-4">
          <View className="flex-1 gap-1">
            {firstName ? (
              <Text className="font-body text-body-sm text-text-secondary">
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
            {!isLoading && !errorMessage ? (
              <View
                testID="inicio-count-pill"
                className="rounded-pill border border-border bg-surface-elevated px-3 py-1"
              >
                <Text className="font-body-medium text-label-md text-text-primary">
                  {inProgressEntries.length} em andamento
                </Text>
              </View>
            ) : null}
            <ThemeToggleButton compact />
          </View>
        </View>
      </View>

      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName="mx-auto w-full max-w-2xl flex-grow gap-4 px-4 py-4 pb-8"
      >
        {/* Estado 1: Carregando */}
        {isLoading ? (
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
                <View className="aspect-[2/3] w-20 rounded-cover bg-surface-elevated" />
                <View className="flex-1 justify-between gap-3">
                  <View className="gap-2">
                    <View className="h-5 w-28 rounded-pill bg-surface-elevated" />
                    <View className="h-5 w-4/5 rounded-pill bg-surface-elevated" />
                  </View>
                  <View className="gap-2">
                    <View className="h-2 w-full rounded-pill bg-surface-elevated" />
                    <View className="h-4 w-1/2 rounded-pill bg-surface-elevated" />
                  </View>
                </View>
              </View>
            ))}
          </View>
        ) : errorMessage ? (
          /* Estado 2: Erro */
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
                onPress={handleRetry}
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
          /* Estado 3: Vazio */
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
                Adicione um livro, filme, série, jogo ou curso em andamento para
                atualizar seu progresso rapidamente por aqui.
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
                <Library size={18} color={colors.textPrimary} strokeWidth={2} />
                <Text className="font-body-medium text-label-md text-text-primary">
                  Ver Biblioteca
                </Text>
              </Pressable>
            </View>
          </View>
        ) : (
          /* Estado 4: Lista de itens em andamento */
          <View testID="inicio-list" className="gap-4">
            {inProgressEntries.map((entry) => (
              <InProgressCard key={entry.jornadaId} entry={entry} />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
