import { Dimensions, Platform, PixelRatio, StatusBar } from 'react-native';

const { width: W, height: H } = Dimensions.get('window');

// Base design width (iPhone 15 Pro = 393px)
const BASE_W = 393;

// Scale a size proportionally to screen width
export const rs = (size: number) => (W / BASE_W) * size;

// Responsive font size (also scales with system font setting)
export const rf = (size: number) => {
  const scaled = rs(size);
  return Math.round(PixelRatio.roundToNearestPixel(scaled));
};

// Relative Width (%)
export const rw = (percent: number) => (W * percent) / 100;

// Relative Height (%)
export const rh = (percent: number) => (H * percent) / 100;

// Screen dimensions
export const SCREEN_W = W;
export const SCREEN_H = H;

// Safe content width (16px margin each side)
export const CONTENT_W = W - 32;

// Is tablet
export const IS_TABLET = W >= 768;

// Is iOS
export const IS_IOS = Platform.OS === 'ios';

// Card width for 2-column layouts
export const CARD_W_2 = (W - 48) / 2;

// Card width for 3-column layouts
export const CARD_W_3 = (W - 56) / 3;

// --- Legacy Support & Design System Tokens ---

export const isAndroid = Platform.OS === 'android';
export const isSmallPhone = H < 700;
export const isXLPhone = H >= 900;

export const ANDROID_STATUS_BAR = isAndroid ? (StatusBar.currentHeight ?? 24) : 0;

export const SPACING = {
  xs:  rs(4),
  sm:  rs(8),
  md:  rs(16),
  lg:  rs(24),
  xl:  rs(32),
  xxl: rs(48),
};

export const ICON = {
  xs:  rs(14),
  sm:  rs(18),
  md:  rs(22),
  lg:  rs(28),
  xl:  rs(36),
  xxl: rs(48),
};

export const RADIUS = {
  sm:  rs(8),
  md:  rs(14),
  lg:  rs(20),
  xl:  rs(28),
  full: 9999,
};

export const FONT = {
  xs:      rf(10),
  sm:      rf(12),
  md:      rf(14),
  lg:      rf(16),
  xl:      rf(18),
  xxl:     rf(22),
  h3:      rf(24),
  h2:      rf(28),
  h1:      rf(34),
  hero:    rf(42),
  display: rf(38),
};

export const TAB_BAR_HEIGHT = rs(60);
export const heroTopPadding = isSmallPhone ? rs(24) : isXLPhone ? rs(56) : rs(40);
export const cardPadding = isSmallPhone ? rs(14) : rs(18);
export const btnHeight = isSmallPhone ? rs(48) : rs(54);
