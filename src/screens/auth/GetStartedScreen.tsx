/**
 * GetStartedScreen.tsx
 *
 * Landing / splash-to-auth screen shown to unauthenticated users.
 * Handles all screen sizes via the responsive utility suite.
 */

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import Svg, { Circle, Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';

import { useTheme } from '../../theme/ThemeContext';
import {
  rs,
  FONT,
  ICON,
  SPACING,
  RADIUS,
  isSmallPhone,
  isXLPhone,
  btnHeight,
} from '../../utils/responsive';

// ─── Types ────────────────────────────────────────────────────────────────────

type IconLib = 'Ionicons' | 'MaterialIcons';

interface Feature {
  icon: string;
  lib: IconLib;
  iconBg: string;
  title: string;
  sub: string;
}

// ─── Feature icon renderer ─────────────────────────────────────────────────────

function FeatureIcon({ lib, icon, size, color }: { lib: IconLib; icon: string; size: number; color: string }) {
  if (lib === 'MaterialIcons') {
    return <MaterialIcons name={icon as any} size={size} color={color} />;
  }
  return <Ionicons name={icon as any} size={size} color={color} />;
}

// ─── Google SVG icon (no extra package needed) ────────────────────────────────

function GoogleIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <Path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <Path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
        fill="#FBBC05"
      />
      <Path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </Svg>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function GetStartedScreen() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { width: W, height: H } = useWindowDimensions();

  const triggerHaptic = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

  // Feature rows — fewer on small screens, all on large
  const features: Feature[] = [
    {
      icon: 'restaurant-outline',
      lib: 'Ionicons',
      iconBg: colors.green,
      title: 'Personalized Meal Delivery',
      sub: '3 nutritionist-approved meals daily',
    },
    {
      icon: 'auto-awesome',
      lib: 'MaterialIcons',
      iconBg: colors.purple,
      title: 'Aura Score Intelligence',
      sub: 'Track consistency, earn rewards',
    },
    {
      icon: 'track-changes',
      lib: 'MaterialIcons',
      iconBg: colors.gold,
      title: 'Goal-Driven Diet Plans',
      sub: 'Lose, gain, bulk or maintain',
    },
  ];

  const visibleFeatures = isSmallPhone ? features.slice(0, 2) : features;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>

      {/* ── SVG Background — scales to screen ── */}
      <Svg width={W} height={H} style={StyleSheet.absoluteFillObject}>
        <Circle
          cx={W * 0.88}
          cy={-40}
          r={W * 0.55}
          fill={isDark ? 'rgba(4,130,95,0.10)' : 'rgba(3,86,70,0.06)'}
        />
        <Circle
          cx={-20}
          cy={H * 0.78}
          r={W * 0.4}
          fill={isDark ? 'rgba(124,58,237,0.08)' : 'rgba(124,58,237,0.05)'}
        />
        {/* Subtle extra accent top-left */}
        <Circle
          cx={W * 0.12}
          cy={H * 0.18}
          r={W * 0.28}
          fill={isDark ? 'rgba(251,191,36,0.04)' : 'rgba(251,191,36,0.03)'}
        />
      </Svg>

      {/* ── Main content — flex distributes top / middle / bottom ── */}
      <View
        style={{
          flex: 1,
          paddingTop: insets.top + SPACING.lg,
          paddingBottom: insets.bottom + SPACING.md,
          paddingHorizontal: SPACING.lg,
          justifyContent: 'space-between',
        }}
      >

        {/* ── TOP: Logo block ── */}
        <Animated.View
          entering={FadeInDown.delay(0).springify().damping(16)}
          style={{ alignItems: 'center' }}
        >
          {/* Logo circle */}
          <View style={[
            styles.logoCircle,
            {
              backgroundColor: colors.green,
              shadowColor: colors.greenNeon,
            },
          ]}>
            <Ionicons name="leaf" size={ICON.xl} color="#FFF" />
          </View>

          {/* Wordmark */}
          <Text style={[styles.wordmark, { color: colors.textPrimary }]}>
            Wellora
          </Text>

          {/* Tagline */}
          <Text style={[styles.tagline, { color: colors.textMuted }]}>
            Nourish. Thrive. Radiate.
          </Text>

          {/* Pill badge */}
          <View style={[
            styles.badge,
            {
              backgroundColor: isDark
                ? 'rgba(4,130,95,0.15)'
                : 'rgba(3,86,70,0.08)',
              borderColor: isDark
                ? 'rgba(4,130,95,0.35)'
                : 'rgba(3,86,70,0.20)',
            },
          ]}>
            <View style={[styles.badgeDot, { backgroundColor: colors.greenNeon }]} />
            <Text style={[styles.badgeText, { color: colors.greenNeon }]}>
              50,000+ active members
            </Text>
          </View>
        </Animated.View>

        {/* ── MIDDLE: Feature cards ── */}
        <View style={{ gap: SPACING.md }}>
          {visibleFeatures.map((f, i) => (
            <Animated.View
              key={f.title}
              entering={FadeInDown.delay(120 + i * 120).springify().damping(14)}
              style={[
                styles.featureCard,
                {
                  backgroundColor: isDark
                    ? 'rgba(255,255,255,0.04)'
                    : 'rgba(0,0,0,0.03)',
                  borderColor: isDark
                    ? 'rgba(255,255,255,0.07)'
                    : 'rgba(0,0,0,0.06)',
                },
              ]}
            >
              {/* Icon swatch */}
              <View style={[
                styles.featureIconWrap,
                { backgroundColor: f.iconBg },
              ]}>
                <FeatureIcon lib={f.lib} icon={f.icon} size={ICON.md} color="#FFF" />
              </View>

              {/* Text */}
              <View style={{ flex: 1 }}>
                <Text style={[styles.featureTitle, { color: colors.textPrimary }]}>
                  {f.title}
                </Text>
                <Text style={[styles.featureSub, { color: colors.textMuted }]}>
                  {f.sub}
                </Text>
              </View>

              {/* Chevron accent */}
              <Ionicons
                name="chevron-forward"
                size={ICON.xs}
                color={colors.textMuted}
              />
            </Animated.View>
          ))}
        </View>

        {/* ── BOTTOM: CTA buttons ── */}
        <Animated.View
          entering={FadeInDown.delay(500).springify().damping(16)}
          style={{ gap: SPACING.md }}
        >
          {/* Primary CTA */}
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => { triggerHaptic(); navigation.navigate('Signup'); }}
            style={[
              styles.primaryBtn,
              {
                height: btnHeight,
                backgroundColor: colors.green,
                shadowColor: colors.greenNeon,
              },
            ]}
          >
            <Text style={styles.primaryBtnText}>Get Started</Text>
            <Ionicons name="arrow-forward" size={ICON.sm} color="#FFF" />
          </TouchableOpacity>

          {/* Google SSO button */}
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => { triggerHaptic(); }}
            style={[
              styles.googleBtn,
              {
                height: btnHeight,
                backgroundColor: colors.surface,
                borderColor: colors.border,
                shadowColor: colors.cardShadow,
              },
            ]}
          >
            <GoogleIcon size={ICON.md} />
            <Text style={[styles.googleBtnText, { color: colors.textPrimary }]}>
              Continue with Google
            </Text>
          </TouchableOpacity>

          {/* Secondary: Sign In */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => { triggerHaptic(); navigation.navigate('Login'); }}
            style={styles.secondaryBtn}
          >
            <Text style={[styles.secondaryBtnText, { color: colors.textMuted }]}>
              Already have an account?{' '}
              <Text style={[styles.signInLink, { color: colors.greenNeon }]}>
                Sign In
              </Text>
            </Text>
          </TouchableOpacity>

          {/* Legal */}
          <Text style={[styles.legal, { color: colors.textMuted }]}>
            By continuing you agree to our{' '}
            <Text style={{ color: colors.textSecondary }}>Terms & Privacy Policy</Text>
          </Text>
        </Animated.View>

      </View>
    </View>
  );
}

