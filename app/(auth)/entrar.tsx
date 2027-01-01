import React, { useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Link } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, Eye, EyeOff } from 'lucide-react-native';

import { GoogleAuthButton } from '@/components/GoogleAuthButton';
import { ThemeToggleButton } from '@/components/ThemeToggleButton';
import { TrilouBrandMark } from '@/components/TrilouBrandMark';
import { useAuth } from '@/lib/auth';
import {
  extractZodFieldErrors,
  loginSchema,
  type FieldErrors,
} from '@/lib/auth-schemas';
import { useTheme } from '@/lib/theme';

type LoginField = 'email' | 'password';

export default function EntrarScreen() {
  const insets = useSafeAreaInsets();
  const { isDark, colors, brand } = useTheme();
  const { signInWithEmail, signInWithGoogle } = useAuth();

  const emailInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<LoginField>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const isBusy = submitting || googleLoading;

  const handleSubmit = async () => {
    setFormError(null);
    const parsed = loginSchema.safeParse({ email, password });

    if (!parsed.success) {
      setFieldErrors(extractZodFieldErrors<LoginField>(parsed.error));
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const result = await signInWithEmail(parsed.data);
      if (!result.ok) {
        setFormError(
          result.error ??
            'E-mail ou senha incorretos. Confira seus dados e tente novamente.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setFormError(null);
    setFieldErrors({});
    setGoogleLoading(true);
    try {
      const result = await signInWithGoogle();
      if (!result.ok && result.error) {
        setFormError(result.error);
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const inputSurfaceClass = isDark ? 'bg-surface-elevated' : 'bg-background';

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background"
      style={{ paddingTop: insets.top }}
    >
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="mx-auto min-h-full w-full max-w-md justify-center gap-6 px-4 py-10"
      >
        <View className="gap-6">
          {/* Topo editorial com marca Trilou e alternância de tema */}
          <View className="gap-3">
            <View className="flex-row items-center justify-between gap-3">
              <View className="flex-row items-center gap-3">
                <TrilouBrandMark size="md" />
                <Text
                  accessibilityRole="header"
                  className="font-headline text-display-lg text-text-primary"
                >
                  Trilou
                </Text>
              </View>
              <ThemeToggleButton compact />
            </View>
            <Text className="font-body text-body-md text-text-secondary">
              Registre livros, filmes, séries, jogos e cursos com progresso e
              resumos.
            </Text>
          </View>

          {/* Banner de erro de autenticação */}
          {formError ? (
            <View
              accessibilityRole="alert"
              testID="login-error-banner"
              className="flex-row items-start gap-3 rounded-card border border-error bg-error/10 px-4 py-3"
            >
              <AlertCircle size={20} color={colors.error} strokeWidth={2} />
              <Text className="flex-1 font-body-medium text-body-sm text-error">
                {formError}
              </Text>
            </View>
          ) : null}

          {/* Cartão principal de autenticação */}
          <View className="gap-4 rounded-card border border-border bg-surface p-5">
            <GoogleAuthButton
              onPress={handleGoogleLogin}
              disabled={submitting}
              loading={googleLoading}
              testID="login-google-button"
            />

            <View className="flex-row items-center gap-3">
              <View className="h-px flex-1 bg-border" />
              <Text className="font-body text-label-sm text-text-secondary">
                ou entre com e-mail
              </Text>
              <View className="h-px flex-1 bg-border" />
            </View>

            <View className="gap-4">
              {/* E-mail */}
              <View className="gap-2">
                <Pressable
                  onPress={() => emailInputRef.current?.focus()}
                  accessible={false}
                  tabIndex={-1}
                >
                  <Text className="font-body-medium text-label-md text-text-primary">
                    E-mail
                  </Text>
                </Pressable>
                <TextInput
                  ref={emailInputRef}
                  value={email}
                  onChangeText={(text) => {
                    setEmail(text);
                    if (fieldErrors.email) {
                      setFieldErrors((prev) => ({ ...prev, email: undefined }));
                    }
                  }}
                  placeholder="voce@exemplo.com"
                  placeholderTextColor={colors.textSecondary}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => passwordInputRef.current?.focus()}
                  editable={!isBusy}
                  accessibilityLabel="E-mail"
                  aria-invalid={Boolean(fieldErrors.email)}
                  testID="login-email-input"
                  className={`min-h-[44px] w-full rounded-card px-4 py-3 font-body text-body-md text-text-primary ${inputSurfaceClass} ${
                    fieldErrors.email
                      ? 'border-2 border-error'
                      : 'border border-border hover:border-tab-active/50'
                  }`}
                />
                {fieldErrors.email ? (
                  <Text
                    testID="login-email-error"
                    className="font-body-medium text-label-sm text-error"
                  >
                    {fieldErrors.email}
                  </Text>
                ) : null}
              </View>

              {/* Senha */}
              <View className="gap-2">
                <Pressable
                  onPress={() => passwordInputRef.current?.focus()}
                  accessible={false}
                  tabIndex={-1}
                >
                  <Text className="font-body-medium text-label-md text-text-primary">
                    Senha
                  </Text>
                </Pressable>
                <View
                  testID="login-password-group"
                  className={`trilou-input-group flex-row items-center overflow-hidden rounded-card ${inputSurfaceClass} ${
                    fieldErrors.password
                      ? 'border-2 border-error'
                      : 'border border-border hover:border-tab-active/50'
                  }`}
                >
                  <TextInput
                    ref={passwordInputRef}
                    value={password}
                    onChangeText={(text) => {
                      setPassword(text);
                      if (fieldErrors.password) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          password: undefined,
                        }));
                      }
                    }}
                    placeholder="Sua senha"
                    placeholderTextColor={colors.textSecondary}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoComplete="password"
                    textContentType="password"
                    returnKeyType="done"
                    editable={!isBusy}
                    onSubmitEditing={handleSubmit}
                    accessibilityLabel="Senha"
                    aria-invalid={Boolean(fieldErrors.password)}
                    testID="login-password-input"
                    className="min-h-[44px] flex-1 px-4 py-3 font-body text-body-md text-text-primary"
                  />
                  <Pressable
                    onPress={() => setShowPassword((prev) => !prev)}
                    disabled={isBusy}
                    accessibilityRole="button"
                    accessibilityLabel={
                      showPassword ? 'Ocultar senha' : 'Mostrar senha'
                    }
                    testID="login-toggle-password"
                    className="min-h-[44px] min-w-[44px] items-center justify-center rounded-pill"
                  >
                    {showPassword ? (
                      <EyeOff
                        size={20}
                        color={colors.textSecondary}
                        strokeWidth={2}
                      />
                    ) : (
                      <Eye
                        size={20}
                        color={colors.textSecondary}
                        strokeWidth={2}
                      />
                    )}
                  </Pressable>
                </View>
                {fieldErrors.password ? (
                  <Text
                    testID="login-password-error"
                    className="font-body-medium text-label-sm text-error"
                  >
                    {fieldErrors.password}
                  </Text>
                ) : null}
                <View className="items-end">
                  <Link href="/(auth)/esqueci-senha" asChild>
                    <Pressable
                      accessibilityRole="link"
                      accessibilityLabel="Esqueci minha senha"
                      testID="login-forgot-password-link"
                      className="min-h-[44px] justify-center px-1"
                    >
                      <Text className="font-body-medium text-label-sm text-tab-active underline">
                        Esqueci minha senha
                      </Text>
                    </Pressable>
                  </Link>
                </View>
              </View>

              {/* Botão Entrar */}
              <Pressable
                onPress={handleSubmit}
                disabled={isBusy}
                accessibilityRole="button"
                accessibilityLabel={submitting ? 'Entrando' : 'Entrar'}
                accessibilityState={{ disabled: isBusy, busy: submitting }}
                aria-busy={submitting}
                testID="login-submit-button"
                className={`mt-1 min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill bg-brand-amber px-6 py-3 ${
                  isBusy ? 'opacity-75' : 'hover:opacity-90 active:opacity-85'
                }`}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color={brand.navy} />
                ) : null}
                <Text className="font-headline-semibold text-title-md text-brand-navy">
                  {submitting ? 'Entrando...' : 'Entrar'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* Rodapé de navegação */}
        <View className="items-center gap-1 pt-2">
          <View className="flex-row items-center justify-center gap-1">
            <Text className="font-body text-body-sm text-text-secondary">
              Ainda não tem conta?
            </Text>
            <Link href="/(auth)/cadastrar" asChild>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Criar conta"
                testID="go-to-signup-link"
                className="min-h-[44px] justify-center px-1"
              >
                <Text className="font-body-medium text-body-sm text-tab-active underline">
                  Criar conta
                </Text>
              </Pressable>
            </Link>
          </View>

          <View className="flex-row items-center justify-center gap-3">
            <Link href="/termos" asChild>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Termos de Uso"
                testID="login-termos-link"
                className="min-h-[44px] justify-center px-1"
              >
                <Text className="font-body text-label-sm text-text-secondary underline">
                  Termos de Uso
                </Text>
              </Pressable>
            </Link>
            <Text className="font-body text-label-sm text-text-secondary">·</Text>
            <Link href="/privacidade" asChild>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Política de Privacidade"
                testID="login-privacidade-link"
                className="min-h-[44px] justify-center px-1"
              >
                <Text className="font-body text-label-sm text-text-secondary underline">
                  Privacidade
                </Text>
              </Pressable>
            </Link>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
