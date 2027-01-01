import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { AnnualGoalCard } from '@/components/AnnualGoalCard';
import { BadgeShowcase } from '@/components/BadgeShowcase';
import { QuickOnboardingCard } from '@/components/QuickOnboardingCard';
import { annualGoalSchema } from '@/lib/annual-goal';
import {
  computeUserBadges,
  countAnnualCompletedWorks,
  extractCompletionYear,
  type BadgeSourceEntry,
} from '@/lib/badges';
import { ThemeProvider } from '@/lib/theme';

describe('lib/badges — cálculo puro, fronteiras, ciclos, virada de ano e status', () => {
  it('retorna 0 desbloqueadas e saída determinística para lista vazia', () => {
    const a = computeUserBadges([], 2027);
    const b = computeUserBadges([], 2027);
    expect(a).toEqual(b);
    expect(a.unlockedCount).toBe(0);
    expect(a.totalCount).toBe(6);
    expect(a.badges.every((badge) => badge.tier === 0 && !badge.unlocked)).toBe(
      true
    );
  });

  it('respeita fronteiras exatas de Leitor de Fôlego (99 -> 100 -> 500 -> 700 -> 1000 páginas)', () => {
    const mkBook = (id: string, pages: number): BadgeSourceEntry => ({
      itemId: id,
      tipo: 'livro',
      status: 'concluido',
      total: pages,
      unidade: 'paginas',
      fim: '2027-01-15',
      fimPrecisao: 'dia',
    });

    const b99 = computeUserBadges([mkBook('b1', 99)], 2027).badges.find(
      (b) => b.id === 'leitor_folego'
    )!;
    expect(b99.tier).toBe(0);
    expect(b99.nextThreshold).toBe(100);
    expect(b99.progressPercent).toBe(99);

    const b100 = computeUserBadges([mkBook('b1', 100)], 2027).badges.find(
      (b) => b.id === 'leitor_folego'
    )!;
    expect(b100.tier).toBe(1);
    expect(b100.tierLabel).toBe('Bronze');
    expect(b100.nextThreshold).toBe(500);

    const b500 = computeUserBadges([mkBook('b1', 500)], 2027).badges.find(
      (b) => b.id === 'leitor_folego'
    )!;
    expect(b500.tier).toBe(2);
    expect(b500.tierLabel).toBe('Prata');
    expect(b500.nextThreshold).toBe(700);

    const b700 = computeUserBadges([mkBook('b1', 700)], 2027).badges.find(
      (b) => b.id === 'leitor_folego'
    )!;
    expect(b700.tier).toBe(3);
    expect(b700.tierLabel).toBe('Ouro');
    expect(b700.nextThreshold).toBe(1000);

    const b1000 = computeUserBadges([mkBook('b1', 1000)], 2027).badges.find(
      (b) => b.id === 'leitor_folego'
    )!;
    expect(b1000.tier).toBe(4);
    expect(b1000.tierLabel).toBe('Platina');
    expect(b1000.nextThreshold).toBeNull();
    expect(b1000.progressPercent).toBe(100);
  });

  it('deduplica ciclos do mesmo itemId, ignora status não concluídos e respeita fimPrecisao na virada de ano', () => {
    expect(extractCompletionYear('2027-01-01', 'desconhecida')).toBeNull();
    expect(extractCompletionYear('2027-01-01', 'ano')).toBe(2027);
    expect(extractCompletionYear('2026-12-31', 'dia')).toBe(2026);

    const entries: BadgeSourceEntry[] = [
      // Mesmo livro concluído em 2 ciclos em 2027 -> conta apenas 1
      {
        itemId: 'livro-1',
        tipo: 'livro',
        status: 'concluido',
        total: 320,
        unidade: 'paginas',
        fim: '2027-01-01',
        fimPrecisao: 'dia',
      },
      {
        itemId: 'livro-1',
        tipo: 'livro',
        status: 'concluido',
        total: 320,
        unidade: 'paginas',
        fim: '2027-06-10',
        fimPrecisao: 'mes',
      },
      // Livro concluído em 2026-12-31 -> fora da meta anual de 2027, mas conta em Leitor de Fôlego e Explorador
      {
        itemId: 'livro-2026',
        tipo: 'livro',
        status: 'concluido',
        total: 550,
        unidade: 'paginas',
        fim: '2026-12-31',
        fimPrecisao: 'dia',
      },
      // Filme concluído sem data conhecida -> fora da meta anual de 2027, mas conta em Explorador Cultural
      {
        itemId: 'filme-sem-data',
        tipo: 'filme',
        status: 'concluido',
        fim: null,
        fimPrecisao: 'desconhecida',
      },
      // Status não concluídos (desistido, pausado, em_andamento) -> totalmente ignorados
      {
        itemId: 'livro-desistido',
        tipo: 'livro',
        status: 'desistido',
        total: 1200,
        unidade: 'paginas',
        fim: '2027-02-01',
        fimPrecisao: 'dia',
      },
      {
        itemId: 'jogo-pausado',
        tipo: 'jogo',
        status: 'pausado',
        fim: '2027-02-01',
        fimPrecisao: 'dia',
      },
    ];

    expect(countAnnualCompletedWorks(entries, 2027)).toBe(1);
    expect(countAnnualCompletedWorks(entries, 2026)).toBe(1);

    const summary = computeUserBadges(entries, 2027);
    const leitor = summary.badges.find((b) => b.id === 'leitor_folego')!;
    const maratonista = summary.badges.find(
      (b) => b.id === 'maratonista_livros'
    )!;
    const cinefilo = summary.badges.find((b) => b.id === 'cinefilo_ano')!;
    const explorador = summary.badges.find(
      (b) => b.id === 'explorador_cultural'
    )!;

    expect(leitor.currentValue).toBe(550);
    expect(leitor.tier).toBe(2);
    expect(maratonista.currentValue).toBe(1);
    expect(maratonista.tier).toBe(1);
    expect(cinefilo.currentValue).toBe(0);
    expect(cinefilo.tier).toBe(0);
    expect(explorador.currentValue).toBe(2);
    expect(explorador.tier).toBe(1);
  });
});

