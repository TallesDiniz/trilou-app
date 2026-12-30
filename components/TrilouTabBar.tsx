import React from 'react';
import { Pressable, Text, View } from 'react-native';
import type { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BarChart3, Home, Library, Plus, User } from 'lucide-react-native';

import { AnimatedPressable } from '@/components/MotionPrimitives';
import { MOTION_SCALE } from '@/lib/motion';
import { getTabConfig, type TabIconName } from '@/lib/navigation';
import { useTheme } from '@/lib/theme';

export type TrilouTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];

function renderTabIcon(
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
 * Barra de navegação inferior com 5 abas conforme Stitch (projects/1827083875924496161):
 * Início, Biblioteca, Adicionar (destaque central em pílula âmbar), Resumo e Perfil.
 */
export function TrilouTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: TrilouTabBarProps) {
  const { colors, brand } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="Navegação principal"
      testID="trilou-tab-bar"
      className="border-t border-border bg-surface"
      style={{ paddingBottom: Math.max(insets.bottom, 8) }}
    >
      <View className="mx-auto w-full max-w-2xl flex-row items-center px-2 pt-2">
        {state.routes.map((route, index) => {
          const config = getTabConfig(route.name);
          if (!config) {
            return null;
          }

          const descriptor = descriptors[route.key];
          const isFocused = state.index === index;

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          const onLongPress = () => {
            emitter.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          if (config.featured) {
            return (
              <AnimatedPressable
                key={route.key}
                scaleTo={MOTION_SCALE.buttonPress}
                containerClassName="flex-1"
                accessibilityRole="tab"
                accessibilityState={{ selected: isFocused }}
                aria-selected={isFocused}
                accessibilityLabel={
                  descriptor?.options.tabBarAccessibilityLabel ?? config.accessibilityLabel
                }
                testID={`tab-${config.name}`}
                onPress={onPress}
                onLongPress={onLongPress}
                className="min-h-[44px] w-full items-center justify-center"
              >
                <View
                  testID="tab-adicionar-pill"
                  className={`h-11 w-12 items-center justify-center rounded-pill bg-brand-amber ${
                    isFocused ? 'border-2 border-text-primary' : ''
                  }`}
                >
                  {renderTabIcon(config.iconName, brand.navy, 24, 2.2)}
                </View>
              </AnimatedPressable>
            );
          }

          const activeColor = colors.tabActive;
          const iconColor = isFocused ? activeColor : colors.textSecondary;

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              aria-selected={isFocused}
              accessibilityLabel={
                descriptor?.options.tabBarAccessibilityLabel ?? config.accessibilityLabel
              }
              testID={`tab-${config.name}`}
              onPress={onPress}
              onLongPress={onLongPress}
              className="min-h-[44px] flex-1 flex-col items-center justify-center gap-1 py-1"
            >
              <View
                className={
                  isFocused
                    ? 'rounded-pill bg-surface-elevated px-3 py-1'
                    : 'px-3 py-1'
                }
              >
                {renderTabIcon(config.iconName, iconColor, 20, isFocused ? 2.2 : 2)}
              </View>
              <Text
                numberOfLines={1}
                className={
                  isFocused
                    ? 'font-body-medium text-label-sm text-tab-active'
                    : 'font-body text-label-sm text-text-secondary'
                }
              >
                {config.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
