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
import { AlertCircle, ArrowLeft, CheckCircle2 } from 'lucide-react-native';

import { ThemeToggleButton } from '@/components/ThemeToggleButton';
import { TrilouBrandMark } from '@/components/TrilouBrandMark';
import { useAuth } from '@/lib/auth';
import {
  extractZodFieldErrors,
  forgotPasswordSchema,
  type FieldErrors,
} from '@/lib/auth-schemas';
import { useTheme } from '@/lib/theme';

type ForgotField = 'email';

export default function EsqueciSenhaScreen() {
  const insets = useSafeAreaInsets();
  const { isDark, colors, brand } = useTheme();
  const { requestPasswordReset } = useAuth();

  const emailInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [email, setEmail] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<ForgotField>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setFormError(null);
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldErrors(extractZodFieldErrors<ForgotField>(parsed.error));
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const result = await requestPasswordReset(parsed.data.email);
      if (!result.ok) {
        setFormError(
          result.error ??
            'Não foi possível enviar o link de recuperação agora. Tente novamente.'
        );
        return;
      }
      setSent(true);
    } finally {
      setSubmitting(false);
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
          <View className="gap-3">
            <View className="flex-row items-center justify-between gap-3">
              <View className="flex-row items-center gap-3">
                <TrilouBrandMark size="md" />
                <Text
                  accessibilityRole="header"
                  className="font-headline text-display-lg text-text-primary"
                >
                  Recuperar senha
                </Text>
              </View>
              <ThemeToggleButton compact />
            </View>
            <Text className="font-body text-body-md text-text-secondary">
              Informe o e-mail da sua conta para receber um link de redefinição
              de senha.
            </Text>
          </View>

          {formError ? (
            <View
              accessibilityRole="alert"
              testID="forgot-error-banner"
              className="flex-row items-start gap-3 rounded-card border border-error bg-error/10 px-4 py-3"
            >
              <AlertCircle size={20} color={colors.error} strokeWidth={2} />
              <Text className="flex-1 font-body-medium text-body-sm text-error">
                {formError}
              </Text>
            </View>
          ) : null}

          <View className="gap-4 rounded-card border border-border bg-surface p-5">
            {sent ? (
              <View
                accessibilityRole="alert"
                testID="forgot-success-state"
                className="gap-3"
              >
                <View className="flex-row items-start gap-3 rounded-card border border-status-done bg-background p-4">
                  <CheckCircle2
                    size={20}
                    color={colors.tabActive}
                    strokeWidth={2}
                  />
                  <View className="flex-1 gap-1">
                    <Text className="font-headline-semibold text-title-md text-text-primary">
                      Verifique seu e-mail
                    </Text>
                    <Text className="font-body text-body-sm text-text-secondary">
                      Se este e-mail estiver cadastrado no Trilou, enviaremos um
                      link para você criar uma nova senha. Confira também a
                      caixa de spam.
                    </Text>
                  </View>
                </View>

                <Link href="/(auth)/entrar" asChild>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Voltar para entrar"
                    testID="forgot-back-to-login-button"
                    className="min-h-[44px] w-full items-center justify-center rounded-pill bg-brand-amber px-6 py-3 hover:opacity-90"
                  >
                    <Text className="font-body-medium text-label-md text-brand-navy">
                      Voltar para entrar
                    </Text>
                  </Pressable>
                </Link>
              </View>
            ) : (
              <>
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
                      if (fieldErrors.email) setFieldErrors({});
                    }}
                    placeholder="voce@exemplo.com"
                    placeholderTextColor={colors.textSecondary}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    textContentType="emailAddress"
                    returnKeyType="done"
                    onSubmitEditing={() => void handleSubmit()}
                    editable={!submitting}
                    accessibilityLabel="E-mail da conta"
                    aria-invalid={Boolean(fieldErrors.email)}
                    testID="forgot-email-input"
                    className={`min-h-[44px] rounded-card px-4 py-3 font-body text-body-md text-text-primary ${inputSurfaceClass} ${
                      fieldErrors.email
                        ? 'border-2 border-error'
                        : 'border border-border'
                    }`}
                  />
                  {fieldErrors.email ? (
                    <Text
                      accessibilityRole="alert"
                      testID="forgot-email-error"
                      className="font-body text-label-sm text-error"
                    >
                      {fieldErrors.email}
                    </Text>
                  ) : null}
                </View>

                <Pressable
                  onPress={() => void handleSubmit()}
                  disabled={submitting}
                  accessibilityRole="button"
                  accessibilityLabel={
                    submitting
                      ? 'Enviando link de recuperação'
                      : 'Enviar link de recuperação'
                  }
                  accessibilityState={{ disabled: submitting, busy: submitting }}
                  aria-busy={submitting}
                  testID="forgot-submit-button"
                  className={`min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill bg-brand-amber px-6 py-3 ${
                    submitting ? 'opacity-70' : 'hover:opacity-90'
                  }`}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color={brand.navy} />
                  ) : null}
                  <Text className="font-body-medium text-label-md text-brand-navy">
                    {submitting ? 'Enviando...' : 'Enviar link de recuperação'}
                  </Text>
                </Pressable>
              </>
            )}
          </View>

          <Link href="/(auth)/entrar" asChild>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Voltar para a tela de login"
              testID="forgot-return-link"
              className="min-h-[44px] flex-row items-center justify-center gap-2 self-center rounded-pill px-4 py-2 hover:bg-surface-elevated"
            >
              <ArrowLeft size={16} color={colors.textSecondary} strokeWidth={2} />
              <Text className="font-body-medium text-body-sm text-text-secondary">
                Voltar para entrar
              </Text>
            </Pressable>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
