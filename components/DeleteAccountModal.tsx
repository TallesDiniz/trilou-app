import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AlertCircle, AlertTriangle } from 'lucide-react-native';

import { FadeInView } from '@/components/MotionPrimitives';
import {
  DELETE_ACCOUNT_CONFIRMATION_WORD,
  isDeleteConfirmationValid,
} from '@/lib/journey-schemas';
import { useAppReducedMotion } from '@/lib/motion';
import { useTheme } from '@/lib/theme';

export interface DeleteAccountModalProps {
  readonly visible: boolean;
  readonly deleting: boolean;
  readonly errorMessage: string | null;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}

/**
 * Modal de confirmação destrutiva para exclusão definitiva de conta (LGPD),
 * conforme Stitch PerfilExcluirConta.html.
 */
export function DeleteAccountModal({
  visible,
  deleting,
  errorMessage,
  onCancel,
  onConfirm,
}: DeleteAccountModalProps) {
  const { isDark, colors, brand } = useTheme();
  const reducedMotion = useAppReducedMotion();
  const [confirmationText, setConfirmationText] = useState('');
  const [prevVisible, setPrevVisible] = useState(visible);

  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (!visible) {
      setConfirmationText('');
    }
  }

  const canConfirm = !deleting && isDeleteConfirmationValid(confirmationText);

  const handleClose = () => {
    if (deleting) return;
    setConfirmationText('');
    onCancel();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reducedMotion ? 'none' : 'fade'}
      onRequestClose={handleClose}
    >
      <View className="flex-1 items-center justify-center bg-brand-navy/60 px-4">
        <FadeInView
          animateOnMount={visible}
          offsetY={10}
          containerClassName="w-full max-w-md"
        >
          <View
            accessibilityViewIsModal
            testID="delete-account-modal"
            className="w-full gap-4 rounded-card border border-border bg-surface p-5"
          >
          <View className="items-start gap-3">
            <View className="h-12 w-12 items-center justify-center rounded-pill bg-error/10">
              <AlertTriangle size={24} color={colors.error} strokeWidth={2} />
            </View>
            <Text
              accessibilityRole="header"
              className="font-headline text-headline-md text-text-primary"
            >
              Excluir conta permanentemente?
            </Text>
            <Text className="font-body text-body-sm text-text-secondary">
              Esta ação não pode ser desfeita. Seu perfil, capas, itens,
              jornadas, registros e comentários serão apagados definitivamente
              (LGPD).
            </Text>
          </View>

          {errorMessage ? (
            <View
              accessibilityRole="alert"
              testID="delete-account-error"
              className="flex-row items-start gap-2 rounded-card border border-error bg-error/10 px-3 py-2"
            >
              <AlertCircle size={18} color={colors.error} strokeWidth={2} />
              <Text className="flex-1 font-body-medium text-body-sm text-error">
                {errorMessage}
              </Text>
            </View>
          ) : null}

          <View className="gap-2">
            <Text className="font-body-medium text-label-sm text-text-primary">
              Digite {DELETE_ACCOUNT_CONFIRMATION_WORD} para confirmar
            </Text>
            <TextInput
              value={confirmationText}
              onChangeText={setConfirmationText}
              placeholder={DELETE_ACCOUNT_CONFIRMATION_WORD}
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!deleting}
              accessibilityLabel={`Digite ${DELETE_ACCOUNT_CONFIRMATION_WORD} para confirmar`}
              testID="delete-account-confirm-input"
              className="min-h-[44px] w-full rounded-card border border-border bg-background px-3 py-2 font-body text-body-md text-text-primary"
            />
          </View>

          <View className="gap-3 pt-1">
            <Pressable
              onPress={onConfirm}
              disabled={!canConfirm}
              accessibilityRole="button"
              accessibilityLabel={
                deleting ? 'Excluindo conta' : 'Excluir minha conta'
              }
              accessibilityState={{ disabled: !canConfirm, busy: deleting }}
              aria-busy={deleting}
              testID="delete-account-confirm-button"
              className={`min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill bg-error px-5 py-3 ${
                !canConfirm ? 'opacity-50' : ''
              }`}
            >
              {deleting ? (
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
                {deleting ? 'Excluindo conta...' : 'Excluir minha conta'}
              </Text>
            </Pressable>

            <Pressable
              onPress={handleClose}
              disabled={deleting}
              accessibilityRole="button"
              accessibilityLabel="Cancelar exclusão de conta"
              testID="delete-account-cancel-button"
              className="min-h-[44px] w-full items-center justify-center rounded-pill border border-border bg-surface-elevated px-5 py-3"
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
