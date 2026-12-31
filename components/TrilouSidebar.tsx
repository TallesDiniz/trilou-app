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
import {
  NAV_TABS,
  getTabConfig,
  type NavTabConfig,
  type TabIconName,
  type TabRouteName,
} from '@/lib/navigation';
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

const TAB_ROUTES: Record<
  TabRouteName,
  | '/(tabs)'
  | '/(tabs)/biblioteca'
  | '/(tabs)/adicionar'
  | '/(tabs)/resumo'
  | '/(tabs)/perfil'
> = {
  index: '/(tabs)',
  biblioteca: '/(tabs)/biblioteca',
  adicionar: '/(tabs)/adicionar',
  resumo: '/(tabs)/resumo',
  perfil: '/(tabs)/perfil',
};

interface TrilouSidebarFrameProps {
  readonly testID: string;
  readonly mode: 'tabs' | 'navigation';
  readonly items: readonly NavTabConfig[];
  readonly activeTabName: string | null;
  readonly isSettingsActive?: boolean;
  readonly getAccessibilityLabel: (tab: NavTabConfig) => string;
  readonly onBrandPress: () => void;
  readonly onTabPress: (tab: NavTabConfig, isFocused: boolean) => void;
  readonly onTabLongPress?: (tab: NavTabConfig) => void;
  readonly onSettingsPress: () => void;
  readonly onProfilePress: () => void;
}

