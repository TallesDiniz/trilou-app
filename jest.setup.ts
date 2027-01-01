jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual('react-native-safe-area-context');
  return {
    ...actual,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual(
    '@react-native-async-storage/async-storage/jest/async-storage-mock'
  )
);

jest.mock('expo-web-browser', () => ({
  maybeCompleteAuthSession: jest.fn(() => ({ type: 'failed' })),
  openAuthSessionAsync: jest.fn(async () => ({ type: 'cancel' })),
}));

jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(async () => ({
    canceled: true,
    assets: null,
  })),
}));

// Nota: o mock de Animated.View usa View de react-native e NÃO detecta
// descartes silenciosos de `className` pelo NativeWind v4.
// Em código de produção, `Animated.View` nunca deve receber `className` direto.
jest.mock('react-native-reanimated', () => {
  const React = jest.requireActual('react');
  const { View, Text, ScrollView, Image, Pressable } =
    jest.requireActual('react-native');

  const createAnimatedComponent = <P extends object>(
    Component: React.ComponentType<P>
  ) => {
    const AnimatedComponent = React.forwardRef((props: P, ref: unknown) =>
      React.createElement(Component, { ...props, ref })
    );
    AnimatedComponent.displayName = `Animated(${Component.displayName ?? Component.name ?? 'Component'})`;
    return AnimatedComponent;
  };

  return {
    __esModule: true,
    default: {
      View,
      Text,
      ScrollView,
      Image,
      Pressable,
      createAnimatedComponent,
    },
    View,
    Text,
    ScrollView,
    Image,
    Pressable,
    createAnimatedComponent,
    Easing: {
      ease: (t: number) => t,
      cubic: (t: number) => t,
      linear: (t: number) => t,
      sin: (t: number) => t,
      bezier: () => (t: number) => t,
      out: (fn: (t: number) => number) => fn,
      in: (fn: (t: number) => number) => fn,
      inOut: (fn: (t: number) => number) => fn,
    },
    useReducedMotion: jest.fn(() => false),
    useSharedValue: (initial: unknown) => {
      const ref = React.useRef(null);
      if (ref.current === null) {
        const box = {
          value: initial,
          get: () => box.value,
          set: (next: unknown) => {
            box.value =
              typeof next === 'function' ? next(box.value) : next;
          },
        };
        ref.current = box;
      }
      return ref.current;
    },
    useAnimatedStyle: (updater: () => Record<string, unknown>) => updater(),
    withTiming: jest.fn((toValue: number) => toValue),
    withSpring: jest.fn((toValue: number) => toValue),
    withDelay: jest.fn((_delay: number, animation: number) => animation),
    withRepeat: jest.fn((animation: number) => animation),
    withSequence: jest.fn(
      (...animations: number[]) => animations[animations.length - 1]
    ),
    cancelAnimation: jest.fn(),
  };
});
