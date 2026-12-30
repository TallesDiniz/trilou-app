import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BarChart3,
  Home,
  Library,
  Plus,
  Settings,
  User,
} from 'lucide-react-native';

import { AnimatedPressable } from '@/components/MotionPrimitives';
import { TrilouBrandMark } from './TrilouBrandMark';
import type { TrilouTabBarProps } from './TrilouTabBar';
import { useOptionalAuth } from '@/lib/auth';
import { getUserInitials } from '@/lib/journey-schemas';
import { MOTION_SCALE } from '@/lib/motion';
import { getTabConfig, type TabIconName } from '@/lib/navigation';
import { useTheme } from '@/lib/theme';

function renderSidebarIcon(
  iconName: TabIconName,
  color: string,
  size: number,
  strokeWidth: number
) {
  switch (iconName) {
    case 'Home':
      return <Home size={size} color={color} strokeWidth={strokeWidth} />;
    case 'Library':
      return <Library size={size} color={color} strokeWidth={strokeWidth} />;
    case 'Plus':
      return <Plus size={size} color={color} strokeWidth={strokeWidth} />;
    case 'BarChart3':
      return <BarChart3 size={size} color={color} strokeWidth={strokeWidth} />;
    case 'User':
      return <User size={size} color={color} strokeWidth={strokeWidth} />;
  }
}

/**
 * Rail lateral fixa para desktop (>= 1024px) inspirada no Instagram Web e X Web:
 * fundo contínuo separado por borda 1px, itens espaçados sem caixas, CTA pílula
 * âmbar "+ Adicionar" (estilo "Postar"), atalho discreto Configurações no rodapé
 * (não é 6ª aba) e chip compacto da conta.
 */
