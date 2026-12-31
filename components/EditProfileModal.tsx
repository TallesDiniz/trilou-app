import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { AlertCircle, Trash2, Upload, X } from 'lucide-react-native';

import { FadeInView } from '@/components/MotionPrimitives';
import { AvatarPresetGlyph, ProfileAvatar } from '@/components/ProfileAvatar';
import {
  AVATAR_PRESETS,
  isValidAvatarPreset,
  type AvatarPresetId,
} from '@/lib/avatar-presets';
import { useAppReducedMotion } from '@/lib/motion';
import {
  updateUserProfileDetails,
  type SelectedAvatarAsset,
} from '@/lib/profile';
import {
  PROFILE_BIO_MAX_LENGTH,
  formatAvatarLimitPtBr,
  validateAvatarCandidate,
} from '@/lib/profile-schemas';
import { useTheme } from '@/lib/theme';

export interface EditProfileModalProps {
  readonly visible: boolean;
  readonly userId: string;
  readonly nome: string;
  readonly initialBio: string | null;
  readonly initialAvatarPreset: string | null;
  readonly initialAvatarPath: string | null;
  readonly initialSignedAvatarUrl: string | null;
  readonly onClose: () => void;
  readonly onSaved: () => void;
}

export function EditProfileModal({
  visible,
  userId,
  nome,
  initialBio,
  initialAvatarPreset,
  initialAvatarPath,
  initialSignedAvatarUrl,
  onClose,
  onSaved,
}: EditProfileModalProps) {
  const { isDark, colors, brand } = useTheme();
  const reducedMotion = useAppReducedMotion();

  const [prevVisible, setPrevVisible] = useState(visible);
  const [bio, setBio] = useState(initialBio ?? '');
  const [selectedPreset, setSelectedPreset] = useState<AvatarPresetId | null>(
    isValidAvatarPreset(initialAvatarPreset) ? initialAvatarPreset : null
  );
  const [newAvatar, setNewAvatar] = useState<SelectedAvatarAsset | null>(null);
  const [removeCustomAvatar, setRemoveCustomAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setBio(initialBio ?? '');
      setSelectedPreset(
        isValidAvatarPreset(initialAvatarPreset) ? initialAvatarPreset : null
      );
      setNewAvatar(null);
      setRemoveCustomAvatar(false);
      setAvatarError(null);
      setSaveError(null);
    }
  }

  const hasCustomAvatar = Boolean(
    newAvatar || (initialAvatarPath && !removeCustomAvatar && !selectedPreset)
  );
  const previewAvatarUrl = newAvatar
    ? newAvatar.uri
    : removeCustomAvatar || selectedPreset
      ? null
      : initialSignedAvatarUrl;

  const handleClose = () => {
    if (savingRef.current || saving) return;
    onClose();
  };

  const handlePickPhoto = async () => {
    if (savingRef.current || saving) return;
    setAvatarError(null);
    setSaveError(null);

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const asset = result.assets[0];
      if (!asset?.uri) return;

      const webFile =
        typeof File !== 'undefined' &&
        'file' in asset &&
        asset.file instanceof File
          ? asset.file
          : null;
      const candidateSize = webFile?.size ?? asset.fileSize ?? null;
      const candidateMime = webFile?.type || asset.mimeType || null;
      const candidateName = webFile?.name ?? asset.fileName ?? null;

      const validation = validateAvatarCandidate({
        uri: asset.uri,
        mimeType: candidateMime,
        fileName: candidateName,
        fileSize: candidateSize,
      });

      if (!validation.ok) {
        setAvatarError(validation.error);
        return;
      }

      setNewAvatar({
        uri: asset.uri,
        mimeType: validation.mimeType,
        extension: validation.extension,
        fileName: candidateName || `avatar.${validation.extension}`,
        fileSize: candidateSize,
        webFile,
      });
      setSelectedPreset(null);
      setRemoveCustomAvatar(false);
    } catch {
      setAvatarError(
        'Não foi possível abrir o seletor de imagem. Tente novamente.'
      );
    }
  };

  const handleSelectPreset = (presetId: AvatarPresetId) => {
    if (savingRef.current || saving) return;
    setAvatarError(null);
    setNewAvatar(null);
    setSelectedPreset(presetId);
    setRemoveCustomAvatar(true);
  };

  const handleRemoveCustomPhoto = () => {
    if (savingRef.current || saving) return;
    setAvatarError(null);
    setNewAvatar(null);
    setRemoveCustomAvatar(true);
  };

  const handleSave = async () => {
    if (savingRef.current || saving) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError(null);

    try {
      const res = await updateUserProfileDetails({
        userId,
        bio,
        avatarPreset: newAvatar ? null : selectedPreset,
        currentAvatarUrl: initialAvatarPath,
        newAvatar,
        removeCustomAvatar,
      });

      if (!res.ok) {
        setSaveError(
          res.error ?? 'Não foi possível salvar seu perfil. Tente novamente.'
        );
        return;
      }

      onSaved();
    } catch {
      setSaveError(
        'Não foi possível salvar seu perfil. Verifique sua conexão e tente novamente.'
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reducedMotion ? 'none' : 'fade'}
      onRequestClose={handleClose}
    >
      <View className="flex-1 items-center justify-center bg-brand-navy/60 px-4 py-6">
        <FadeInView
          animateOnMount={visible}
          offsetY={10}
          containerClassName="w-full max-w-md max-h-[90%]"
        >
          <View
            accessibilityViewIsModal
            testID="edit-profile-modal"
            className="w-full gap-4 overflow-hidden rounded-card border border-border bg-surface p-5"
          >
            {/* Cabeçalho */}
            <View className="flex-row items-center justify-between gap-2">
              <Text
                accessibilityRole="header"
                className="font-headline text-headline-md text-text-primary"
              >
                Editar perfil
              </Text>
              <Pressable
                onPress={handleClose}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel="Fechar edição de perfil"
                testID="edit-profile-close-button"
                className="min-h-[44px] min-w-[44px] items-center justify-center rounded-pill hover:bg-surface-elevated"
              >
                <X size={20} color={colors.textPrimary} strokeWidth={2} />
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerClassName="gap-4 pb-1"
            >
              {/* Preview e upload de foto */}
              <View className="flex-row items-center gap-4">
                <ProfileAvatar
                  nome={nome}
                  avatarUrl={previewAvatarUrl}
                  avatarPreset={newAvatar ? null : selectedPreset}
                  size="xl"
                  testID="edit-profile-preview-avatar"
                />

                <View className="min-w-0 flex-1 gap-2">
                  <View className="flex-row flex-wrap items-center gap-2">
                    <Pressable
                      onPress={() => void handlePickPhoto()}
                      disabled={saving}
                      accessibilityRole="button"
                      accessibilityLabel="Enviar foto de perfil"
                      testID="edit-profile-upload-button"
                      className="min-h-[44px] flex-row items-center gap-2 rounded-pill border border-border bg-surface-elevated px-4 py-2 hover:border-tab-active/50"
                    >
                      <Upload
                        size={16}
                        color={colors.textPrimary}
                        strokeWidth={2}
                      />
                      <Text className="font-body-medium text-label-sm text-text-primary">
                        {hasCustomAvatar ? 'Trocar foto' : 'Enviar foto'}
                      </Text>
                    </Pressable>

                    {hasCustomAvatar ? (
                      <Pressable
                        onPress={handleRemoveCustomPhoto}
                        disabled={saving}
                        accessibilityRole="button"
                        accessibilityLabel="Remover foto própria"
                        testID="edit-profile-remove-photo-button"
                        className="min-h-[44px] min-w-[44px] items-center justify-center rounded-pill border border-border bg-surface hover:border-error/60"
                      >
                        <Trash2 size={16} color={colors.error} strokeWidth={2} />
                      </Pressable>
                    ) : null}
                  </View>

                  <Text className="font-body text-label-sm text-text-secondary">
                    {formatAvatarLimitPtBr()}
                  </Text>
                </View>
              </View>

              {avatarError ? (
                <View
                  accessibilityRole="alert"
                  testID="edit-profile-avatar-error"
                  className="flex-row items-start gap-2 rounded-card border border-error bg-error/10 px-3 py-2"
                >
                  <AlertCircle size={16} color={colors.error} strokeWidth={2} />
                  <Text className="flex-1 font-body-medium text-label-sm text-error">
                    {avatarError}
                  </Text>
                </View>
              ) : null}

              {/* Presets SVG locais */}
              <View className="gap-2">
                <Text className="font-body-medium text-label-sm text-text-secondary">
                  Ou escolha um avatar pronto
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {AVATAR_PRESETS.map((preset) => {
                    const isSelected =
                      !newAvatar && selectedPreset === preset.id;
                    return (
                      <Pressable
                        key={preset.id}
                        onPress={() => handleSelectPreset(preset.id)}
                        disabled={saving}
                        accessibilityRole="button"
                        accessibilityLabel={`Escolher avatar ${preset.label}`}
                        accessibilityState={{ selected: isSelected }}
                        aria-pressed={isSelected}
                        testID={`edit-profile-preset-${preset.id}`}
                        className={`min-h-[44px] items-center gap-1 rounded-card border p-2 ${
                          isSelected
                            ? 'border-2 border-tab-active bg-surface-elevated'
                            : 'border-border bg-background hover:border-tab-active/50'
                        }`}
                        style={{ width: '22.5%', minWidth: 68 }}
                      >
                        <View className="h-11 w-11 overflow-hidden rounded-pill border border-border">
                          <AvatarPresetGlyph presetId={preset.id} size={44} />
                        </View>
                        <Text
                          numberOfLines={1}
                          className="font-body text-label-sm text-text-primary"
                        >
                          {preset.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Campo Bio */}
              <View className="gap-2">
                <View className="flex-row items-center justify-between">
                  <Text className="font-body-medium text-label-sm text-text-secondary">
                    Bio
                  </Text>
                  <Text
                    testID="edit-profile-bio-counter"
                    className="font-body text-label-sm text-text-secondary"
                  >
                    {bio.length}/{PROFILE_BIO_MAX_LENGTH}
                  </Text>
                </View>
                <TextInput
                  value={bio}
                  onChangeText={setBio}
                  placeholder="Conte o que você gosta de ler, ver ou jogar..."
                  placeholderTextColor={colors.textSecondary}
                  multiline
                  numberOfLines={3}
                  maxLength={PROFILE_BIO_MAX_LENGTH}
                  editable={!saving}
                  accessibilityLabel="Bio do perfil"
                  testID="edit-profile-bio-input"
                  className="min-h-[88px] w-full rounded-card border border-border bg-background px-3 py-2 font-body text-body-md text-text-primary"
                  style={{ textAlignVertical: 'top' }}
                />
              </View>

              {saveError ? (
                <View
                  accessibilityRole="alert"
                  testID="edit-profile-save-error"
                  className="flex-row items-start gap-2 rounded-card border border-error bg-error/10 px-3 py-2"
                >
                  <AlertCircle size={16} color={colors.error} strokeWidth={2} />
                  <Text className="flex-1 font-body-medium text-label-sm text-error">
                    {saveError}
                  </Text>
                </View>
              ) : null}
            </ScrollView>

            {/* Ações */}
            <View className="gap-2 pt-1">
              <Pressable
                onPress={() => void handleSave()}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel={
                  saving ? 'Salvando perfil' : 'Salvar perfil'
                }
                accessibilityState={{ disabled: saving, busy: saving }}
                aria-busy={saving}
                testID="edit-profile-save-button"
                className={`min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill px-5 py-3 ${
                  isDark ? 'bg-brand-amber' : 'bg-brand-navy'
                } ${saving ? 'opacity-70' : 'hover:opacity-90'}`}
              >
                {saving ? (
                  <ActivityIndicator
                    size="small"
                    color={isDark ? brand.navy : colors.surface}
                  />
                ) : null}
                <Text
                  className={`font-body-medium text-label-md ${
                    isDark ? 'text-brand-navy' : 'text-status-on-dark'
                  }`}
                >
                  {saving ? 'Salvando...' : 'Salvar alterações'}
                </Text>
              </Pressable>

              <Pressable
                onPress={handleClose}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel="Cancelar edição"
                testID="edit-profile-cancel-button"
                className="min-h-[44px] w-full items-center justify-center rounded-pill border border-border bg-surface-elevated px-5 py-3 hover:opacity-90"
              >
                <Text className="font-body-medium text-label-md text-text-primary">
                  Cancelar
                </Text>
              </Pressable>
            </View>
          </View>
        </FadeInView>
      </View>
    </Modal>
  );
}
