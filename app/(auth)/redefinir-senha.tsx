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
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react-native';

import { ThemeToggleButton } from '@/components/ThemeToggleButton';
import { TrilouBrandMark } from '@/components/TrilouBrandMark';
import { useAuth } from '@/lib/auth';
import {
  extractZodFieldErrors,
  resetPasswordSchema,
  type FieldErrors,
} from '@/lib/auth-schemas';
import { useTheme } from '@/lib/theme';

type ResetField = 'password' | 'confirmPassword';

export default function RedefinirSenhaScreen() {
  const insets = useSafeAreaInsets();
  const { isDark, colors, brand } = useTheme();
  const { updatePassword } = useAuth();

  const passwordInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<ResetField>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setFormError(null);
    const parsed = resetPasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      setFieldErrors(extractZodFieldErrors<ResetField>(parsed.error));
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const result = await updatePassword(parsed.data.password);
      if (!result.ok) {
        setFormError(
          result.error ??
            'Não foi possível salvar sua nova senha agora. Tente novamente.'
        );
        return;
      }
      setDone(true);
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
                  Nova senha
                </Text>
              </View>
              <ThemeToggleButton compact />
            </View>
            <Text className="font-body text-body-md text-text-secondary">
              Escolha uma nova senha com pelo menos 8 caracteres para acessar o
              Trilou.
            </Text>
          </View>

          {formError ? (
            <View
              accessibilityRole="alert"
              testID="reset-error-banner"
              className="flex-row items-start gap-3 rounded-card border border-error bg-error/10 px-4 py-3"
            >
              <AlertCircle size={20} color={colors.error} strokeWidth={2} />
              <Text className="flex-1 font-body-medium text-body-sm text-error">
                {formError}
              </Text>
            </View>
          ) : null}

          <View className="gap-4 rounded-card border border-border bg-surface p-5">
            {done ? (
              <View
                accessibilityRole="alert"
                testID="reset-success-state"
                className="gap-4"
              >
                <View className="flex-row items-start gap-3 rounded-card border border-status-done bg-background p-4">
                  <CheckCircle2
                    size={20}
                    color={colors.tabActive}
                    strokeWidth={2}
                  />
                  <View className="flex-1 gap-1">
                    <Text className="font-headline-semibold text-title-md text-text-primary">
                      Senha atualizada
                    </Text>
                    <Text className="font-body text-body-sm text-text-secondary">
                      Sua nova senha já está ativa. Você já pode continuar
                      usando o Trilou.
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => router.replace('/(tabs)')}
                  accessibilityRole="button"
                  accessibilityLabel="Ir para o início do Trilou"
                  testID="reset-continue-button"
                  className="min-h-[44px] w-full items-center justify-center rounded-pill bg-brand-amber px-6 py-3 hover:opacity-90"
                >
                  <Text className="font-body-medium text-label-md text-brand-navy">
                    Ir para o início
                  </Text>
                </Pressable>
              </View>
            ) : (
              <>
                <View className="gap-2">
                  <Pressable
                    onPress={() => passwordInputRef.current?.focus()}
                    accessible={false}
                    tabIndex={-1}
                  >
                    <Text className="font-body-medium text-label-md text-text-primary">
                      Nova senha
                    </Text>
                  </Pressable>
                  <View
                    className={`trilou-input-group flex-row items-center overflow-hidden rounded-card ${inputSurfaceClass} ${
                      fieldErrors.password
                        ? 'border-2 border-error'
                        : 'border border-border'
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
                      placeholder="Mínimo de 8 caracteres"
                      placeholderTextColor={colors.textSecondary}
                      secureTextEntry={!showPassword}
                      autoComplete="new-password"
                      textContentType="newPassword"
                      returnKeyType="next"
                      onSubmitEditing={() => confirmInputRef.current?.focus()}
                      editable={!submitting}
                      accessibilityLabel="Nova senha"
                      aria-invalid={Boolean(fieldErrors.password)}
                      testID="reset-password-input"
                      className="min-h-[44px] flex-1 px-4 py-3 font-body text-body-md text-text-primary"
                    />
                    <Pressable
                      onPress={() => setShowPassword((prev) => !prev)}
                      accessibilityRole="button"
                      accessibilityLabel={
                        showPassword ? 'Ocultar senha' : 'Mostrar senha'
                      }
                      className="min-h-[44px] min-w-[44px] items-center justify-center"
                    >
                      {showPassword ? (
                        <EyeOff
                          size={18}
                          color={colors.textSecondary}
                          strokeWidth={2}
                        />
                      ) : (
                        <Eye
                          size={18}
                          color={colors.textSecondary}
                          strokeWidth={2}
                        />
                      )}
                    </Pressable>
                  </View>
                  {fieldErrors.password ? (
                    <Text
                      accessibilityRole="alert"
                      testID="reset-password-error"
                      className="font-body text-label-sm text-error"
                    >
                      {fieldErrors.password}
                    </Text>
                  ) : null}
                </View>

                <View className="gap-2">
                  <Pressable
                    onPress={() => confirmInputRef.current?.focus()}
                    accessible={false}
                    tabIndex={-1}
                  >
                    <Text className="font-body-medium text-label-md text-text-primary">
                      Confirmar nova senha
                    </Text>
                  </Pressable>
                  <TextInput
                    ref={confirmInputRef}
                    value={confirmPassword}
                    onChangeText={(text) => {
                      setConfirmPassword(text);
                      if (fieldErrors.confirmPassword) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          confirmPassword: undefined,
                        }));
                      }
                    }}
                    placeholder="Repita a nova senha"
                    placeholderTextColor={colors.textSecondary}
                    secureTextEntry={!showPassword}
                    autoComplete="new-password"
                    textContentType="newPassword"
                    returnKeyType="done"
                    onSubmitEditing={() => void handleSubmit()}
                    editable={!submitting}
                    accessibilityLabel="Confirmar nova senha"
                    aria-invalid={Boolean(fieldErrors.confirmPassword)}
                    testID="reset-confirm-password-input"
                    className={`min-h-[44px] rounded-card px-4 py-3 font-body text-body-md text-text-primary ${inputSurfaceClass} ${
                      fieldErrors.confirmPassword
                        ? 'border-2 border-error'
                        : 'border border-border'
                    }`}
                  />
                  {fieldErrors.confirmPassword ? (
                    <Text
                      accessibilityRole="alert"
                      testID="reset-confirm-password-error"
                      className="font-body text-label-sm text-error"
                    >
                      {fieldErrors.confirmPassword}
                    </Text>
                  ) : null}
                </View>

                <Pressable
                  onPress={() => void handleSubmit()}
                  disabled={submitting}
                  accessibilityRole="button"
                  accessibilityLabel={
                    submitting ? 'Salvando nova senha' : 'Salvar nova senha'
                  }
                  accessibilityState={{ disabled: submitting, busy: submitting }}
                  aria-busy={submitting}
                  testID="reset-submit-button"
                  className={`min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill bg-brand-amber px-6 py-3 ${
                    submitting ? 'opacity-70' : 'hover:opacity-90'
                  }`}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color={brand.navy} />
                  ) : null}
                  <Text className="font-body-medium text-label-md text-brand-navy">
                    {submitting ? 'Salvando...' : 'Salvar nova senha'}
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
