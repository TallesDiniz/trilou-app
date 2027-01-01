import React from 'react';
import {
  ScrollView,
  Text,
  View,
  type RefreshControlProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemeToggleButton } from './ThemeToggleButton';

export interface ScreenShellProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly children: React.ReactNode;
  readonly showThemeToggle?: boolean;
  readonly headerRight?: React.ReactNode;
  readonly maxWidthClass?: string;
  readonly refreshControl?: React.ReactElement<RefreshControlProps>;
}

export function ScreenShell({
  title,
  subtitle,
  children,
  showThemeToggle = true,
  headerRight,
  maxWidthClass = 'max-w-2xl',
  refreshControl,
}: ScreenShellProps) {
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1 bg-background">
      <View
        className="border-b border-border bg-surface"
        style={{ paddingTop: insets.top }}
      >
        <View
          className={`mx-auto w-full ${maxWidthClass} flex-row items-center justify-between gap-3 px-4 py-3`}
        >
          <View className="flex-1">
            <Text
              accessibilityRole="header"
              className="font-headline text-headline-lg text-text-primary"
            >
              {title}
            </Text>
            {subtitle ? (
              <Text className="mt-1 font-body text-body-sm text-text-secondary">
                {subtitle}
              </Text>
            ) : null}
          </View>
          {headerRight ?? (showThemeToggle ? <ThemeToggleButton /> : null)}
        </View>
      </View>

      <ScrollView
        className="flex-1 bg-background"
        refreshControl={refreshControl}
        contentContainerClassName={`mx-auto w-full ${maxWidthClass} gap-4 px-4 py-4 pb-8`}
      >
        {children}
      </ScrollView>
    </View>
  );
}
