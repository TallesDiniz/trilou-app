import React from 'react';
import { Tabs } from 'expo-router';

import { TrilouSidebar } from '@/components/TrilouSidebar';
import { TrilouTabBar } from '@/components/TrilouTabBar';
import { useResponsiveLayout } from '@/lib/responsive';

export default function TabsLayout() {
  const { isDesktop } = useResponsiveLayout();

  return (
    <Tabs
      tabBar={(props) =>
        isDesktop ? <TrilouSidebar {...props} /> : <TrilouTabBar {...props} />
      }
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
