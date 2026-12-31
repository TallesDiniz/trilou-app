import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  View,
} from 'react-native';
import { AlertCircle, AlertTriangle } from 'lucide-react-native';

import { FadeInView } from '@/components/MotionPrimitives';
import type { DeleteJourneyScope } from '@/lib/journey';
import { useAppReducedMotion } from '@/lib/motion';
import { useTheme } from '@/lib/theme';

export interface DeleteItemModalProps {
  readonly visible: boolean;
  readonly titulo: string;
  readonly cyclesCount: number;
  readonly deletingScope: DeleteJourneyScope | null;
  readonly errorMessage: string | null;
  readonly onCancel: () => void;
  readonly onConfirm: (scope: DeleteJourneyScope) => void;
}

/**
 * Modal de confirmação explícita para excluir item ou ciclo da biblioteca.
 * Quando há apenas 1 jornada para a obra, exclui o item inteiro (e capa própria).
 * Quando há múltiplos ciclos, permite escolher entre excluir apenas o ciclo atual
 * ou a obra inteira.
 */
export function DeleteItemModal({
  visible,
  titulo,
  cyclesCount,
  deletingScope,
  errorMessage,
  onCancel,
  onConfirm,
}: DeleteItemModalProps) {
  const { isDark, colors, brand } = useTheme();
  const reducedMotion = useAppReducedMotion();

  const hasMultipleCycles = cyclesCount > 1;
  const isBusy = deletingScope !== null;

  const handleClose = () => {
    if (isBusy) return;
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
            testID="delete-item-modal"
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
                {hasMultipleCycles
                  ? 'Excluir ciclo ou obra inteira?'
                  : 'Excluir da biblioteca?'}
              </Text>
              <Text className="font-body text-body-sm text-text-secondary">
                {hasMultipleCycles
                  ? `"${titulo}" possui ${cyclesCount} ciclos registrados. Escolha se deseja remover apenas este ciclo ou apagar a obra inteira com todo o histórico.`
                  : `Esta ação não pode ser desfeita. "${titulo}", seus registros de progresso, nota, resenha e capa própria serão removidos.`}
              </Text>
            </View>

            {errorMessage ? (
              <View
                accessibilityRole="alert"
                testID="delete-item-error"
                className="flex-row items-start gap-2 rounded-card border border-error bg-error/10 px-3 py-2"
              >
                <AlertCircle size={18} color={colors.error} strokeWidth={2} />
                <Text className="flex-1 font-body-medium text-body-sm text-error">
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            <View className="gap-3 pt-1">
              {hasMultipleCycles ? (
                <>
                  <Pressable
                    onPress={() => onConfirm('cycle')}
                    disabled={isBusy}
                    accessibilityRole="button"
                    accessibilityLabel={
                      deletingScope === 'cycle'
                        ? 'Excluindo apenas este ciclo'
                        : 'Excluir apenas este ciclo'
                    }
                    accessibilityState={{
                      disabled: isBusy,
                      busy: deletingScope === 'cycle',
                    }}
                    aria-busy={deletingScope === 'cycle'}
                    testID="delete-item-cycle-button"
                    className={`min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill border border-error bg-surface px-5 py-3 ${
                      isBusy ? 'opacity-50' : 'hover:bg-error/10'
                    }`}
                  >
                    {deletingScope === 'cycle' ? (
                      <ActivityIndicator size="small" color={colors.error} />
                    ) : null}
                    <Text className="font-body-medium text-label-md text-error">
                      {deletingScope === 'cycle'
                        ? 'Excluindo ciclo...'
                        : 'Excluir apenas este ciclo'}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => onConfirm('item')}
                    disabled={isBusy}
                    accessibilityRole="button"
                    accessibilityLabel={
                      deletingScope === 'item'
                        ? 'Excluindo obra inteira'
                        : `Excluir obra inteira (${cyclesCount} ciclos)`
                    }
                    accessibilityState={{
                      disabled: isBusy,
                      busy: deletingScope === 'item',
                    }}
                    aria-busy={deletingScope === 'item'}
                    testID="delete-item-whole-button"
                    className={`min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill bg-error px-5 py-3 ${
                      isBusy ? 'opacity-50' : 'hover:opacity-90'
                    }`}
                  >
                    {deletingScope === 'item' ? (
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
                      {deletingScope === 'item'
                        ? 'Excluindo obra...'
                        : `Excluir obra inteira (${cyclesCount} ciclos)`}
                    </Text>
                  </Pressable>
                </>
              ) : (
                <Pressable
                  onPress={() => onConfirm('item')}
                  disabled={isBusy}
                  accessibilityRole="button"
                  accessibilityLabel={
                    deletingScope === 'item' ? 'Excluindo obra' : 'Excluir obra'
                  }
                  accessibilityState={{
                    disabled: isBusy,
                    busy: deletingScope === 'item',
                  }}
                  aria-busy={deletingScope === 'item'}
                  testID="delete-item-whole-button"
                  className={`min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill bg-error px-5 py-3 ${
                    isBusy ? 'opacity-50' : 'hover:opacity-90'
                  }`}
                >
                  {deletingScope === 'item' ? (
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
                    {deletingScope === 'item'
                      ? 'Excluindo obra...'
                      : 'Excluir obra'}
                  </Text>
                </Pressable>
              )}

              <Pressable
                onPress={handleClose}
                disabled={isBusy}
                accessibilityRole="button"
                accessibilityLabel="Cancelar exclusão"
                testID="delete-item-cancel-button"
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
