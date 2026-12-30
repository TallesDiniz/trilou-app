import '../global.css';

import React, { useEffect, useRef } from 'react';
import { Platform, View } from 'react-native';
import { Stack, router, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Sora_600SemiBold, Sora_700Bold } from '@expo-google-fonts/sora';
import { Inter_400Regular, Inter_500Medium } from '@expo-google-fonts/inter';

import { SessionLoadingView } from '@/components/SessionLoadingView';
import { mapDbTemaToThemePreference } from '@/lib/account';
import { AuthProvider, useAuth } from '@/lib/auth';
import { resolveAuthRedirect } from '@/lib/auth-schemas';
import { ThemeProvider, useTheme } from '@/lib/theme';

function RootNavigator() {
  const { isDark, setThemePreference } = useTheme();
  const segments = useSegments();
  const {
    status,
    profile,
    needsProfileCompletion,
    profileError,
    refreshProfile,
    signOut,
  } = useAuth();
  const syncedThemeUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (status === 'unauthenticated') {
      syncedThemeUserIdRef.current = null;
      return;
    }
    if (
      status === 'authenticated' &&
      profile?.id &&
      syncedThemeUserIdRef.current !== profile.id
    ) {
      syncedThemeUserIdRef.current = profile.id;
      setThemePreference(mapDbTemaToThemePreference(profile.tema));
    }
  }, [status, profile?.id, profile?.tema, setThemePreference]);

  const [fontsLoaded, fontError] = useFonts({
    Sora_600SemiBold,
    Sora_700Bold,
    Inter_400Regular,
    Inter_500Medium,
  });

  const segmentList: readonly string[] = segments;
  const firstSegment = segmentList[0];
  const secondSegment = segmentList[1];
  const inAuthGroup = firstSegment === '(auth)';
  const isCallbackRoute = firstSegment === 'auth' && secondSegment === 'callback';
  const isCompleteProfileRoute =
    inAuthGroup && secondSegment === 'completar-perfil';

  const redirectTarget = resolveAuthRedirect({
    status,
    needsProfileCompletion,
    inAuthGroup,
    isCallbackRoute,
    isCompleteProfileRoute,
  });

  useEffect(() => {
    if ((!fontsLoaded && !fontError) || !redirectTarget) {
      return;
    }
    router.replace(redirectTarget);
  }, [fontsLoaded, fontError, redirectTarget]);

  if ((!fontsLoaded && !fontError) || status === 'loading') {
    return (
      <>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <SessionLoadingView />
      </>
    );
  }

  if (status === 'authenticated' && profileError) {
    return (
      <>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <SessionLoadingView
          errorMessage={profileError}
          onRetry={() => void refreshProfile()}
          onSignOut={() => void signOut()}
        />
      </>
    );
  }

  return (
    <View className="flex-1 bg-background">
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View
        className={redirectTarget ? 'flex-1 opacity-0' : 'flex-1'}
        pointerEvents={redirectTarget ? 'none' : 'auto'}
        aria-hidden={Boolean(redirectTarget)}
        accessibilityElementsHidden={Boolean(redirectTarget)}
        importantForAccessibility={
          redirectTarget ? 'no-hide-descendants' : 'auto'
        }
        style={
          Platform.OS === 'web' && redirectTarget
            ? { visibility: 'hidden' }
            : undefined
        }
        testID="root-stack-container"
      >
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="auth/callback" />
          <Stack.Screen name="jornada/[id]" />
          <Stack.Screen name="social" />
          <Stack.Screen name="bloqueados" />
          <Stack.Screen name="configuracoes" />
          <Stack.Screen name="u/[username]" />
        </Stack>
      </View>
      {redirectTarget ? (
        <View className="absolute inset-0 z-50 bg-background">
          <SessionLoadingView />
        </View>
      ) : null}
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
