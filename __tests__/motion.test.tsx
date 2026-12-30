import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import {
  cancelAnimation,
  useReducedMotion,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import {
  AnimatedPressable,
  AnimatedProgressBar,
  FadeInView,
  SkeletonShimmer,
} from '@/components/MotionPrimitives';
import { ReactionBar } from '@/components/ReactionBar';
import { clampProgressPercent } from '@/lib/motion';
import type { ReactionSummary } from '@/lib/social-schemas';
import { ThemeProvider } from '@/lib/theme';

const mockUseReducedMotion = useReducedMotion as jest.MockedFunction<
  typeof useReducedMotion
>;
const mockWithTiming = withTiming as jest.MockedFunction<typeof withTiming>;
const mockWithSpring = withSpring as jest.MockedFunction<typeof withSpring>;
const mockWithRepeat = withRepeat as jest.MockedFunction<typeof withRepeat>;
const mockWithSequence = withSequence as jest.MockedFunction<
  typeof withSequence
>;
const mockCancelAnimation = cancelAnimation as jest.MockedFunction<
  typeof cancelAnimation
>;

function flattenStyle(style: unknown): Record<string, unknown> {
  if (!style) return {};
  if (Array.isArray(style)) {
    return style.reduce<Record<string, unknown>>(
      (acc, item) => ({ ...acc, ...flattenStyle(item) }),
      {}
    );
  }
  if (typeof style === 'object') {
    return style as Record<string, unknown>;
  }
  return {};
}

function makeReactions(
  overrides: Partial<ReactionSummary> = {}
): ReactionSummary {
  return {
    counts: {
      curtir: 1,
      aplaudir: 0,
      surpresa: 0,
      fogo: 0,
      ...overrides.counts,
    },
    myReaction: overrides.myReaction ?? null,
  };
}

describe('clampProgressPercent', () => {
  it('faz clamp para [0, 100] e trata não finitos como 0', () => {
    expect(clampProgressPercent(-10)).toBe(0);
    expect(clampProgressPercent(0)).toBe(0);
    expect(clampProgressPercent(42)).toBe(42);
    expect(clampProgressPercent(150)).toBe(100);
    expect(clampProgressPercent(Number.NaN)).toBe(0);
    expect(clampProgressPercent(Number.POSITIVE_INFINITY)).toBe(0);
    expect(clampProgressPercent(Number.NEGATIVE_INFINITY)).toBe(0);
  });
});

describe('MotionPrimitives e ReactionBar com useReducedMotion() === true', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseReducedMotion.mockReturnValue(true);
  });

  afterEach(() => {
    mockUseReducedMotion.mockReturnValue(false);
  });

  it('AnimatedProgressBar expõe role progressbar/value e atualiza largura sem withTiming', async () => {
    const { getByTestId, rerender } = await render(
      <AnimatedProgressBar percent={35} testID="bar-track" />
    );

    const track = getByTestId('bar-track');
    expect(track.props.accessibilityRole).toBe('progressbar');
    expect(track.props.accessibilityValue).toEqual({
      min: 0,
      max: 100,
      now: 35,
    });
    const fill = track.children[0] as unknown as {
      props: { style: unknown };
    };
    expect(flattenStyle(fill.props.style)).toMatchObject({ width: '35%' });
    expect(mockWithTiming).not.toHaveBeenCalled();

    await rerender(<AnimatedProgressBar percent={80} testID="bar-track" />);
    await rerender(<AnimatedProgressBar percent={80} testID="bar-track" />);
    const updatedTrack = getByTestId('bar-track');
    expect(updatedTrack.props.accessibilityValue).toEqual({
      min: 0,
      max: 100,
      now: 80,
    });
    const updatedFill = updatedTrack.children[0] as unknown as {
      props: { style: unknown };
    };
    expect(flattenStyle(updatedFill.props.style)).toMatchObject({
      width: '80%',
    });
    expect(mockWithTiming).not.toHaveBeenCalled();
  });

  it('SkeletonShimmer fica estático em opacity 1 sem withRepeat/withTiming', async () => {
    const { getByTestId } = await render(
      <SkeletonShimmer testID="skeleton-block" />
    );

    expect(
      flattenStyle(getByTestId('skeleton-block').props.style)
    ).toMatchObject({ opacity: 1 });
    expect(mockWithRepeat).not.toHaveBeenCalled();
    expect(mockWithTiming).not.toHaveBeenCalled();
  });

  it('AnimatedPressable dispara onPress sem chamar withSpring', async () => {
    const onPress = jest.fn();
    const { getByTestId } = await render(
      <AnimatedPressable onPress={onPress} testID="animated-btn">
        <Text>Abrir</Text>
      </AnimatedPressable>
    );

    const button = getByTestId('animated-btn');
    await fireEvent(button, 'pressIn');
    await fireEvent(button, 'pressOut');
    await fireEvent.press(button);

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(mockWithSpring).not.toHaveBeenCalled();
  });

  it('FadeInView (mesmo com animateOnMount) renderiza visível sem withTiming', async () => {
    const { getByTestId, getByText } = await render(
      <FadeInView animateOnMount testID="fade-box">
        <Text>Conteúdo visível</Text>
      </FadeInView>
    );

    expect(getByText('Conteúdo visível')).toBeTruthy();
    expect(flattenStyle(getByTestId('fade-box').props.style)).toMatchObject({
      opacity: 1,
      transform: [{ translateY: 0 }],
    });
    expect(mockWithTiming).not.toHaveBeenCalled();
  });

  it('ReactionBar dispara onToggle sem withSequence/withSpring', async () => {
    const onToggle = jest.fn();
    const { getByTestId, rerender } = await render(
      <ThemeProvider>
        <ReactionBar
          registroId="reg-1"
          reactions={makeReactions({ myReaction: null })}
          onToggle={onToggle}
        />
      </ThemeProvider>
    );

    await fireEvent.press(getByTestId('reaction-btn-reg-1-curtir'));
    expect(onToggle).toHaveBeenCalledWith('reg-1', 'curtir');

    await rerender(
      <ThemeProvider>
        <ReactionBar
          registroId="reg-1"
          reactions={makeReactions({ myReaction: 'curtir' })}
          onToggle={onToggle}
        />
      </ThemeProvider>
    );

    expect(mockWithSequence).not.toHaveBeenCalled();
    expect(mockWithSpring).not.toHaveBeenCalled();
  });
});

