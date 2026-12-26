import React, { useState } from 'react';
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
import { Link, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, ArrowLeft, Check, Eye, EyeOff } from 'lucide-react-native';

import { GoogleAuthButton } from '@/components/GoogleAuthButton';
import { PrivacySelector } from '@/components/PrivacySelector';
import { ThemeToggleButton } from '@/components/ThemeToggleButton';
import { useAuth } from '@/lib/auth';
import {
  extractZodFieldErrors,
  signupSchema,
  type FieldErrors,
} from '@/lib/auth-schemas';
import { useTheme } from '@/lib/theme';
import { STATUS_TOKENS } from '@/lib/theme-tokens';

type SignupField = 'nome' | 'username' | 'email' | 'password';

export default function CadastrarScreen() {
  const insets = useSafeAreaInsets();
  const { theme, colors, brand } = useTheme();
  const { signUpWithEmail, signInWithGoogle } = useAuth();

  const [nome, setNome] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [publico, setPublico] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors<SignupField>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmationSentTo, setConfirmationSentTo] = useState<string | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const isBusy = submitting || googleLoading;

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(auth)/entrar');
    }
  };

  const handleSubmit = async () => {
    setFormError(null);
    setConfirmationSentTo(null);

    const parsed = signupSchema.safeParse({
      nome,
      username,
      email,
      password,
      publico,
    });

    if (!parsed.success) {
      setFieldErrors(extractZodFieldErrors<SignupField>(parsed.error));
      setFormError(
        'Não foi possível concluir seu cadastro. Corrija os campos destacados ou tente novamente.'
      );
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const result = await signUpWithEmail(parsed.data, theme);
      if (!result.ok) {
        setFormError(
          result.error ??
            'Não foi possível concluir seu cadastro. Tente novamente.'
        );
        return;
      }

      if (result.requiresEmailConfirmation) {
        setConfirmationSentTo(parsed.data.email);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignup = async () => {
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

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background"
      style={{ paddingTop: insets.top }}
    >
      {/* Cabeçalho fixo com botão voltar */}
      <View className="border-b border-border bg-background">
        <View className="mx-auto w-full max-w-md flex-row items-center justify-between gap-3 px-4 py-3">
          <Pressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            testID="signup-back-button"
            className="min-h-[44px] min-w-[44px] items-center justify-center rounded-pill active:bg-surface-elevated"
          >
            <ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2} />
          </Pressable>
          <Text
            accessibilityRole="header"
            className="font-headline text-headline-lg text-text-primary"
          >
            Criar conta
          </Text>
          <ThemeToggleButton compact />
        </View>
      </View>

      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="mx-auto w-full max-w-md gap-5 px-4 pb-8 pt-5"
      >
        {confirmationSentTo ? (
          <View
            accessibilityRole="alert"
            testID="signup-confirmation-banner"
            className="gap-4 rounded-card border border-status-done bg-surface p-5"
          >
            <View className="flex-row items-center gap-3">
              <View className="h-10 w-10 items-center justify-center rounded-pill bg-status-done">
                <Check
                  size={20}
                  color={STATUS_TOKENS.concluido.textColor}
                  strokeWidth={2.4}
                />
              </View>
              <Text className="flex-1 font-headline-semibold text-headline-md text-text-primary">
                Verifique seu e-mail
              </Text>
            </View>
            <Text className="font-body text-body-md text-text-secondary">
              Se {confirmationSentTo} ainda não estiver cadastrado, enviamos um
              link de confirmação. Caso já tenha uma conta com este e-mail, você
              pode entrar diretamente.
            </Text>
            <Pressable
              onPress={() => router.replace('/(auth)/entrar')}
              accessibilityRole="button"
              accessibilityLabel="Ir para entrar"
              className="min-h-[44px] w-full items-center justify-center rounded-pill bg-brand-amber px-6 py-3"
            >
              <Text className="font-headline-semibold text-title-md text-brand-navy">
                Ir para entrar
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
            {formError ? (
              <View
                accessibilityRole="alert"
                testID="signup-error-banner"
                className="flex-row items-start gap-3 rounded-card border border-error bg-error/10 px-4 py-3"
              >
                <AlertCircle
                  size={20}
                  color={colors.error}
                  strokeWidth={2}
                />
                <Text className="flex-1 font-body-medium text-body-sm text-error">
                  {formError}
                </Text>
              </View>
            ) : null}

            <GoogleAuthButton
              onPress={handleGoogleSignup}
              disabled={submitting}
              loading={googleLoading}
              testID="signup-google-button"
            />

            <View className="flex-row items-center gap-3">
              <View className="h-px flex-1 bg-border" />
              <Text className="font-body text-label-sm text-text-secondary">
                ou cadastre-se com e-mail
              </Text>
              <View className="h-px flex-1 bg-border" />
            </View>

            <View className="gap-4">
              {/* Nome */}
              <View className="gap-2">
                <Text className="font-body-medium text-label-md text-text-primary">
                  Nome
                </Text>
                <TextInput
                  value={nome}
                  onChangeText={(text) => {
                    setNome(text);
                    if (fieldErrors.nome) {
                      setFieldErrors((prev) => ({ ...prev, nome: undefined }));
                    }
                  }}
                  placeholder="Como você quer aparecer"
                  placeholderTextColor={colors.textSecondary}
                  autoComplete="name"
                  textContentType="name"
                  editable={!isBusy}
                  accessibilityLabel="Nome"
                  aria-invalid={Boolean(fieldErrors.nome)}
                  testID="signup-name-input"
                  className={`min-h-[44px] w-full rounded-card bg-surface px-4 py-3 font-body text-body-md text-text-primary ${
                    fieldErrors.nome
                      ? 'border-2 border-error'
                      : 'border border-border'
                  }`}
                />
                {fieldErrors.nome ? (
                  <Text
                    testID="signup-name-error"
                    className="font-body-medium text-label-sm text-error"
                  >
                    {fieldErrors.nome}
                  </Text>
                ) : null}
              </View>

              {/* Nome de usuário */}
              <View className="gap-2">
                <Text className="font-body-medium text-label-md text-text-primary">
                  Nome de usuário
                </Text>
                <View
                  className={`flex-row items-center rounded-card bg-surface ${
                    fieldErrors.username
                      ? 'border-2 border-error'
                      : 'border border-border'
                  }`}
                >
                  <Text
                    accessible={false}
                    className="pl-4 pr-1 font-body text-body-md text-text-secondary"
                  >
                    @
                  </Text>
                  <TextInput
                    value={username}
                    onChangeText={(text) => {
                      setUsername(text.replace(/^@+/, '').toLowerCase());
                      if (fieldErrors.username) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          username: undefined,
                        }));
                      }
                    }}
                    placeholder="seu_usuario"
                    placeholderTextColor={colors.textSecondary}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="username"
                    editable={!isBusy}
                    accessibilityLabel="Nome de usuário"
                    aria-invalid={Boolean(fieldErrors.username)}
                    testID="signup-username-input"
                    className="min-h-[44px] flex-1 py-3 pr-4 font-body text-body-md text-text-primary"
                  />
                </View>
                {fieldErrors.username ? (
                  <Text
                    testID="signup-username-error"
                    className="font-body-medium text-label-sm text-error"
                  >
                    {fieldErrors.username}
                  </Text>
                ) : (
                  <Text className="font-body text-label-sm text-text-secondary">
                    Único · letras minúsculas, números e _
                  </Text>
                )}
              </View>

              {/* E-mail */}
              <View className="gap-2">
                <Text className="font-body-medium text-label-md text-text-primary">
                  E-mail
                </Text>
                <TextInput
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
                  editable={!isBusy}
                  accessibilityLabel="E-mail"
                  aria-invalid={Boolean(fieldErrors.email)}
                  testID="signup-email-input"
                  className={`min-h-[44px] w-full rounded-card bg-surface px-4 py-3 font-body text-body-md text-text-primary ${
                    fieldErrors.email
                      ? 'border-2 border-error'
                      : 'border border-border'
                  }`}
                />
                {fieldErrors.email ? (
                  <Text
                    testID="signup-email-error"
                    className="font-body-medium text-label-sm text-error"
                  >
                    {fieldErrors.email}
                  </Text>
                ) : null}
              </View>

              {/* Senha */}
              <View className="gap-2">
                <Text className="font-body-medium text-label-md text-text-primary">
                  Senha
                </Text>
                <View
                  className={`flex-row items-center rounded-card bg-surface ${
                    fieldErrors.password
                      ? 'border-2 border-error'
                      : 'border border-border'
                  }`}
                >
                  <TextInput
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
                    placeholder="Mínimo de 8 caracteres"
                    placeholderTextColor={colors.textSecondary}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoComplete="new-password"
                    textContentType="newPassword"
                    editable={!isBusy}
                    onSubmitEditing={handleSubmit}
                    accessibilityLabel="Senha"
                    aria-invalid={Boolean(fieldErrors.password)}
                    testID="signup-password-input"
                    className="min-h-[44px] flex-1 px-4 py-3 font-body text-body-md text-text-primary"
                  />
                  <Pressable
                    onPress={() => setShowPassword((prev) => !prev)}
                    disabled={isBusy}
                    accessibilityRole="button"
                    accessibilityLabel={
                      showPassword ? 'Ocultar senha' : 'Mostrar senha'
                    }
                    testID="signup-toggle-password"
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
                    testID="signup-password-error"
                    className="font-body-medium text-label-sm text-error"
                  >
                    {fieldErrors.password}
                  </Text>
                ) : null}
              </View>

              {/* Privacidade do perfil (Privado selecionado por padrão) */}
              <PrivacySelector
                publico={publico}
                onChange={setPublico}
                disabled={isBusy}
              />

              {/* Botão Criar conta */}
              <Pressable
                onPress={handleSubmit}
                disabled={isBusy}
                accessibilityRole="button"
                accessibilityLabel={
                  submitting ? 'Criando conta' : 'Criar conta'
                }
                accessibilityState={{ disabled: isBusy, busy: submitting }}
                aria-busy={submitting}
                testID="signup-submit-button"
                className={`mt-2 min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill bg-brand-amber px-6 py-3 ${
                  isBusy ? 'opacity-75' : ''
                }`}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color={brand.navy} />
                ) : null}
                <Text className="font-headline-semibold text-title-md text-brand-navy">
                  {submitting ? 'Criando conta...' : 'Criar conta'}
                </Text>
              </Pressable>
            </View>

            <View className="flex-row items-center justify-center gap-1 pt-1">
              <Text className="font-body text-body-sm text-text-secondary">
                Já tem uma conta?
              </Text>
              <Link href="/(auth)/entrar" asChild>
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel="Entrar"
                  testID="go-to-login-link"
                  className="min-h-[44px] justify-center px-1"
                >
                  <Text className="font-body-medium text-body-sm text-tab-active underline">
                    Entrar
                  </Text>
                </Pressable>
              </Link>
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
