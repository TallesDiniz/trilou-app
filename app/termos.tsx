import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';

import { useOptionalAuth } from '@/lib/auth';
import { useTheme } from '@/lib/theme';

const SECTIONS = [
  {
    title: '1. O que é o Trilou',
    body: 'O Trilou é uma rede social gratuita e não comercial para registrar livros, filmes, séries, jogos e cursos, acompanhar seu progresso, fazer resumos e compartilhar jornadas com amigos.',
  },
  {
    title: '2. Sua conta e responsabilidade',
    body: 'Você é responsável pelas informações cadastradas na sua conta e por manter suas credenciais em segurança. Perfis começam como privados por padrão e podem ser alterados para públicos a qualquer momento em Configurações.',
  },
  {
    title: '3. Conteúdo e boa convivência',
    body: 'Não publique conteúdo ilegal, ofensivo, discriminatório ou que viole direitos autorais de terceiros. Você pode bloquear contas indesejadas a qualquer momento, encerrando o acesso mútuo a perfis e jornadas.',
  },
  {
    title: '4. Catálogo e atribuições',
    body: 'O preenchimento automático utiliza APIs públicas gratuitas (TMDB para filmes e séries, Google Books e Open Library para livros, e RAWG para jogos). O Trilou não é endossado nem certificado por esses serviços.',
  },
  {
    title: '5. Disponibilidade e encerramento',
    body: 'Por ser um projeto gratuito, o serviço é fornecido no estado em que se encontra. Você pode exportar seus dados em JSON ou excluir sua conta permanentemente a qualquer momento pela tela de Configurações.',
  },
] as const;

export default function TermosScreen() {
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
            testID="termos-back-button"
            className="h-11 w-11 items-center justify-center rounded-pill border border-border bg-surface active:bg-surface-elevated"
          >
            <ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2} />
          </Pressable>
          <Text
            accessibilityRole="header"
            className="flex-1 font-headline text-headline-lg text-text-primary"
          >
            Termos de Uso
          </Text>
        </View>
      </View>

      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName="mx-auto w-full max-w-2xl gap-4 px-4 py-5 pb-10"
      >
        <View
          testID="termos-content"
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
