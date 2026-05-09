import React, { useState } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  StyleSheet, 
  KeyboardAvoidingView, 
  Platform, 
  ActivityIndicator,
  TouchableWithoutFeedback,
  Keyboard,
  ScrollView,
  useWindowDimensions
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';

import { supabase } from '../../lib/supabase';
import { useAppStore } from '../../state/appStore';
import { useTheme } from '../../theme/useTheme';
import { rs, rh, rf, FONT, SPACING, RADIUS, ICON, btnHeight } from '../../utils/responsive';

export default function SignupScreen() {
  const navigation = useNavigation<any>();
  const { setUser } = useAppStore();
  const { height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const triggerHaptic = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const validate = () => {
    let newErrors: Record<string, string> = {};
    if (!name.trim()) newErrors.name = 'Full Name is required';
    
    if (!email.trim()) newErrors.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(email)) newErrors.email = 'Invalid email format';
    
    if (!password) newErrors.password = 'Password is required';
    else if (password.length < 8) newErrors.password = 'Minimum 8 characters required';
    
    if (!confirm) newErrors.confirm = 'Confirm password is required';
    else if (password !== confirm) newErrors.confirm = 'Passwords do not match';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSignup = async () => {
    triggerHaptic();
    if (!validate()) return;
    
    setLoading(true);
    try {
      // 1. Sign up user via Auth
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name }
        }
      });
      if (error) throw error;
      
      if (data.user) {
        // 2. Insert into users_profile
        const { error: dbError } = await supabase.from('users_profile').insert({
          id: data.user.id, 
          full_name: name,
          email: email,
          subscription_plan: 'trial'
        });
        
        // Gracefully ignore unique constraint errors if triggers created the row automatically
        if (dbError && dbError.code !== '23505') throw dbError;

        // Note on Logic Step 3 & 4:
        // Calling setUser() flips `isLoggedIn` to true, mounting the MainNavigator immediately.
        // UserDetailScreen is strictly located in AuthStack. 
        // We defer `setUser` until the end of the UserDetail flow so it successfully mounts.
        navigation.navigate('UserDetail');
      }
    } catch (err: any) {
      setErrors({ general: err.message });
    } finally {
      setLoading(false);
    }
  };

  const renderInput = (
    field: 'name'|'email'|'password'|'confirm', 
    placeholder: string, 
    icon: keyof typeof Ionicons.glyphMap, 
    value: string, 
    setValue: (val: string) => void, 
    isPassword = false
  ) => {
    const isError = !!errors[field];
    return (
      <View style={styles.inputSection}>
        <View style={[styles.inputWrapper, { backgroundColor: colors.surface, borderColor: colors.border }, isError && styles.inputWrapperError]}>
          <Ionicons name={icon} size={20} color={colors.textMuted} style={styles.icon} />
          <TextInput
            style={[styles.input, { color: colors.textPrimary }]}
            placeholder={placeholder}
            placeholderTextColor={colors.textMuted}
            value={value}
            onChangeText={(val) => {
              setValue(val);
              if (errors[field]) setErrors(prev => ({ ...prev, [field]: '' }));
            }}
            secureTextEntry={isPassword && !showPassword}
            autoCapitalize={field === 'email' ? 'none' : 'words'}
            keyboardType={field === 'email' ? 'email-address' : 'default'}
          />
          {isPassword && (
            <TouchableOpacity onPress={() => {
              triggerHaptic();
              setShowPassword(!showPassword);
            }}>
              <Ionicons name={showPassword ? "eye-off" : "eye"} size={20} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
        {isError && <Text style={styles.inlineError}>{errors[field]}</Text>}
      </View>
    );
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
          
          <View>
            {/* TOP BACK ARROW */}
            <TouchableOpacity style={styles.backBtn} onPress={() => { triggerHaptic(); navigation.goBack(); }}>
              <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
            </TouchableOpacity>

            {/* HEADER */}
            <View style={styles.header}>
              <Text style={[styles.title, { color: colors.textPrimary }]}>Create Account</Text>
              <Text style={[styles.subtitle, { color: colors.textMuted }]}>Start your premium health journey today.</Text>
            </View>
          </View>

          {/* FORM FIELDS */}
          <View style={styles.formContainer}>
            {renderInput('name', 'Full Name', 'person', name, setName)}
            {renderInput('email', 'Email Address', 'mail', email, setEmail)}
            {renderInput('password', 'Password', 'lock-closed', password, setPassword, true)}
            {renderInput('confirm', 'Confirm Password', 'lock-closed', confirm, setConfirm, true)}

            {errors.general ? (
              <View style={styles.errorCard}>
                <Text style={styles.errorText}>{errors.general}</Text>
              </View>
            ) : null}

            {/* SUBMIT BUTTON */}
            <TouchableOpacity 
              style={styles.signUpBtnContainer} 
              onPress={handleSignup}
              disabled={loading}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={['#035646', '#04825F']}
                style={styles.signUpBtn}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.signUpBtnText}>Create Account</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>

          {/* FOOTER LOGIN LINK */}
          <View style={styles.footer}>
            <TouchableOpacity
              onPress={() => { triggerHaptic(); navigation.navigate('Login'); }}
              style={styles.loginLink}
            >
              <Text style={[styles.footerText, { color: colors.textSecondary }]}>
                Already have an account? <Text style={styles.loginText}>Sign In</Text>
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
  backBtn: {
    width: rs(40),
    height: rs(40),
    justifyContent: 'center',
    marginBottom: SPACING.lg,
  },
  header: {
    marginBottom: rs(30),
  },
  title: {
    color: '#FFFFFF',
    fontFamily: 'PlayfairDisplay',
    fontSize: FONT.h2,
    fontWeight: 'bold',
    marginBottom: SPACING.sm,
  },
  subtitle: {
    color: '#7B6FA8',
    fontFamily: 'Metropolis',
    fontSize: rf(15),
  },
  formContainer: {
    marginBottom: rs(30),
  },
  inputSection: {
    marginBottom: SPACING.md,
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
  },
  inputWrapperError: {
    borderColor: '#EF4444',
  },
  icon: {
    marginRight: rs(12),
  },
  input: {
    flex: 1,
    color: '#FFFFFF',
    fontFamily: 'Metropolis',
    fontSize: FONT.lg,
  },
  inlineError: {
    color: '#EF4444',
    fontFamily: 'Metropolis',
    fontSize: FONT.sm,
    marginTop: rs(6),
    marginLeft: SPACING.xs,
  },
  signUpBtnContainer: {
    width: '100%',
    borderRadius: RADIUS.lg,
    shadowColor: '#04825F',
    shadowOpacity: 0.6,
    shadowRadius: rs(12),
    shadowOffset: { width: 0, height: rs(4) },
    elevation: 8,
    marginTop: rs(10),
    marginBottom: SPACING.md,
  },
  signUpBtn: {
    height: btnHeight,
    borderRadius: RADIUS.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  signUpBtnText: {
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
    marginBottom: SPACING.md,
  },
  errorText: {
    color: '#EF4444',
    fontFamily: 'Metropolis',
    fontSize: FONT.md,
    textAlign: 'center',
  },
  footer: {
    alignItems: 'center',
    marginTop: 'auto',
  },
  loginLink: {
    padding: SPACING.sm,
  },
  footerText: {
    color: '#B0A8C8',
    fontFamily: 'Metropolis',
    fontSize: FONT.md,
  },
  loginText: {
    color: '#04825F',
    fontWeight: 'bold',
  },
});