export function TrilouSidebar({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: TrilouTabBarProps) {
  const { colors, brand, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const auth = useOptionalAuth();
  const profile = auth?.profile ?? null;

  const emitAndNavigate = (routeKey: string, isFocused: boolean) => {
    const event = emitter.emit({
      type: 'tabPress',
      target: routeKey,
      canPreventDefault: true,
    });

    if (!isFocused && !event.defaultPrevented) {
      navigateToTab(routeKey);
    }
  };

  const featuredRouteIndex = state.routes.findIndex(
    (route) => getTabConfig(route.name)?.featured
  );
  const featuredRoute =
    featuredRouteIndex >= 0 ? state.routes[featuredRouteIndex] : undefined;
  const featuredConfig = featuredRoute
    ? getTabConfig(featuredRoute.name)
    : undefined;
  const isFeaturedFocused =
    featuredRouteIndex >= 0 && state.index === featuredRouteIndex;

  const homeRouteIndex = state.routes.findIndex((r) => r.name === 'index');
  const homeRoute = homeRouteIndex >= 0 ? state.routes[homeRouteIndex] : undefined;
  const profileRouteIndex = state.routes.findIndex((r) => r.name === 'perfil');
  const profileRoute =
    profileRouteIndex >= 0 ? state.routes[profileRouteIndex] : undefined;

  return (
    <View
      testID="trilou-sidebar"
      accessibilityLabel="Navegação principal"
      className="h-full w-[244px] shrink-0 border-r border-border bg-background px-4 pb-5"
      style={{ paddingTop: Math.max(insets.top, 20) }}
    >
      {/* Marca Trilou */}
      <Pressable
        onPress={() => {
          if (homeRoute) {
            emitAndNavigate(homeRoute.key, state.index === homeRouteIndex);
          }
        }}
        accessibilityRole="button"
        accessibilityLabel="Ir para Início — Trilou"
        testID="sidebar-brand-button"
        className="mb-6 min-h-[44px] flex-row items-center gap-3 self-start rounded-pill px-2 py-1 hover:bg-surface-elevated"
      >
        <TrilouBrandMark size="sm" />
        <Text className="font-headline text-headline-md text-text-primary">
          Trilou
        </Text>
      </Pressable>

      {/* Lista semântica ARIA contendo apenas role="tab" (4 itens + CTA Adicionar) */}
      <View
        accessibilityRole="tablist"
        accessibilityLabel="Abas principais"
        testID="sidebar-tablist"
        className="gap-1"
      >
        {state.routes.map((route, index) => {
          const config = getTabConfig(route.name);
          if (!config || config.featured) {
            return null;
          }

          const descriptor = descriptors[route.key];
          const isFocused = state.index === index;

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              aria-selected={isFocused}
              accessibilityLabel={
                descriptor?.options.tabBarAccessibilityLabel ??
                config.accessibilityLabel
              }
              testID={`tab-${config.name}`}
              onPress={() => emitAndNavigate(route.key, isFocused)}
              onLongPress={() =>
                emitter.emit({ type: 'tabLongPress', target: route.key })
              }
              className={`min-h-[48px] flex-row items-center gap-4 rounded-pill px-3 py-2 hover:bg-surface-elevated active:bg-surface-elevated ${
                isFocused ? 'bg-surface-elevated/70' : ''
              }`}
            >
              {renderSidebarIcon(
                config.iconName,
                isFocused ? colors.tabActive : colors.textPrimary,
                22,
                isFocused ? 2.4 : 1.8
              )}
              <Text
                className={`text-title-md ${
                  isFocused
                    ? 'font-headline-semibold text-text-primary'
                    : 'font-body text-text-primary'
                }`}
              >
                {config.label}
              </Text>
            </Pressable>
          );
        })}

        {/* CTA pílula largo "+ Adicionar" (estilo botão "Postar" do X Web) */}
        {featuredRoute && featuredConfig ? (
          <View className="mt-4">
            <AnimatedPressable
              scaleTo={MOTION_SCALE.buttonPress}
              containerClassName="w-full"
              accessibilityRole="tab"
              accessibilityState={{ selected: isFeaturedFocused }}
              aria-selected={isFeaturedFocused}
              accessibilityLabel={
                descriptors[featuredRoute.key]?.options
                  .tabBarAccessibilityLabel ?? featuredConfig.accessibilityLabel
              }
              testID={`tab-${featuredConfig.name}`}
              onPress={() =>
                emitAndNavigate(featuredRoute.key, isFeaturedFocused)
              }
              onLongPress={() =>
                emitter.emit({
                  type: 'tabLongPress',
                  target: featuredRoute.key,
                })
              }
              className="min-h-[48px] w-full flex-row items-center justify-center rounded-pill hover:opacity-90 active:opacity-80"
            >
              <View
                testID="tab-adicionar-pill"
                className={`min-h-[48px] w-full flex-row items-center justify-center gap-2 rounded-pill bg-brand-amber px-5 py-3 ${
                  isFeaturedFocused ? 'border-2 border-text-primary' : ''
                }`}
              >
                {renderSidebarIcon('Plus', brand.navy, 20, 2.5)}
                <Text className="font-headline-semibold text-title-md text-brand-navy">
                  {featuredConfig.label}
                </Text>
              </View>
            </AnimatedPressable>
          </View>
        ) : null}
      </View>

      {/* Rodapé: atalho Configurações (fora das 5 abas) + chip da conta */}
      <View className="mt-auto gap-2 pt-4">
        <Pressable
          onPress={() => router.push('/configuracoes')}
          accessibilityRole="button"
          accessibilityLabel="Abrir configurações"
          testID="sidebar-configuracoes-button"
          className="min-h-[44px] flex-row items-center gap-4 rounded-pill px-3 py-2 hover:bg-surface-elevated active:bg-surface-elevated"
        >
          <Settings size={20} color={colors.textSecondary} strokeWidth={1.9} />
          <Text className="font-body-medium text-body-sm text-text-secondary">
            Configurações
          </Text>
        </Pressable>

        {profile ? (
          <Pressable
            onPress={() => {
              if (profileRoute) {
                emitAndNavigate(
                  profileRoute.key,
                  state.index === profileRouteIndex
                );
              }
            }}
            accessibilityRole="button"
            accessibilityLabel={`Abrir perfil de ${profile.nome}`}
            testID="sidebar-profile-chip"
            className="min-h-[48px] flex-row items-center gap-3 rounded-pill px-2 py-2 hover:bg-surface-elevated active:bg-surface-elevated"
          >
            <View
              className={`h-9 w-9 shrink-0 items-center justify-center rounded-pill ${
                isDark ? 'bg-brand-amber' : 'bg-brand-navy'
              }`}
            >
              <Text
                className={`font-headline-semibold text-label-sm ${
                  isDark ? 'text-brand-navy' : 'text-status-on-dark'
                }`}
              >
                {getUserInitials(profile.nome)}
              </Text>
            </View>
            <View className="min-w-0 flex-1">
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
              </Text>
            </View>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
