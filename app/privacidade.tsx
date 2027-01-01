import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';

import { useOptionalAuth } from '@/lib/auth';
import { useTheme } from '@/lib/theme';

const SECTIONS = [
  {
    title: '1. Dados que coletamos',
    body: 'Armazenamos apenas os dados necessários para o funcionamento do Trilou: e-mail de autenticação, nome, @username, bio opcional, avatar (preset ou foto enviada por você), tema, privacidade do perfil, obras cadastradas, jornadas, registros de progresso, resumos, seguimentos, reações e bloqueios.',
  },
  {
    title: '2. Privacidade por padrão e controle de acesso',
    body: 'Toda conta começa privada por padrão. As regras de privacidade e bloqueio bidirecional são aplicadas diretamente no banco de dados (Row Level Security), garantindo que jornadas privadas e comentários não públicos não fiquem visíveis para terceiros.',
  },
  {
    title: '3. Imagens e arquivos enviados',
    body: 'Capas e fotos de perfil enviadas por você ficam em buckets privados e são exibidas apenas por URLs temporárias assinadas, respeitando sua configuração de privacidade e bloqueios.',
  },
  {
    title: '4. Seus direitos (LGPD)',
    body: 'Você pode consultar e baixar uma cópia completa dos seus dados em formato JSON ou excluir sua conta permanentemente — removendo dados pessoais, jornadas, capas e avatar — diretamente em Configurações > Dados e LGPD.',
  },
  {
    title: '5. Sem venda de dados nem rastreamento comercial',
    body: 'O Trilou é um projeto gratuito e não comercial. Não vendemos seus dados, não exibimos anúncios e não compartilhamos informações pessoais com terceiros para fins publicitários.',
  },
] as const;

export default function PrivacidadeScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const auth = useOptionalAuth();

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(
        auth?.status === 'authenticated' ? '/(tabs)' : '/(auth)/entrar'
      );
    }
  };

  return (
    <View className="flex-1 bg-background">
      <View
        className="border-b border-border bg-surface"
        style={{ paddingTop: insets.top }}
      >
        <View className="mx-auto w-full max-w-2xl flex-row items-center gap-3 px-4 py-3">
          <Pressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            testID="privacidade-back-button"
            className="h-11 w-11 items-center justify-center rounded-pill border border-border bg-surface active:bg-surface-elevated"
          >
            <ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2} />
          </Pressable>
          <Text
            accessibilityRole="header"
            className="flex-1 font-headline text-headline-lg text-text-primary"
          >
            Política de Privacidade
          </Text>
        </View>
      </View>

      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName="mx-auto w-full max-w-2xl gap-4 px-4 py-5 pb-10"
      >
        <View
          testID="privacidade-content"
          className="gap-4 rounded-card border border-border bg-surface p-5"
        >
          <Text className="font-body text-label-sm text-text-secondary">
            Última atualização: dezembro de 2026
          </Text>

          {SECTIONS.map((section) => (
            <View key={section.title} className="gap-1.5">
              <Text className="font-headline-semibold text-title-md text-text-primary">
                {section.title}
              </Text>
              <Text className="font-body text-body-sm text-text-secondary">
                {section.body}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
