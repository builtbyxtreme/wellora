import {
  withSpring,
  withTiming,
  withRepeat,
  withSequence,
  Easing,
} from 'react-native-reanimated';

// ─── Spring Presets ──────────────────────────────────────────────────────────

export const SPRING = {
  gentle: { damping: 20, stiffness: 150, mass: 0.8 },
  bouncy: { damping: 12, stiffness: 200, mass: 0.7 },
  snappy: { damping: 28, stiffness: 300, mass: 0.6 },
  slow:   { damping: 25, stiffness: 80,  mass: 1.2 },
};

export const springGently = (toValue: number) =>
  withSpring(toValue, SPRING.gentle);

export const springBouncy = (toValue: number) =>
  withSpring(toValue, SPRING.bouncy);

export const springSnappy = (toValue: number) =>
  withSpring(toValue, SPRING.snappy);

// ─── Fade ────────────────────────────────────────────────────────────────────

export const fadeIn = (duration = 300) =>
  withTiming(1, { duration, easing: Easing.out(Easing.cubic) });

export const fadeOut = (duration = 200) =>
  withTiming(0, { duration, easing: Easing.in(Easing.cubic) });

// ─── Pulse (for badges, notifications, live indicators) ──────────────────────

export const pulse = () =>
  withRepeat(
    withSequence(
      withTiming(1.12, { duration: 800 }),
      withTiming(1.0,  { duration: 800 }),
    ),
    -1,
    false,
  );

// ─── Float (for Nori avatar, empty-state illustrations) ──────────────────────

export const float = () =>
  withRepeat(
    withSequence(
      withTiming(-8, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
      withTiming( 0, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
    ),
    -1,
    true,
  );

// ─── Skeleton Shimmer ─────────────────────────────────────────────────────────

export const shimmerTranslate = (width: number) =>
  withRepeat(
    withTiming(width, { duration: 1400, easing: Easing.linear }),
    -1,
    false,
  );

// ─── Scale Press (tap feedback) ───────────────────────────────────────────────

export const pressIn  = () => withSpring(0.95, SPRING.snappy);
export const pressOut = () => withSpring(1.0,  SPRING.bouncy);

// ─── Shake (validation errors) ───────────────────────────────────────────────

export const shake = () =>
  withSequence(
    withTiming(-8,  { duration: 60 }),
    withTiming( 8,  { duration: 60 }),
    withTiming(-6,  { duration: 60 }),
    withTiming( 6,  { duration: 60 }),
    withTiming( 0,  { duration: 60 }),
  );

// ─── Slide Up / Down ─────────────────────────────────────────────────────────

export const slideUp = (distance = 24, duration = 320) =>
  withTiming(0, { duration, easing: Easing.out(Easing.cubic) });

export const slideDown = (distance = 24, duration = 240) =>
  withTiming(distance, { duration, easing: Easing.in(Easing.cubic) });