function TrilouSidebarFrame({
  testID,
  mode,
  items,
  activeTabName,
  isSettingsActive = false,
  getAccessibilityLabel,
  onBrandPress,
  onTabPress,
  onTabLongPress,
  onSettingsPress,
  onProfilePress,
}: TrilouSidebarFrameProps) {
  const { colors, brand, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const auth = useOptionalAuth();
  const profile = auth?.profile ?? null;

  const isTabsMode = mode === 'tabs';
  const regularItems = items.filter((tab) => !tab.featured);
  const featuredConfig = items.find((tab) => tab.featured);
  const isFeaturedFocused =
    isTabsMode &&
    Boolean(featuredConfig) &&
    activeTabName === featuredConfig?.name;

  return (
    <View
      testID={testID}
      accessibilityLabel="Navegação principal"
      className="h-full w-[244px] shrink-0 border-r border-border bg-background px-4 pb-5"
      style={{ paddingTop: Math.max(insets.top, 20) }}
    >
      {/* Marca Trilou */}
      <Pressable
        onPress={onBrandPress}
        accessibilityRole="button"
        accessibilityLabel="Ir para Início — Trilou"
        testID="sidebar-brand-button"
        className="mb-6 min-h-[44px] flex-row items-center gap-3 self-start rounded-pill px-2 py-1 hover:bg-surface-elevated active:bg-surface-elevated"
      >
        <TrilouBrandMark size="sm" />
        <Text className="font-headline text-headline-md text-text-primary">
          Trilou
        </Text>
      </Pressable>

      {/* Em modo tabs mantém estritamente tablist/tab; em modo navigation usa lista de links */}
      <View
        accessibilityRole={isTabsMode ? 'tablist' : undefined}
        accessibilityLabel={isTabsMode ? 'Abas principais' : 'Seções principais'}
        testID={isTabsMode ? 'sidebar-tablist' : 'sidebar-nav-list'}
        className="gap-1"
      >
        {regularItems.map((config) => {
          const isFocused = isTabsMode && activeTabName === config.name;

          return (
            <Pressable
              key={config.name}
              accessibilityRole={isTabsMode ? 'tab' : 'link'}
              accessibilityState={isTabsMode ? { selected: isFocused } : undefined}
              aria-selected={isTabsMode ? isFocused : undefined}
              accessibilityLabel={getAccessibilityLabel(config)}
              testID={`tab-${config.name}`}
              onPress={() => onTabPress(config, isFocused)}
              onLongPress={
                onTabLongPress ? () => onTabLongPress(config) : undefined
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
        {featuredConfig ? (
          <View className="mt-4">
            <AnimatedPressable
              scaleTo={MOTION_SCALE.buttonPress}
              containerClassName="w-full"
              accessibilityRole={isTabsMode ? 'tab' : 'link'}
              accessibilityState={
                isTabsMode ? { selected: isFeaturedFocused } : undefined
              }
              aria-selected={isTabsMode ? isFeaturedFocused : undefined}
              accessibilityLabel={getAccessibilityLabel(featuredConfig)}
              testID={`tab-${featuredConfig.name}`}
              onPress={() => onTabPress(featuredConfig, isFeaturedFocused)}
              onLongPress={
                onTabLongPress
                  ? () => onTabLongPress(featuredConfig)
                  : undefined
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
          onPress={onSettingsPress}
          accessibilityRole="button"
          accessibilityLabel="Abrir configurações"
          aria-current={isSettingsActive ? 'page' : undefined}
          testID="sidebar-configuracoes-button"
          className={`min-h-[44px] flex-row items-center gap-4 rounded-pill px-3 py-2 hover:bg-surface-elevated active:bg-surface-elevated ${
            isSettingsActive ? 'bg-surface-elevated/70' : ''
          }`}
        >
          <Settings
            size={20}
            color={isSettingsActive ? colors.tabActive : colors.textSecondary}
            strokeWidth={isSettingsActive ? 2.3 : 1.9}
          />
          <Text
            className={`text-body-sm ${
              isSettingsActive
                ? 'font-headline-semibold text-text-primary'
                : 'font-body-medium text-text-secondary'
            }`}
          >
            Configurações
          </Text>
        </Pressable>

        {profile ? (
          <Pressable
            onPress={onProfilePress}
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

/**
 * Rail lateral fixa para desktop (>= 1024px) dentro de `(tabs)`,
 * inspirada no Instagram Web e X Web.
 */
export function TrilouSidebar({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: TrilouTabBarProps) {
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

  const items = state.routes
    .map((route) => getTabConfig(route.name))
    .filter((config): config is NavTabConfig => Boolean(config));

  const activeRoute = state.routes[state.index];
  const activeTabName = activeRoute ? activeRoute.name : null;

  const findRoute = (name: TabRouteName) => {
    const idx = state.routes.findIndex((r) => r.name === name);
    const route = idx >= 0 ? state.routes[idx] : undefined;
    return route ? { route, index: idx } : null;
  };

  return (
    <TrilouSidebarFrame
      testID="trilou-sidebar"
      mode="tabs"
      items={items}
      activeTabName={activeTabName}
      getAccessibilityLabel={(tab) => {
        const entry = findRoute(tab.name);
        return (
          (entry
            ? descriptors[entry.route.key]?.options.tabBarAccessibilityLabel
            : undefined) ?? tab.accessibilityLabel
        );
      }}
      onBrandPress={() => {
        const home = findRoute('index');
        if (home) {
          emitAndNavigate(home.route.key, state.index === home.index);
        }
      }}
      onTabPress={(tab, isFocused) => {
        const entry = findRoute(tab.name);
        if (entry) {
          emitAndNavigate(entry.route.key, isFocused);
        }
      }}
      onTabLongPress={(tab) => {
        const entry = findRoute(tab.name);
        if (entry) {
          emitter.emit({ type: 'tabLongPress', target: entry.route.key });
        }
      }}
      onSettingsPress={() => router.push('/configuracoes')}
      onProfilePress={() => {
        const prof = findRoute('perfil');
        if (prof) {
          emitAndNavigate(prof.route.key, state.index === prof.index);
        }
      }}
    />
  );
}

export interface DesktopStandaloneSidebarProps {
  readonly activeSegment?: string;
}

/**
 * Rail lateral persistente exibida no desktop (>= 1024px) em rotas
 * autenticadas fora de `(tabs)` (`/configuracoes`, `/social`, `/bloqueados`,
 * `/jornada/[id]`, `/u/[username]`).
 */
export function DesktopStandaloneSidebar({
  activeSegment,
}: DesktopStandaloneSidebarProps) {
  const isSettingsActive = activeSegment === 'configuracoes';

  return (
    <TrilouSidebarFrame
      testID="desktop-standalone-sidebar"
      mode="navigation"
      items={NAV_TABS}
      activeTabName={null}
      isSettingsActive={isSettingsActive}
      getAccessibilityLabel={(tab) => tab.accessibilityLabel}
      onBrandPress={() => router.navigate('/(tabs)')}
      onTabPress={(tab) => {
        router.navigate(TAB_ROUTES[tab.name]);
      }}
      onSettingsPress={() => {
        if (!isSettingsActive) {
          router.navigate('/configuracoes');
        }
      }}
      onProfilePress={() => router.navigate('/(tabs)/perfil')}
    />
  );
}
