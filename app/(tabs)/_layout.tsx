import React, { useCallback } from 'react';
import { Tabs } from 'expo-router';

import { TrilouSidebar } from '@/components/TrilouSidebar';
import { TrilouTabBar, type TrilouTabBarProps } from '@/components/TrilouTabBar';
import { useResponsiveLayout } from '@/lib/responsive';

export default function TabsLayout() {
  const { isDesktop } = useResponsiveLayout();

  const renderTabBar = useCallback(
    (props: TrilouTabBarProps) =>
      isDesktop ? <TrilouSidebar {...props} /> : <TrilouTabBar {...props} />,
    [isDesktop]
  );

  return (
    <Tabs
      tabBar={renderTabBar}
      screenOptions={{
        headerShown: false,
        tabBarPosition: isDesktop ? 'left' : 'bottom',
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Início',
          tabBarAccessibilityLabel: 'Início',
        }}
      />
      <Tabs.Screen
        name="biblioteca"
        options={{
          title: 'Biblioteca',
          tabBarAccessibilityLabel: 'Biblioteca',
        }}
      />
      <Tabs.Screen
        name="adicionar"
        options={{
          title: 'Adicionar',
          tabBarAccessibilityLabel: 'Adicionar item',
        }}
      />
      <Tabs.Screen
        name="resumo"
        options={{
          title: 'Resumo',
          tabBarAccessibilityLabel: 'Resumo',
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: 'Perfil',
          tabBarAccessibilityLabel: 'Perfil',
        }}
      />
    </Tabs>
  );
}
