import React, { useState } from 'react';
import { 
  View, Text, TextInput, TouchableOpacity, StyleSheet, 
  KeyboardAvoidingView, Platform, ActivityIndicator,
  TouchableWithoutFeedback, Keyboard, ScrollView, useWindowDimensions
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import Svg, { Path } from 'react-native-svg';

import { supabase } from '../../lib/supabase';
import { useAppStore } from '../../state/appStore';
import { useTheme } from '../../theme/useTheme';
import { rs, rh, rf, FONT, SPACING, RADIUS, ICON, btnHeight } from '../../utils/responsive';

// ─── Google SVG icon ────────────────────────────────
function GoogleIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <Path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <Path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
      <Path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </Svg>
  );
}

export default function LoginScreen() {
  const navigation = useNavigation<any>();
  const { setUser, setUserPlan } = useAppStore();
  const { height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const triggerHaptic = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

  const handlePostAuthRouting = async (userId: string, userEmail: string) => {
    const { data: profile } = await supabase
      .from('users_profile')
      .select('*')
      .eq('id', userId)
      .single();

    // 1. Check if basic details and body stats are completed
    if (!profile?.full_name || !profile?.height || !profile?.weight || !profile?.goal_type) {
      navigation.navigate('UserDetail');
      return;
    }

    // 2. Check if a subscription plan or trial is properly active or selected
    if (
      !profile.subscription_plan || 
      profile.subscription_plan === 'none' ||
      (!profile.has_used_trial && profile.subscription_plan === 'trial') ||
      (profile.has_used_trial && profile.subscription_plan === 'trial' && profile.is_trial_expired)
    ) {
      navigation.navigate('OnboardingPlanSelection');
      return;
    }

    setUserPlan(profile.subscription_plan || 'basic', profile.subscription_cycle || 'monthly');
    useAppStore.setState({ 
      isTrialActive: profile.is_trial_active, 
      trialEndDate: profile.trial_end_date || null 
    });

    if (profile.role === 'admin') {
      setUser(userId, profile.full_name, userEmail);
      setTimeout(() => navigation.navigate('AdminPanelScreen'), 100);
    } else {
      setUser(userId, profile.full_name, userEmail);
    }
  };

  const handleLogin = async () => {
    triggerHaptic();
    if (!email || !password) { setErrorMsg('Please enter your email and password'); return; }
    setLoading(true);
    setErrorMsg('');
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      const { user } = data;
      if (user) await handlePostAuthRouting(user.id, user.email || '');
    } catch (error: any) {
      setErrorMsg(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSocialSignIn = async (provider: 'google' | 'apple') => {
    triggerHaptic();
    setLoading(true);
    setErrorMsg('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) throw new Error('Social sign-in did not return a user session.');
      await handlePostAuthRouting(user.id, user.email || '');
    } catch (error: any) {
      setErrorMsg(error.message || `${provider} sign-in failed. Please try again.`);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    triggerHaptic();
    if (!email) { setErrorMsg('Please enter your email first to reset password'); return; }
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email);
      if (error) throw error;
      setErrorMsg('Password reset link sent to your email.');
    } catch (error: any) {
      setErrorMsg(error.message);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <ScrollView
          contentContainerStyle={{
            minHeight: H - insets.top - insets.bottom,
            paddingTop: insets.top + SPACING.lg,
            paddingBottom: insets.bottom + SPACING.xl,
            paddingHorizontal: SPACING.lg,
            justifyContent: 'space-between',
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* HEADER */}
          <View style={styles.header}>
            <Text style={styles.logoText}>
              <Ionicons name="leaf-outline" size={FONT.h3} color="#04825F" /> Wellora
            </Text>
            <Text style={[styles.title, { color: colors.textPrimary }]}>Welcome back</Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>Sign in to continue your health journey</Text>
          </View>

          {/* MIDDLE: FORM + SOCIAL */}
          <View>
            {/* INPUT FIELDS */}
            <View style={styles.formContainer}>
              <View style={[styles.inputWrapper, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Ionicons name="mail" size={ICON.md} color={colors.textMuted} style={styles.icon} />
                <TextInput
                  style={[styles.input, { color: colors.textPrimary }]}
                  placeholder="Email"
                  placeholderTextColor={colors.textMuted}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              <View style={[styles.inputWrapper, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Ionicons name="lock-closed" size={ICON.md} color={colors.textMuted} style={styles.icon} />
                <TextInput
                  style={[styles.input, { color: colors.textPrimary }]}
                  placeholder="Password"
                  placeholderTextColor={colors.textMuted}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity onPress={() => { triggerHaptic(); setShowPassword(!showPassword); }}>
                  <Ionicons name={showPassword ? "eye-off" : "eye"} size={ICON.md} color={colors.textMuted} />
                </TouchableOpacity>
              </View>

              <TouchableOpacity style={styles.forgotBtn} onPress={handleForgotPassword}>
                <Text style={styles.forgotText}>Forgot Password?</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.signInBtnContainer} onPress={handleLogin} disabled={loading} activeOpacity={0.8}>
                <LinearGradient colors={['#035646', '#04825F']} style={styles.signInBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                  {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.signInBtnText}>Sign In</Text>}
                </LinearGradient>
              </TouchableOpacity>

              {errorMsg ? (
                <View style={styles.errorCard}>
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              ) : null}
            </View>

            {/* DIVIDER */}
            <View style={styles.dividerContainer}>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
              <Text style={[styles.dividerText, { color: colors.textMuted }]}>— or continue with —</Text>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            </View>

            {/* SOCIAL BUTTONS */}
            <View style={styles.socialContainer}>
              <TouchableOpacity style={styles.googleBtn} onPress={() => handleSocialSignIn('google')} disabled={loading} activeOpacity={0.7}>
                <GoogleIcon size={FONT.lg} />
                <Text style={styles.googleText}>Google</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.appleBtn, { backgroundColor: isDark ? '#000' : '#1A1A1A', borderColor: colors.border }]}
                onPress={() => handleSocialSignIn('apple')}
                disabled={loading}
                activeOpacity={0.7}
              >
                <Ionicons name="logo-apple" size={FONT.lg} color="#FFF" />
                <Text style={styles.appleText}>Apple</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* FOOTER */}
          <View style={styles.footer}>
            <TouchableOpacity onPress={() => { triggerHaptic(); navigation.navigate('Signup'); }} style={styles.signupLink}>
              <Text style={[styles.footerText, { color: colors.textSecondary }]}>
                Don't have an account? <Text style={styles.signupText}>Sign Up</Text>
              </Text>
            </TouchableOpacity>
          </View>

        </ScrollView>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0618',
  },
  header: {
    marginBottom: rs(40),
  },
  logoText: {
    color: '#04825F',
    fontFamily: 'PlayfairDisplay',
    fontSize: FONT.h3,
    fontWeight: 'bold',
    marginBottom: SPACING.lg,
  },
  title: {
    color: '#FFFFFF',
    fontFamily: 'PlayfairDisplay',
    fontSize: FONT.h2 - rs(2),
    fontWeight: 'bold',
    marginBottom: SPACING.sm,
  },
  subtitle: {
    color: '#7B6FA8',
    fontFamily: 'Metropolis',
    fontSize: FONT.md,
  },
  formContainer: {
    marginBottom: rs(30),
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#14102B',
    borderColor: '#2D1F5A',
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.md,
    height: btnHeight,
    marginBottom: SPACING.md,
  },
  icon: {
    marginRight: SPACING.sm + rs(4),
  },
  input: {
    flex: 1,
    color: '#FFFFFF',
    fontFamily: 'Metropolis',
    fontSize: FONT.lg,
  },
  forgotBtn: {
    alignSelf: 'flex-end',
    marginBottom: SPACING.lg,
  },
  forgotText: {
    color: '#035646',
    fontFamily: 'Metropolis',
    fontSize: rf(13),
    fontWeight: '600',
  },
  signInBtnContainer: {
    width: '100%',
    borderRadius: RADIUS.lg,
    shadowColor: '#04825F',
    shadowOpacity: 0.6,
    shadowRadius: rs(12),
    shadowOffset: { width: 0, height: rs(4) },
    elevation: 8,
    marginBottom: SPACING.md,
  },
  signInBtn: {
    height: btnHeight,
    borderRadius: RADIUS.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  signInBtnText: {
    color: '#FFFFFF',
    fontFamily: 'PlayfairDisplay',
    fontSize: FONT.xl,
    fontWeight: 'bold',
  },
  errorCard: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderColor: '#EF4444',
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm + rs(4),
    marginTop: SPACING.sm,
  },
  errorText: {
    color: '#EF4444',
    fontFamily: 'Metropolis',
    fontSize: FONT.md,
    textAlign: 'center',
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: rs(30),
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#2D1F5A',
  },
  dividerText: {
    color: '#7B6FA8',
    fontFamily: 'Metropolis',
    fontSize: FONT.md,
    marginHorizontal: rs(10),
  },
  socialContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: rs(40),
  },
  googleBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    height: rs(50),
    borderRadius: RADIUS.sm,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.sm,
    gap: rs(8),
  },
  googleText: {
    color: '#0A0618',
    fontFamily: 'Metropolis',
    fontSize: rf(15),
    fontWeight: '600',
  },
  appleBtn: {
    flex: 1,
    backgroundColor: '#000000',
    height: rs(50),
    borderRadius: RADIUS.sm,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: SPACING.sm,
    borderWidth: 1,
    borderColor: '#2D1F5A',
    gap: rs(8),
  },
  appleText: {
    color: '#FFFFFF',
    fontFamily: 'Metropolis',
    fontSize: rf(15),
    fontWeight: '600',
  },
  footer: {
    alignItems: 'center',
    marginTop: 'auto',
  },
  signupLink: {
    padding: SPACING.sm,
  },
  footerText: {
    color: '#B0A8C8',
    fontFamily: 'Metropolis',
    fontSize: FONT.md,
  },
  signupText: {
    color: '#04825F',
    fontWeight: 'bold',
  },
});


