import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import * as Haptics from 'expo-haptics';

import { supabase } from '../../lib/supabase';
import { useTheme } from '../../theme/useTheme';
import { rs, rf, SPACING, RADIUS, FONT, ICON } from '../../utils/responsive';
import { useEntranceAnimation } from '../../hooks/useEntranceAnimation';
import { Animated } from 'react-native';

// ── Strength indicator ────────────────────────────────────────────────────────

function getStrength(p: string): number {
  let score = 0;
  if (p.length >= 8)           score++;
  if (/[A-Z]/.test(p))         score++;
  if (/[0-9]/.test(p))         score++;
  if (/[^A-Za-z0-9]/.test(p))  score++;
  return score; // 0 – 4
}

const STRENGTH_LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong'];

function PasswordStrengthBar({ password, colors, styles }: { password: string; colors: any, styles: any }) {
  const strength = getStrength(password);
  const STRENGTH_COLORS = ['', colors.accent, '#FF6010', '#FBBF24', colors.success];
  const barColor = STRENGTH_COLORS[strength];

  return (
    <View style={styles.strengthWrapper}>
      <View style={styles.strengthBarRow}>
        {[1, 2, 3, 4].map((i) => (
          <View
            key={i}
            style={[
              styles.strengthSegment,
              { backgroundColor: i <= strength ? barColor : colors.border },
            ]}
          />
        ))}
      </View>
      {strength > 0 && (
        <Text style={[styles.strengthLabel, { color: barColor }]}>
          {STRENGTH_LABELS[strength]} password
        </Text>
      )}
    </View>
  );
}

// ── Password input field ──────────────────────────────────────────────────────

interface PasswordInputProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  show: boolean;
  toggleShow: () => void;
  error?: string;
  colors: any;
  styles: any;
}

