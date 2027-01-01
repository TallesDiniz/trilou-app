import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Check, Pencil, Target, Trash2 } from 'lucide-react-native';

import { AnimatedProgressBar } from '@/components/MotionPrimitives';
import { annualGoalSchema } from '@/lib/annual-goal';
import { useTheme } from '@/lib/theme';

export interface AnnualGoalCardProps {
  readonly year: number;
  readonly completedCount: number;
  readonly goalTarget: number | null;
  readonly onSaveGoal: (target: number) => Promise<void>;
  readonly onClearGoal: () => Promise<void>;
}

export function AnnualGoalCard({
  year,
  completedCount,
  goalTarget,
  onSaveGoal,
  onClearGoal,
}: AnnualGoalCardProps) {
  const { isDark, colors, brand } = useTheme();
  const [editing, setEditing] = useState(false);
  const [inputValue, setInputValue] = useState(
    goalTarget ? String(goalTarget) : '12'
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const percent =
    goalTarget && goalTarget > 0
      ? Math.min(100, Math.round((completedCount / goalTarget) * 100))
      : 0;
  const reached = Boolean(goalTarget && completedCount >= goalTarget);

  const handleOpenEdit = () => {
    setInputValue(goalTarget ? String(goalTarget) : '12');
    setError(null);
    setEditing(true);
  };

  const handleSave = async () => {
    if (saving) return;
    setError(null);
    const parsed = annualGoalSchema.safeParse(inputValue);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Informe uma meta válida.');
      return;
    }
    setSaving(true);
    try {
      await onSaveGoal(parsed.data);
      setEditing(false);
    } catch {
      setError('Não foi possível salvar sua meta agora. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onClearGoal();
      setEditing(false);
      setError(null);
    } catch {
      setError('Não foi possível remover sua meta agora. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View
      testID="annual-goal-card"
      className="gap-3 rounded-card border border-border bg-surface p-4"
    >
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-2">
          <Target size={18} color={colors.tabActive} strokeWidth={2} />
          <Text className="font-headline-semibold text-title-md text-text-primary">
            Meta de {year}
          </Text>
        </View>

        {!editing ? (
          <Pressable
            onPress={handleOpenEdit}
            accessibilityRole="button"
            accessibilityLabel={
              goalTarget
                ? `Editar meta anual de ${year}`
                : `Definir meta anual de ${year}`
            }
            testID="annual-goal-edit-button"
            className="min-h-[44px] flex-row items-center gap-1.5 rounded-pill border border-border bg-surface-elevated px-3 py-1.5 hover:border-tab-active/50"
          >
            <Pencil size={14} color={colors.textPrimary} strokeWidth={2} />
            <Text className="font-body-medium text-label-sm text-text-primary">
              {goalTarget ? 'Editar meta' : 'Definir meta'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {editing ? (
        <View className="gap-3">
          <Text className="font-body text-body-sm text-text-secondary">
            Quantas obras você quer concluir em {year}? (salvo apenas neste
            dispositivo)
          </Text>
          <View className="flex-row items-center gap-2">
            <TextInput
              value={inputValue}
              onChangeText={(text) => {
                setInputValue(text.replace(/[^0-9]/g, ''));
                if (error) setError(null);
              }}
              keyboardType="number-pad"
              maxLength={3}
              placeholder="Ex.: 12"
              placeholderTextColor={colors.textSecondary}
              editable={!saving}
              accessibilityLabel={`Meta de obras para ${year}`}
              aria-invalid={Boolean(error)}
              testID="annual-goal-input"
              className={`min-h-[44px] flex-1 rounded-card bg-background px-4 py-2 font-body text-body-md text-text-primary ${
                error ? 'border-2 border-error' : 'border border-border'
              }`}
            />
            <Pressable
              onPress={() => void handleSave()}
              disabled={saving}
              accessibilityRole="button"
              accessibilityLabel="Salvar meta anual"
              testID="annual-goal-save-button"
              className={`min-h-[44px] flex-row items-center gap-1.5 rounded-pill px-4 py-2 ${
                isDark ? 'bg-brand-amber' : 'bg-brand-navy'
              }`}
            >
              <Check
                size={15}
                color={isDark ? brand.navy : colors.surface}
                strokeWidth={2.2}
              />
              <Text
                className={`font-body-medium text-label-sm ${
                  isDark ? 'text-brand-navy' : 'text-status-on-dark'
                }`}
              >
                Salvar
              </Text>
            </Pressable>
            {goalTarget ? (
              <Pressable
                onPress={() => void handleClear()}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel="Remover meta anual"
                testID="annual-goal-clear-button"
                className="min-h-[44px] min-w-[44px] items-center justify-center rounded-pill border border-border bg-background hover:border-error/60"
              >
                <Trash2 size={16} color={colors.error} strokeWidth={2} />
              </Pressable>
            ) : null}
          </View>
          {error ? (
            <Text
              accessibilityRole="alert"
              testID="annual-goal-error"
              className="font-body text-label-sm text-error"
            >
              {error}
            </Text>
          ) : null}
          <Pressable
            onPress={() => {
              setEditing(false);
              setError(null);
            }}
            accessibilityRole="button"
            accessibilityLabel="Cancelar edição da meta"
            className="min-h-[44px] self-start justify-center px-1"
          >
            <Text className="font-body-medium text-label-sm text-text-secondary">
              Cancelar
            </Text>
          </Pressable>
        </View>
      ) : goalTarget ? (
        <View testID="annual-goal-progress" className="gap-2">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="font-body-medium text-body-sm text-text-primary">
              {completedCount} de {goalTarget}{' '}
              {goalTarget === 1 ? 'obra concluída' : 'obras concluídas'}
            </Text>
            <Text className="font-body-medium text-label-sm text-tab-active">
              {percent}%
            </Text>
          </View>
          <AnimatedProgressBar percent={percent} />
          <Text className="font-body text-label-sm text-text-secondary">
            {reached
              ? `Meta de ${year} batida! Continue registrando suas jornadas.`
              : `Faltam ${Math.max(0, goalTarget - completedCount)} ${
                  goalTarget - completedCount === 1 ? 'obra' : 'obras'
                } concluídas com data em ${year}.`}
          </Text>
        </View>
      ) : (
        <Text className="font-body text-body-sm text-text-secondary">
          Defina uma meta opcional de obras concluídas para acompanhar seu ritmo
          em {year}.
        </Text>
      )}
    </View>
  );
}