describe('MotionPrimitives e ReactionBar com useReducedMotion() === false', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseReducedMotion.mockReturnValue(false);
  });

  afterEach(() => {
    mockUseReducedMotion.mockReturnValue(false);
  });

  it('AnimatedProgressBar pula withTiming no mount e anima apenas ao mudar percent', async () => {
    const { getByTestId, rerender } = await render(
      <AnimatedProgressBar percent={25} testID="bar-track" />
    );

    expect(mockWithTiming).not.toHaveBeenCalled();

    await rerender(<AnimatedProgressBar percent={90} testID="bar-track" />);
    expect(mockWithTiming).toHaveBeenCalledWith(90, expect.any(Object));

    await rerender(<AnimatedProgressBar percent={90} testID="bar-track" />);
    const fill = getByTestId('bar-track').children[0] as unknown as {
      props: { style: unknown };
    };
    expect(flattenStyle(fill.props.style)).toMatchObject({ width: '90%' });
  });

  it('SkeletonShimmer inicia withRepeat + withTiming e cancela no unmount', async () => {
    const { unmount } = await render(
      <SkeletonShimmer testID="skeleton-block" />
    );

    expect(mockWithTiming).toHaveBeenCalledTimes(2);
    expect(mockWithSequence).toHaveBeenCalledTimes(1);
    expect(mockWithRepeat).toHaveBeenCalledWith(expect.anything(), -1, false);

    await unmount();
    expect(mockCancelAnimation).toHaveBeenCalled();
  });

  it('AnimatedPressable chama withSpring em pressIn/pressOut (não quando disabled) e cancela no unmount', async () => {
    const { getByTestId, rerender, unmount } = await render(
      <AnimatedPressable scaleTo={0.96} testID="animated-btn">
        <Text>Toque</Text>
      </AnimatedPressable>
    );

    const button = getByTestId('animated-btn');
    await fireEvent(button, 'pressIn');
    await fireEvent(button, 'pressOut');
    expect(mockWithSpring).toHaveBeenCalledWith(0.96, expect.any(Object));
    expect(mockWithSpring).toHaveBeenCalledWith(1, expect.any(Object));

    mockWithSpring.mockClear();
    await rerender(
      <AnimatedPressable disabled scaleTo={0.96} testID="animated-btn">
        <Text>Desabilitado</Text>
      </AnimatedPressable>
    );
    await fireEvent(getByTestId('animated-btn'), 'pressIn');
    expect(mockWithSpring).not.toHaveBeenCalled();

    mockCancelAnimation.mockClear();
    await unmount();
    expect(mockCancelAnimation).toHaveBeenCalled();
  });

  it('FadeInView mantém SSR visível por padrão e anima apenas quando animateOnMount=true', async () => {
    const defaultView = await render(
      <FadeInView testID="fade-default">
        <Text>SSR visível</Text>
      </FadeInView>
    );
    expect(
      flattenStyle(defaultView.getByTestId('fade-default').props.style)
    ).toMatchObject({ opacity: 1, transform: [{ translateY: 0 }] });
    expect(mockWithTiming).not.toHaveBeenCalled();
    await defaultView.unmount();

    mockCancelAnimation.mockClear();
    const animatedView = await render(
      <FadeInView animateOnMount testID="fade-animated">
        <Text>Animado</Text>
      </FadeInView>
    );
    expect(mockWithTiming).toHaveBeenCalledWith(1, expect.any(Object));
    expect(mockWithTiming).toHaveBeenCalledWith(0, expect.any(Object));

    await animatedView.unmount();
    expect(mockCancelAnimation).toHaveBeenCalled();
  });

  it('ReactionBar faz apenas 1 bounce no clique + atualização, anima troca externa/entre reações e ignora busy', async () => {
    const onToggle = jest.fn();
    const { getByTestId, rerender } = await render(
      <ThemeProvider>
        <ReactionBar
          registroId="reg-2"
          reactions={makeReactions({ myReaction: null })}
          onToggle={onToggle}
        />
      </ThemeProvider>
    );

    // Clique em reação não selecionada + commit de myReaction = mesmo tipo -> 1 bounce único
    await fireEvent.press(getByTestId('reaction-btn-reg-2-fogo'));
    expect(onToggle).toHaveBeenCalledWith('reg-2', 'fogo');
    expect(mockWithSequence).toHaveBeenCalledTimes(1);
    expect(mockWithSpring).toHaveBeenCalledTimes(2);

    mockWithSequence.mockClear();
    mockWithSpring.mockClear();

    await rerender(
      <ThemeProvider>
        <ReactionBar
          registroId="reg-2"
          reactions={makeReactions({ myReaction: 'fogo' })}
          onToggle={onToggle}
        />
      </ThemeProvider>
    );
    expect(mockWithSequence).not.toHaveBeenCalled();
    expect(mockWithSpring).not.toHaveBeenCalled();

    // Troca entre reações diferentes (fogo -> curtir) vinda externamente dispara 1 bounce
    await rerender(
      <ThemeProvider>
        <ReactionBar
          registroId="reg-2"
          reactions={makeReactions({ myReaction: 'curtir' })}
          onToggle={onToggle}
        />
      </ThemeProvider>
    );
    expect(mockWithSequence).toHaveBeenCalledTimes(1);
    expect(mockWithSpring).toHaveBeenCalledTimes(2);

    // Quando busy=true não dispara onToggle nem anima
    onToggle.mockClear();
    mockWithSequence.mockClear();
    mockWithSpring.mockClear();
    await rerender(
      <ThemeProvider>
        <ReactionBar
          registroId="reg-2"
          reactions={makeReactions({ myReaction: 'curtir' })}
          busy
          onToggle={onToggle}
        />
      </ThemeProvider>
    );
    await fireEvent.press(getByTestId('reaction-btn-reg-2-aplaudir'));
    expect(onToggle).not.toHaveBeenCalled();
    expect(mockWithSequence).not.toHaveBeenCalled();
    expect(mockWithSpring).not.toHaveBeenCalled();
  });
});