// ─── Static styles ─────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  // Logo
  logoCircle: {
    width: rs(76),
    height: rs(76),
    borderRadius: rs(38),
    alignItems: 'center',
    justifyContent: 'center',
    shadowRadius: rs(16),
    shadowOpacity: 0.5,
    shadowOffset: { width: 0, height: rs(4) },
    elevation: 8,
  },
  wordmark: {
    fontFamily: 'PlayfairDisplay',
    fontSize: FONT.h1,
    marginTop: SPACING.md,
    letterSpacing: 2,
    textAlign: 'center',
  },
  tagline: {
    fontFamily: 'PlayfairDisplay-Italic',
    fontSize: FONT.lg,
    marginTop: SPACING.xs,
    letterSpacing: 1.5,
    textAlign: 'center',
  },

  // Badge
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.md,
    paddingHorizontal: rs(14),
    paddingVertical: rs(6),
    borderRadius: RADIUS.full,
    borderWidth: 1,
    gap: rs(6),
  },
  badgeDot: {
    width: rs(7),
    height: rs(7),
    borderRadius: rs(4),
  },
  badgeText: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: FONT.xs,
    letterSpacing: 0.4,
  },

  // Feature cards
  featureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    gap: SPACING.md,
  },
  featureIconWrap: {
    width: rs(44),
    height: rs(44),
    borderRadius: rs(14),
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  featureTitle: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: FONT.md,
  },
  featureSub: {
    fontFamily: 'Metropolis',
    fontSize: FONT.sm,
    marginTop: 2,
  },

  // Buttons
  primaryBtn: {
    borderRadius: RADIUS.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    shadowRadius: rs(14),
    shadowOpacity: 0.5,
    shadowOffset: { width: 0, height: rs(4) },
    elevation: 6,
  },
  primaryBtnText: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: FONT.lg,
    color: '#FFF',
  },
  secondaryBtn: {
    alignItems: 'center',
    paddingVertical: SPACING.sm,
  },
  secondaryBtnText: {
    fontFamily: 'Metropolis',
    fontSize: FONT.md,
  },
  signInLink: {
    fontFamily: 'Metropolis-SemiBold',
  },

  // Google button
  googleBtn: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    shadowRadius: rs(8),
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: rs(2) },
    elevation: 2,
  },
  googleBtnText: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: FONT.md,
  },

  // Legal
  legal: {
    fontFamily: 'Metropolis',
    fontSize: FONT.xs,
    textAlign: 'center',
    lineHeight: FONT.xs * 1.6,
  },
});
