import React, { useMemo, useRef, useState, type ComponentRef } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, Info } from 'lucide-react-native';

import { GoogleLogoIcon } from '@/components/GoogleAuthButton';
import { PrivacySelector } from '@/components/PrivacySelector';
import { ThemeToggleButton } from '@/components/ThemeToggleButton';
import { TrilouBrandMark } from '@/components/TrilouBrandMark';
import { useAuth } from '@/lib/auth';
import {
  completeProfileSchema,
  extractZodFieldErrors,
  normalizeUsernameInput,
  type FieldErrors,
} from '@/lib/auth-schemas';
import { useTheme } from '@/lib/theme';

type CompleteProfileField = 'nome' | 'username';

export default function CompletarPerfilScreen() {
  const insets = useSafeAreaInsets();
  const { isDark, colors, brand } = useTheme();
  const { user, profile, usernameCollision, completeProfile, signOut } =
    useAuth();
  const nomeInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const usernameInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const inputSurfaceClass = isDark ? 'bg-surface-elevated' : 'bg-background';

  const initialNome = useMemo(() => {
    if (profile?.nome) return profile.nome;
    const meta = user?.user_metadata;
    const fromMeta =
      (typeof meta?.nome === 'string' && meta.nome) ||
      (typeof meta?.full_name === 'string' && meta.full_name) ||
      (typeof meta?.name === 'string' && meta.name) ||
      '';
    return fromMeta;
  }, [profile, user]);

  const initialUsername = useMemo(() => {
    if (profile?.username) return profile.username;
    const emailPrefix = user?.email?.split('@')[0] ?? '';
    return normalizeUsernameInput(initialNome || emailPrefix);
  }, [profile, user, initialNome]);

  const [nomeDraft, setNomeDraft] = useState<string | null>(null);
  const [usernameDraft, setUsernameDraft] = useState<string | null>(null);
  const [publicoDraft, setPublicoDraft] = useState<boolean | null>(null);

  const nome = nomeDraft ?? initialNome;
  const username = usernameDraft ?? initialUsername;
  const publico = publicoDraft ?? (profile?.publico ?? false);

  const [fieldErrors, setFieldErrors] = useState<
    FieldErrors<CompleteProfileField>
  >({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isGoogleAccount = user?.app_metadata?.provider === 'google';

  const handleSubmit = async () => {
    setFormError(null);
    const parsed = completeProfileSchema.safeParse({
      nome,
      username,
      publico,
    });

    if (!parsed.success) {
      const nextErrors =
        extractZodFieldErrors<CompleteProfileField>(parsed.error);
      setFieldErrors(nextErrors);
      if (nextErrors.nome) {
        nomeInputRef.current?.focus();
      } else if (nextErrors.username) {
        usernameInputRef.current?.focus();
      }
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const result = await completeProfile(parsed.data);
      if (!result.ok) {
        if (result.usernameConflict) {
          setFieldErrors({
            username:
              result.error ??
              'Este nome de usuário já está em uso. Tente outro.',
          });
          usernameInputRef.current?.focus();
        } else {
          setFormError(
            result.error ??
              'Não foi possível salvar seu perfil. Tente novamente.'
          );
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background"
      style={{ paddingTop: insets.top }}
    >
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="mx-auto w-full max-w-md gap-5 px-4 pb-8 pt-6"
      >
        {/* Topo compacto com marca Trilou */}
        <View className="gap-2">
          <View className="flex-row items-center justify-between gap-3">
            <View className="flex-row items-center gap-2">
              <TrilouBrandMark size="sm" />
              <Text className="font-headline text-title-md text-text-primary">
                Trilou
              </Text>
            </View>
            <ThemeToggleButton compact />
          </View>
          <Text
            accessibilityRole="header"
            className="font-headline text-headline-lg text-text-primary"
          >
            Complete seu perfil
          </Text>
          <Text className="font-body text-body-sm text-text-secondary">
            Falta pouco para começar a registrar suas jornadas.
          </Text>
        </View>

        {/* Cartão da conta conectada */}
        {user?.email ? (
          <View className="flex-row items-center gap-3 rounded-card border border-border bg-surface-elevated px-4 py-3">
            {isGoogleAccount ? <GoogleLogoIcon size={20} /> : null}
            <Text className="flex-1 font-body text-body-sm text-text-primary">
              Conectado como{' '}
              <Text className="font-body-medium text-text-primary">
                {user.email}
              </Text>
            </Text>
          </View>
        ) : null}

        {/* Aviso quando o @ escolhido no cadastro já estava em uso */}
        {usernameCollision ? (
          <View
            accessibilityRole="alert"
            testID="complete-profile-collision-notice"
            className="flex-row items-start gap-3 rounded-card border border-tab-active bg-surface-elevated px-4 py-3"
          >
            <Info size={20} color={colors.tabActive} strokeWidth={2} />
            <Text className="flex-1 font-body text-body-sm text-text-primary">
              O nome de usuário @{usernameCollision.requested} já estava em uso.
              Atribuímos temporariamente @{usernameCollision.assigned} — você
              pode mantê-lo ou escolher outro abaixo.
            </Text>
          </View>
        ) : null}

        <View className="gap-4 rounded-card border border-border bg-surface p-5">
          {/* Nome */}
          <View className="gap-2">
            <Pressable
              onPress={() => nomeInputRef.current?.focus()}
              accessible={false}
              tabIndex={-1}
            >
              <Text className="font-body-medium text-label-md text-text-primary">
                Nome
              </Text>
            </Pressable>
            <TextInput
              ref={nomeInputRef}
              value={nome}
              onChangeText={(text) => {
                setNomeDraft(text);
                if (fieldErrors.nome) {
                  setFieldErrors((prev) => ({ ...prev, nome: undefined }));
                }
              }}
              placeholder="Como você quer aparecer"
              placeholderTextColor={colors.textSecondary}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => usernameInputRef.current?.focus()}
              editable={!submitting}
              accessibilityLabel="Nome"
              aria-invalid={Boolean(fieldErrors.nome)}
              testID="complete-profile-name-input"
              className={`min-h-[44px] w-full rounded-card px-4 py-3 font-body text-body-md text-text-primary ${inputSurfaceClass} ${
                fieldErrors.nome
                  ? 'border-2 border-error'
                  : 'border border-border hover:border-tab-active/50'
              }`}
            />
            {fieldErrors.nome ? (
              <Text className="font-body-medium text-label-sm text-error">
                {fieldErrors.nome}
              </Text>
            ) : null}
          </View>

          {/* Nome de usuário */}
          <View className="gap-2">
            <Pressable
              onPress={() => usernameInputRef.current?.focus()}
              accessible={false}
              tabIndex={-1}
            >
              <Text className="font-body-medium text-label-md text-text-primary">
                Nome de usuário
              </Text>
            </Pressable>
            <View
              testID="complete-profile-username-group"
              className={`trilou-input-group flex-row items-center overflow-hidden rounded-card ${inputSurfaceClass} ${
                fieldErrors.username
                  ? 'border-2 border-error'
                  : 'border border-border hover:border-tab-active/50'
              }`}
            >
              <Text
                accessible={false}
                className="pl-4 pr-0 font-body text-body-md text-text-secondary"
              >
                @
              </Text>
              <TextInput
                ref={usernameInputRef}
                value={username}
                onChangeText={(text) => {
                  setUsernameDraft(text.replace(/^@+/, '').toLowerCase());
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
                returnKeyType="done"
                editable={!submitting}
                onSubmitEditing={handleSubmit}
                accessibilityLabel="Nome de usuário"
                aria-invalid={Boolean(fieldErrors.username)}
                testID="complete-profile-username-input"
                className="min-h-[44px] flex-1 py-3 pl-0.5 pr-4 font-body text-body-md text-text-primary"
              />
            </View>
            {fieldErrors.username ? (
              <Text
                testID="complete-profile-username-error"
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

          <PrivacySelector
            publico={publico}
            onChange={setPublicoDraft}
            disabled={submitting}
          />

          {formError ? (
            <View
              accessibilityRole="alert"
              testID="complete-profile-error-banner"
              className="flex-row items-start gap-3 rounded-card border border-error bg-error/10 px-4 py-3"
            >
              <AlertCircle size={20} color={colors.error} strokeWidth={2} />
              <Text className="flex-1 font-body-medium text-body-sm text-error">
                {formError}
              </Text>
            </View>
          ) : null}

          <Pressable
            onPress={handleSubmit}
            disabled={submitting}
            accessibilityRole="button"
            accessibilityLabel={
              submitting ? 'Salvando perfil' : 'Concluir cadastro'
            }
            accessibilityState={{ disabled: submitting, busy: submitting }}
            aria-busy={submitting}
            testID="complete-profile-submit-button"
            className={`mt-1 min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill bg-brand-amber px-6 py-3 ${
              submitting ? 'opacity-75' : 'hover:opacity-90 active:opacity-85'
            }`}
          >
            {submitting ? (
              <ActivityIndicator size="small" color={brand.navy} />
            ) : null}
            <Text className="font-headline-semibold text-title-md text-brand-navy">
              {submitting ? 'Salvando...' : 'Concluir cadastro'}
            </Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => void signOut()}
          disabled={submitting}
          accessibilityRole="button"
          accessibilityLabel="Sair e usar outra conta"
          className="min-h-[44px] items-center justify-center rounded-pill px-4 py-2"
        >
          <Text className="font-body-medium text-body-sm text-text-secondary underline">
            Usar outra conta
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
