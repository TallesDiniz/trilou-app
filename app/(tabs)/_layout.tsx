import React from 'react';
import { Tabs } from 'expo-router';

import { TrilouTabBar } from '@/components/TrilouTabBar';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TrilouTabBar {...props} />}
      screenOptions={{
        headerShown: false,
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