describe('Mudança dinâmica de useReducedMotion (false -> true)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseReducedMotion.mockReturnValue(false);
  });

  afterEach(() => {
    mockUseReducedMotion.mockReturnValue(false);
  });

  it('cancela animações e volta ao estado estático em todos os componentes', async () => {
    const onToggle = jest.fn();
    const skeleton = await render(<SkeletonShimmer testID="dyn-skeleton" />);
    const bar = await render(
      <AnimatedProgressBar percent={40} testID="dyn-bar" />
    );
    const fade = await render(
      <FadeInView animateOnMount testID="dyn-fade">
        <Text>Conteúdo</Text>
      </FadeInView>
    );
    const pressable = await render(
      <AnimatedPressable scaleTo={0.95} testID="dyn-btn">
        <Text>Botão</Text>
      </AnimatedPressable>
    );
    const reactions = await render(
      <ThemeProvider>
        <ReactionBar
          registroId="reg-dyn"
          reactions={makeReactions({ myReaction: null })}
          onToggle={onToggle}
        />
      </ThemeProvider>
    );

    await fireEvent(pressable.getByTestId('dyn-btn'), 'pressIn');
    await fireEvent.press(reactions.getByTestId('reaction-btn-reg-dyn-curtir'));

    mockCancelAnimation.mockClear();
    mockWithTiming.mockClear();
    mockWithSpring.mockClear();
    mockWithRepeat.mockClear();
    mockWithSequence.mockClear();
    mockUseReducedMotion.mockReturnValue(true);

    await skeleton.rerender(<SkeletonShimmer testID="dyn-skeleton" />);
    await bar.rerender(<AnimatedProgressBar percent={75} testID="dyn-bar" />);
    await fade.rerender(
      <FadeInView animateOnMount testID="dyn-fade">
        <Text>Conteúdo</Text>
      </FadeInView>
    );
    await pressable.rerender(
      <AnimatedPressable scaleTo={0.95} testID="dyn-btn">
        <Text>Botão</Text>
      </AnimatedPressable>
    );
    await reactions.rerender(
      <ThemeProvider>
        <ReactionBar
          registroId="reg-dyn"
          reactions={makeReactions({ myReaction: 'curtir' })}
          onToggle={onToggle}
        />
      </ThemeProvider>
    );

    expect(mockCancelAnimation).toHaveBeenCalled();
    expect(mockWithTiming).not.toHaveBeenCalled();
    expect(mockWithRepeat).not.toHaveBeenCalled();
    expect(mockWithSequence).not.toHaveBeenCalled();
    expect(mockWithSpring).not.toHaveBeenCalled();

    // Segundo render reflete valores finais nos shared values após commit dos efeitos
    await skeleton.rerender(<SkeletonShimmer testID="dyn-skeleton" />);
    await bar.rerender(<AnimatedProgressBar percent={75} testID="dyn-bar" />);
    await fade.rerender(
      <FadeInView animateOnMount testID="dyn-fade">
        <Text>Conteúdo</Text>
      </FadeInView>
    );

    expect(
      flattenStyle(skeleton.getByTestId('dyn-skeleton').props.style)
    ).toMatchObject({ opacity: 1 });
    const barFill = bar.getByTestId('dyn-bar').children[0] as unknown as {
      props: { style: unknown };
    };
    expect(flattenStyle(barFill.props.style)).toMatchObject({ width: '75%' });
    expect(
      flattenStyle(fade.getByTestId('dyn-fade').props.style)
    ).toMatchObject({ opacity: 1, transform: [{ translateY: 0 }] });
  });
});