describe('Componentes da Onda 3.3 — BadgeShowcase, AnnualGoalCard e QuickOnboardingCard', () => {
  it('exibe apenas conquistas desbloqueadas, trata estados vazio/loading/error/hideWhenEmpty e abre/fecha BadgeDetailModal', async () => {
    const emptySummary = computeUserBadges([], 2027);
    const hiddenView = await render(
      <ThemeProvider initialPreference="light">
        <BadgeShowcase
          summary={emptySummary}
          hideWhenEmpty
          testIDPrefix="hidden-badges"
        />
      </ThemeProvider>
    );
    expect(hiddenView.queryByTestId('hidden-badges-section')).toBeNull();
    await hiddenView.unmount();

    const emptyView = await render(
      <ThemeProvider initialPreference="light">
        <BadgeShowcase summary={emptySummary} testIDPrefix="empty-badges" />
      </ThemeProvider>
    );
    expect(emptyView.getByTestId('empty-badges-empty')).toBeTruthy();
    await emptyView.unmount();

    const summary = computeUserBadges(
      [
        {
          itemId: 'b1',
          tipo: 'livro',
          status: 'concluido',
          total: 80,
          unidade: 'paginas',
          fim: '2027-03-01',
          fimPrecisao: 'dia',
        },
      ],
      2027
    );

    const loadingView = await render(
      <ThemeProvider initialPreference="light">
        <BadgeShowcase summary={summary} loading testIDPrefix="load-badges" />
      </ThemeProvider>
    );
    expect(loadingView.getByTestId('load-badges-loading')).toBeTruthy();
    await loadingView.unmount();

    const errorView = await render(
      <ThemeProvider initialPreference="light">
        <BadgeShowcase
          summary={summary}
          error="Sem conexão."
          testIDPrefix="err-badges"
        />
      </ThemeProvider>
    );
    expect(errorView.getByTestId('err-badges-error')).toBeTruthy();
    await errorView.unmount();

    const { getByTestId, queryByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <BadgeShowcase summary={summary} testIDPrefix="test-badges" />
      </ThemeProvider>
    );

    expect(getByTestId('test-badges-section')).toBeTruthy();
    // Conquistas bloqueadas não aparecem na vitrine
    expect(queryByTestId('test-badges-item-leitor_folego')).toBeNull();
    expect(queryByTestId('test-badges-item-explorador_cultural')).toBeNull();
    expect(queryByTestId('badge-detail-modal')).toBeNull();

    // Conquista desbloqueada aparece e abre o modal de evolução
    await fireEvent.press(getByTestId('test-badges-item-maratonista_livros'));
    expect(getByTestId('badge-detail-modal')).toBeTruthy();
    expect(getByTestId('badge-detail-tier').props.children).toBe('Bronze');

    await fireEvent.press(getByTestId('badge-detail-close-button'));
    expect(queryByTestId('badge-detail-modal')).toBeNull();
  });

  it('valida, salva e remove meta anual em AnnualGoalCard', async () => {
    expect(annualGoalSchema.safeParse('0').success).toBe(false);
    expect(annualGoalSchema.safeParse('366').success).toBe(false);
    expect(annualGoalSchema.safeParse('24').success).toBe(true);

    const onSaveGoal = jest.fn(async () => undefined);
    const onClearGoal = jest.fn(async () => undefined);

    const view1 = await render(
      <ThemeProvider initialPreference="dark">
        <AnnualGoalCard
          year={2027}
          completedCount={3}
          goalTarget={null}
          onSaveGoal={onSaveGoal}
          onClearGoal={onClearGoal}
        />
      </ThemeProvider>
    );

    await fireEvent.press(view1.getByTestId('annual-goal-edit-button'));
    await fireEvent.changeText(view1.getByTestId('annual-goal-input'), '0');
    await fireEvent.press(view1.getByTestId('annual-goal-save-button'));
    expect(view1.getByTestId('annual-goal-error')).toBeTruthy();
    expect(onSaveGoal).not.toHaveBeenCalled();

    await fireEvent.changeText(view1.getByTestId('annual-goal-input'), '15');
    await fireEvent.press(view1.getByTestId('annual-goal-save-button'));
    await waitFor(() => {
      expect(onSaveGoal).toHaveBeenCalledWith(15);
    });
    await view1.unmount();

    const view2 = await render(
      <ThemeProvider initialPreference="light">
        <AnnualGoalCard
          year={2027}
          completedCount={3}
          goalTarget={15}
          onSaveGoal={onSaveGoal}
          onClearGoal={onClearGoal}
        />
      </ThemeProvider>
    );

    await fireEvent.press(view2.getByTestId('annual-goal-edit-button'));
    await fireEvent.press(view2.getByTestId('annual-goal-clear-button'));
    await waitFor(() => {
      expect(onClearGoal).toHaveBeenCalledTimes(1);
    });
    await view2.unmount();
  });

  it('dispara ações e dispensa QuickOnboardingCard', async () => {
    const onEditProfile = jest.fn();
    const onAddFirstWork = jest.fn();
    const onDismiss = jest.fn();

    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <QuickOnboardingCard
          hasCustomizedProfile={false}
          hasAnnualGoal={false}
          onEditProfile={onEditProfile}
          onAddFirstWork={onAddFirstWork}
          onDismiss={onDismiss}
        />
      </ThemeProvider>
    );

    await fireEvent.press(getByTestId('quick-onboarding-step-profile'));
    expect(onEditProfile).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByTestId('quick-onboarding-step-add'));
    expect(onAddFirstWork).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByTestId('quick-onboarding-dismiss-button'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