function PasswordInput({
  label, value, onChange, show, toggleShow, error, colors, styles
}: PasswordInputProps) {
  return (
    <View style={styles.inputSection}>
      <Text style={styles.inputLabel}>{label}</Text>
      <View style={[
        styles.inputRow,
        error && { borderColor: colors.accent }
      ]}>
        <TextInput
          value={value}
          onChangeText={onChange}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.textInput}
          placeholderTextColor={colors.textMuted}
        />
        <TouchableOpacity onPress={toggleShow} style={styles.eyeBtn} activeOpacity={0.7}>
          <Ionicons
            name={show ? 'eye-off-outline' : 'eye-outline'}
            size={20}
            color={colors.textMuted}
          />
        </TouchableOpacity>
      </View>
      {!!error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────

export default function ChangePasswordScreen() {
  const navigation = useNavigation<any>();
  const insets     = useSafeAreaInsets();
  let tabBarHeight = 0;
  try {
    tabBarHeight = useBottomTabBarHeight();
  } catch (e) {
    tabBarHeight = 80;
  }
  const { colors, isDark } = useTheme();
  const entrance   = useEntranceAnimation();

  const [currentPassword,  setCurrentPassword]  = useState('');
  const [newPassword,      setNewPassword]       = useState('');
  const [confirmPassword,  setConfirmPassword]   = useState('');
  const [loading,          setLoading]           = useState(false);
  const [showCurrent,      setShowCurrent]       = useState(false);
  const [showNew,          setShowNew]           = useState(false);
  const [showConfirm,      setShowConfirm]       = useState(false);
  const [errors,           setErrors]            = useState<Record<string, string>>({});

  const styles = useMemo(() => makeStyles(colors), [colors]);

  // ── Validation ──────────────────────────────────────────────────────────────
  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!currentPassword)
      errs.current = 'Current password is required';
    if (newPassword.length < 8)
      errs.new = 'Must be at least 8 characters';
    else if (!/[A-Z]/.test(newPassword))
      errs.new = 'Must include an uppercase letter';
    else if (!/[0-9]/.test(newPassword))
      errs.new = 'Must include a number';
    else if (newPassword === currentPassword)
      errs.new = 'New password must differ from current';
    if (newPassword !== confirmPassword)
      errs.confirm = 'Passwords do not match';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // ── Submit ──────────────────────────────────────────────────────────────────
  const handleChangePassword = async () => {
    if (!validate()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLoading(true);

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (updateError) throw updateError;

      // Step 3 — Success
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        'Success',
        'Password changed successfully',
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (err: any) {
      Alert.alert('Error', err.message ?? 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right']}>
      <StatusBar 
        backgroundColor={colors.bg} 
        barStyle={isDark ? 'light-content' : 'dark-content'} 
        translucent={false}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 16, paddingBottom: tabBarHeight + insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View style={entrance.style}>

          {/* Back button */}
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
            activeOpacity={0.7}
          >
            <View style={styles.backCircle}>
              <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
            </View>
          </TouchableOpacity>

          {/* Header */}
          <Text style={styles.title}>Change Password</Text>
          <Text style={styles.subtitle}>
            Choose a strong password to keep your account secure
          </Text>

          {/* Strength bar — only when typing */}
          {newPassword.length > 0 && (
            <PasswordStrengthBar password={newPassword} colors={colors} styles={styles} />
          )}

          {/* Fields */}
          <PasswordInput
            label="Current Password"
            value={currentPassword}
            onChange={setCurrentPassword}
            show={showCurrent}
            toggleShow={() => setShowCurrent(s => !s)}
            error={errors.current}
            colors={colors}
            styles={styles}
          />

          <PasswordInput
            label="New Password"
            value={newPassword}
            onChange={setNewPassword}
            show={showNew}
            toggleShow={() => setShowNew(s => !s)}
            error={errors.new}
            colors={colors}
            styles={styles}
          />

          <PasswordInput
            label="Confirm New Password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            show={showConfirm}
            toggleShow={() => setShowConfirm(s => !s)}
            error={errors.confirm}
            colors={colors}
            styles={styles}
          />

          {/* Requirements hint */}
          <View style={styles.requirementsCard}>
            <Text style={styles.requirementsTitle}>Password requirements</Text>
            {[
              { rule: 'At least 8 characters',      met: newPassword.length >= 8 },
              { rule: 'One uppercase letter (A–Z)',  met: /[A-Z]/.test(newPassword) },
              { rule: 'One number (0–9)',            met: /[0-9]/.test(newPassword) },
              { rule: 'Different from current',      met: !!newPassword && newPassword !== currentPassword },
            ].map(({ rule, met }) => (
              <View key={rule} style={styles.requirementRow}>
                <Ionicons
                  name={met ? 'checkmark-circle' : 'ellipse-outline'}
                  size={14}
                  color={met ? colors.success : colors.textMuted}
                />
                <Text style={[styles.requirementText, { color: met ? colors.success : colors.textMuted }]}>
                  {rule}
                </Text>
              </View>
            ))}
          </View>

          {/* Submit button */}
          <TouchableOpacity
            onPress={handleChangePassword}
            disabled={loading}
            activeOpacity={0.85}
            style={[styles.submitBtnWrapper, { opacity: loading ? 0.75 : 1 }]}
          >
            <LinearGradient
              colors={isDark ? [colors.primary, colors.primaryDark] : ['#035646', '#04825F']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.submitBtn}
            >
              {loading
                ? <ActivityIndicator color="#FFF" />
                : (
                  <>
                    <Ionicons name="lock-closed-outline" size={18} color="#FFF" style={{ marginRight: 8 }} />
                    <Text style={styles.submitBtnText}>Update Password</Text>
                  </>
                )
              }
            </LinearGradient>
          </TouchableOpacity>

          <Text style={styles.footerNote}>
            You will remain signed in on this device after changing your password
          </Text>

        </Animated.View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const makeStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { paddingHorizontal: rs(24) },

  backBtn:   { marginBottom: rs(24), alignSelf: 'flex-start' },
  backCircle: {
    width: rs(40), height: rs(40), borderRadius: rs(20),
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 1,
    backgroundColor: colors.surfaceHigh,
    borderColor: colors.border
  },

  title: {
    fontFamily: 'PlayfairDisplay',
    fontSize: rf(28),
    marginBottom: rs(6),
    color: colors.textPrimary
  },
  subtitle: {
    fontFamily: 'Metropolis',
    fontSize: rf(14),
    lineHeight: rf(20),
    marginBottom: rs(24),
    color: colors.textMuted
  },

  // Strength bar
  strengthWrapper: { marginBottom: rs(20) },
  strengthBarRow: { flexDirection: 'row', gap: rs(4), marginBottom: rs(6) },
  strengthSegment: { flex: 1, height: rs(4), borderRadius: rs(2) },
  strengthLabel: { fontFamily: 'Metropolis', fontSize: rf(12) },

  // Input
  inputSection: { marginBottom: rs(16) },
  inputLabel: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: rf(13),
    marginBottom: rs(8),
    color: colors.textSecondary
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: rs(14),
    borderWidth: 1,
    paddingHorizontal: rs(14),
    backgroundColor: colors.surface,
    borderColor: colors.border
  },
  textInput: {
    flex: 1,
    height: rs(50),
    fontFamily: 'Metropolis',
    fontSize: rf(15),
    color: colors.textPrimary
  },
  eyeBtn: { padding: rs(4) },
  errorText: {
    fontFamily: 'Metropolis',
    fontSize: rf(12),
    color: colors.accent,
    marginTop: rs(4),
  },

  // Requirements card
  requirementsCard: {
    borderRadius: rs(14),
    borderWidth: 1,
    padding: rs(14),
    marginBottom: rs(24),
    gap: rs(8),
    backgroundColor: colors.surfaceHigh,
    borderColor: colors.border
  },
  requirementsTitle: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: rf(12),
    marginBottom: rs(4),
    color: colors.textSecondary
  },
  requirementRow: { flexDirection: 'row', alignItems: 'center', gap: rs(8) },
  requirementText: { fontFamily: 'Metropolis', fontSize: rf(12) },

  // Submit
  submitBtnWrapper: { borderRadius: rs(16), overflow: 'hidden', marginBottom: rs(16) },
  submitBtn: {
    height: rs(52),
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: rs(16),
  },
  submitBtnText: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: rf(16),
    color: '#FFF',
  },

  footerNote: {
    fontFamily: 'Metropolis',
    fontSize: rf(12),
    textAlign: 'center',
    lineHeight: rf(18),
    color: colors.textMuted
  },
});
