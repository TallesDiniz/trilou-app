import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { ChevronDown, X } from 'lucide-react-native';

import { StatusIcon } from '@/components/StatusIcon';
import {
  ITEM_TIPOS,
  LIBRARY_PERIOD_OPTIONS,
  hasActiveLibraryFilters,
  type ItemTipo,
  type LibraryFilters,
  type LibraryPeriod,
} from '@/lib/library-schemas';
import { useTheme } from '@/lib/theme';
import { STATUS_LIST, STATUS_TOKENS, type StatusKey } from '@/lib/theme-tokens';

export interface LibraryFiltersBarProps {
  readonly filters: LibraryFilters;
  readonly onChange: (next: LibraryFilters) => void;
  readonly onReset: () => void;
  readonly disabled?: boolean;
}

type OpenMenu = 'status' | 'periodo' | null;

export function LibraryFiltersBar({
  filters,
  onChange,
  onReset,
  disabled = false,
}: LibraryFiltersBarProps) {
  const { isDark, colors } = useTheme();
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);

  const activeChipClass = isDark
    ? 'bg-brand-amber border-brand-amber'
    : 'bg-brand-navy border-brand-navy';
  const activeChipTextClass = isDark
    ? 'text-brand-navy'
    : 'text-dark-text-primary';

  const statusLabel =
    filters.status === 'todos'
      ? 'Status: Todos'
      : `Status: ${STATUS_TOKENS[filters.status].label}`;

  const periodOption = LIBRARY_PERIOD_OPTIONS.find(
    (opt) => opt.key === filters.periodo
  );
  const periodLabel =
    filters.periodo === 'todos'
      ? 'Período: Todos'
      : `Período: ${periodOption?.label ?? 'Todos'}`;

  const handleSelectTipo = (tipo: 'todos' | ItemTipo) => {
    onChange({ ...filters, tipo });
  };

  const handleSelectStatus = (status: 'todos' | StatusKey) => {
    onChange({ ...filters, status });
    setOpenMenu(null);
  };

  const handleSelectPeriod = (periodo: LibraryPeriod) => {
    onChange({ ...filters, periodo });
    setOpenMenu(null);
  };

  const showReset = hasActiveLibraryFilters(filters);

  return (
    <View className="gap-3">
      {/* Chips horizontais de Tipo */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="flex-row items-center gap-2"
      >
        <Pressable
          onPress={() => handleSelectTipo('todos')}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityState={{ selected: filters.tipo === 'todos', disabled }}
          aria-pressed={filters.tipo === 'todos'}
          testID="filter-tipo-todos"
          className={`min-h-[44px] items-center justify-center rounded-pill border px-4 py-2 ${
            filters.tipo === 'todos'
              ? `${activeChipClass} hover:opacity-90`
              : 'border-border bg-surface hover:border-tab-active/50'
          }`}
        >
          <Text
            className={`font-body-medium text-label-md ${
              filters.tipo === 'todos'
                ? activeChipTextClass
                : 'text-text-primary'
            }`}
          >
            Todos
          </Text>
        </Pressable>

        {ITEM_TIPOS.map((item) => {
          const selected = filters.tipo === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => handleSelectTipo(item.key)}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled }}
              aria-pressed={selected}
              testID={`filter-tipo-${item.key}`}
              className={`min-h-[44px] items-center justify-center rounded-pill border px-4 py-2 ${
                selected
                  ? `${activeChipClass} hover:opacity-90`
                  : 'border-border bg-surface hover:border-tab-active/50'
              }`}
            >
              <Text
                className={`font-body-medium text-label-md ${
                  selected ? activeChipTextClass : 'text-text-primary'
                }`}
              >
                {item.pluralLabel}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Pílulas de Status e Período (+ Limpar quando houver filtro ativo) */}
      <View className="flex-row flex-wrap items-center gap-2">
        <Pressable
          onPress={() =>
            setOpenMenu((prev) => (prev === 'status' ? null : 'status'))
          }
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={`Filtrar por status. Atual: ${statusLabel}`}
          accessibilityState={{
            expanded: openMenu === 'status',
            disabled,
          }}
          aria-expanded={openMenu === 'status'}
          testID="filter-status-trigger"
          className={`min-h-[44px] flex-row items-center gap-2 rounded-pill border bg-surface-elevated px-4 py-2 hover:border-tab-active/50 ${
            filters.status !== 'todos' || openMenu === 'status'
              ? 'border-tab-active'
              : 'border-border'
          }`}
        >
          <Text className="font-body-medium text-label-sm text-text-primary">
            {statusLabel}
          </Text>
          <ChevronDown
            size={16}
            color={
              filters.status !== 'todos'
                ? colors.tabActive
                : colors.textSecondary
            }
            strokeWidth={2}
          />
        </Pressable>

        <Pressable
          onPress={() =>
            setOpenMenu((prev) => (prev === 'periodo' ? null : 'periodo'))
          }
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={`Filtrar por período. Atual: ${periodLabel}`}
          accessibilityState={{
            expanded: openMenu === 'periodo',
            disabled,
          }}
          aria-expanded={openMenu === 'periodo'}
          testID="filter-periodo-trigger"
          className={`min-h-[44px] flex-row items-center gap-2 rounded-pill border bg-surface-elevated px-4 py-2 hover:border-tab-active/50 ${
            filters.periodo !== 'todos' || openMenu === 'periodo'
              ? 'border-tab-active'
              : 'border-border'
          }`}
        >
          <Text className="font-body-medium text-label-sm text-text-primary">
            {periodLabel}
          </Text>
          <ChevronDown
            size={16}
            color={
              filters.periodo !== 'todos'
                ? colors.tabActive
                : colors.textSecondary
            }
            strokeWidth={2}
          />
        </Pressable>

        {showReset ? (
          <Pressable
            onPress={() => {
              setOpenMenu(null);
              onReset();
            }}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel="Limpar filtros"
            testID="filter-reset-button"
            className="min-h-[44px] flex-row items-center gap-1 rounded-pill border border-border bg-surface px-3 py-2 hover:border-tab-active/50"
          >
            <X size={14} color={colors.textSecondary} strokeWidth={2} />
            <Text className="font-body-medium text-label-sm text-text-secondary">
              Limpar
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Painel inline de seleção de Status */}
      {openMenu === 'status' ? (
        <View
          testID="filter-status-menu"
          className="flex-row flex-wrap gap-2 rounded-card border border-border bg-surface p-3"
        >
          <Pressable
            onPress={() => handleSelectStatus('todos')}
            accessibilityRole="button"
            accessibilityState={{ selected: filters.status === 'todos' }}
            aria-pressed={filters.status === 'todos'}
            testID="filter-status-option-todos"
            className={`min-h-[44px] items-center justify-center rounded-pill border px-4 py-2 ${
              filters.status === 'todos'
                ? activeChipClass
                : 'border-border bg-surface-elevated'
            }`}
          >
            <Text
              className={`font-body-medium text-label-sm ${
                filters.status === 'todos'
                  ? activeChipTextClass
                  : 'text-text-primary'
              }`}
            >
              Todos os status
            </Text>
          </Pressable>

          {STATUS_LIST.map((st) => {
            const selected = filters.status === st.key;
            return (
              <Pressable
                key={st.key}
                onPress={() => handleSelectStatus(st.key)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                aria-pressed={selected}
                testID={`filter-status-option-${st.key}`}
                className={`min-h-[44px] flex-row items-center justify-center gap-2 rounded-pill px-4 py-2 ${
                  st.bgClassName
                } ${selected ? 'border-2 border-text-primary' : ''}`}
              >
                <StatusIcon name={st.iconName} size={14} color={st.textColor} />
                <Text
                  className={`font-body-medium text-label-sm ${st.textClassName}`}
                >
                  {st.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {/* Painel inline de seleção de Período */}
      {openMenu === 'periodo' ? (
        <View
          testID="filter-periodo-menu"
          className="flex-row flex-wrap gap-2 rounded-card border border-border bg-surface p-3"
        >
          {LIBRARY_PERIOD_OPTIONS.map((opt) => {
            const selected = filters.periodo === opt.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => handleSelectPeriod(opt.key)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                aria-pressed={selected}
                testID={`filter-periodo-option-${opt.key}`}
                className={`min-h-[44px] items-center justify-center rounded-pill border px-4 py-2 ${
                  selected
                    ? activeChipClass
                    : 'border-border bg-surface-elevated'
                }`}
              >
                <Text
                  className={`font-body-medium text-label-sm ${
                    selected ? activeChipTextClass : 'text-text-primary'
                  }`}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
