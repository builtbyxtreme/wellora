import React, { useState, useEffect, useMemo } from 'react';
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
  Image,
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';

import { supabase } from '../../lib/supabase';
import { useTheme } from '../../theme/useTheme';
import { useAppStore } from '../../state/appStore';
import { rs, rf, SPACING, RADIUS, FONT } from '../../utils/responsive';

export default function EditProfileScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { userId, userAvatar, updateUserAvatar, updateUserName } = useAppStore();

  const styles = useMemo(() => makeStyles(colors, insets), [colors, insets]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form State
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState(''); // DD/MM/YYYY
  const [gender, setGender] = useState('Male'); // Male, Female, Prefer not to say
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [goalWeight, setGoalWeight] = useState('');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [photoChanged, setPhotoChanged] = useState(false);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);

  useEffect(() => {
    fetchProfile();
  }, [userId]);

  const fetchProfile = async () => {
    if (!userId) return;
    try {
      const { data, error } = await supabase
        .from('users_profile')
        .select('full_name, phone, dob, gender, height, weight, goal_weight, avatar_url')
        .eq('id', userId)
        .single();

      if (error) {
        if (error.code !== 'PGRST116') {
          console.error('Error fetching profile:', error);
        }
      }

      if (data) {
        setFullName(data.full_name || '');
        setPhone(data.phone || '');
        setDob(data.dob || '');
        setGender(data.gender || 'Male');
        setHeight(data.height ? data.height.toString() : '');
        setWeight(data.weight ? data.weight.toString() : '');
        setGoalWeight(data.goal_weight ? data.goal_weight.toString() : '');
        if (data.avatar_url) {
          setAvatarUri(data.avatar_url);
        }
      }
    } catch (err) {
      console.log('Error fetching profile', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Sorry, we need camera roll permissions to make this work!');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setAvatarUri(result.assets[0].uri);
        setPhotoBase64(result.assets[0].base64 || null);
        setPhotoChanged(true);
      }
    } catch (error) {
      console.log('Error picking image:', error);
    }
  };

  const validate = () => {
    if (!fullName.trim()) {
      Alert.alert('Validation Error', 'Full Name cannot be empty.');
      return false;
    }
    if (phone && phone.replace(/[^0-9]/g, '').length !== 10) {
      Alert.alert('Validation Error', 'Phone number must be 10 digits.');
      return false;
    }
    if (height && parseFloat(height) <= 0) {
      Alert.alert('Validation Error', 'Height must be a positive number.');
      return false;
    }
    if (weight && parseFloat(weight) <= 0) {
      Alert.alert('Validation Error', 'Weight must be a positive number.');
      return false;
    }
    if (goalWeight && parseFloat(goalWeight) <= 0) {
      Alert.alert('Validation Error', 'Goal Weight must be a positive number.');
      return false;
    }
    return true;
  };

  const handleSave = async () => {
    if (!validate()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSaving(true);

    try {
      let finalAvatarUrl = avatarUri;

      // 1. Upload Photo if changed
      if (photoChanged && photoBase64) {
        const filePath = `${userId}/${Date.now()}.jpg`;
        const { error: uploadError } = await supabase.storage
          .from('avatars')
          .upload(filePath, decode(photoBase64), {
            contentType: 'image/jpeg',
            upsert: true,
          });

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(filePath);
        finalAvatarUrl = publicUrl;
      }

      // 2. Update users_profile
      const updates = {
        full_name: fullName,
        phone: phone,
        dob: dob,
        gender: gender,
        height: height ? parseFloat(height) : null,
        weight: weight ? parseFloat(weight) : null,
        goal_weight: goalWeight ? parseFloat(goalWeight) : null,
        avatar_url: finalAvatarUrl,
      };

      const { error: updateError } = await supabase
        .from('users_profile')
        .update(updates)
        .eq('id', userId);

      if (updateError) throw updateError;

      // 3. Update Zustand Store
      updateUserName(fullName);
      if (finalAvatarUrl) {
        updateUserAvatar(finalAvatarUrl);
      }

      // 4. Success Toast and Go Back
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('Success', 'Profile updated successfully', [
        { text: 'OK', onPress: () => navigation.goBack() }
      ]);

    } catch (err: any) {
      console.log('Error saving profile:', err);
      Alert.alert('Error', err.message || 'Failed to update profile.');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </SafeAreaView>
    );
  }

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
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} activeOpacity={0.7}>
          <View style={styles.backCircle}>
            <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
          </View>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit Profile</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Avatar Section */}
        <View style={styles.avatarSection}>
          <TouchableOpacity onPress={handlePickImage} activeOpacity={0.8} style={styles.avatarWrapper}>
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Ionicons name="person" size={40} color={colors.primary} />
              </View>
            )}
            <View style={styles.cameraIconBadge}>
              <Ionicons name="camera" size={16} color="#FFF" />
            </View>
          </TouchableOpacity>
        </View>

        {/* Form Fields */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Full Name</Text>
          <TextInput
            style={styles.input}
            value={fullName}
            onChangeText={setFullName}
            placeholder="Enter your full name"
            placeholderTextColor={colors.textMuted}
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Phone Number</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            placeholder="10-digit mobile number"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            maxLength={15}
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Date of Birth</Text>
          <TextInput
            style={styles.input}
            value={dob}
            onChangeText={setDob}
            placeholder="DD/MM/YYYY"
            placeholderTextColor={colors.textMuted}
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Gender</Text>
          <View style={styles.genderRow}>
            {['Male', 'Female', 'Other'].map(g => (
              <TouchableOpacity
                key={g}
                style={[
                  styles.genderChip,
                  gender === g && styles.genderChipActive
                ]}
                onPress={() => setGender(g)}
              >
                <Text style={[
                  styles.genderText,
                  gender === g && styles.genderTextActive
                ]}>{g === 'Other' ? 'Prefer not to say' : g}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.row}>
          <View style={[styles.formGroup, { flex: 1, marginRight: SPACING.sm }]}>
            <Text style={styles.label}>Height (cm)</Text>
            <TextInput
              style={styles.input}
              value={height}
              onChangeText={setHeight}
              placeholder="175"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
            />
          </View>

          <View style={[styles.formGroup, { flex: 1, marginLeft: SPACING.sm }]}>
            <Text style={styles.label}>Weight (kg)</Text>
            <TextInput
              style={styles.input}
              value={weight}
              onChangeText={setWeight}
              placeholder="70"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
            />
          </View>
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Goal Weight (kg)</Text>
          <TextInput
            style={styles.input}
            value={goalWeight}
            onChangeText={setGoalWeight}
            placeholder="65"
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
          />
        </View>

        {/* Submit button */}
        <TouchableOpacity
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.85}
          style={styles.submitBtnWrapper}
        >
          <LinearGradient
            colors={['#035646', '#04825F']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.submitBtn}
          >
            {saving ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.submitBtnText}>Save Changes</Text>
            )}
          </LinearGradient>
        </TouchableOpacity>

      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: any, insets: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: insets.top + SPACING.md,
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm,
    backgroundColor: colors.bg,
  },
  backBtn: {
    padding: rs(4),
  },
  backCircle: {
    width: rs(40), height: rs(40), borderRadius: rs(20),
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceHigh,
  },
  headerTitle: {
    fontFamily: 'PlayfairDisplay',
    fontSize: FONT.h3,
    color: colors.textPrimary,
  },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: insets.bottom + SPACING.xl,
    paddingTop: SPACING.md,
  },
  avatarSection: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  avatarWrapper: {
    position: 'relative',
  },
  avatarImage: {
    width: rs(100),
    height: rs(100),
    borderRadius: rs(50),
    borderWidth: 3,
    borderColor: colors.primary,
  },
  avatarPlaceholder: {
    width: rs(100),
    height: rs(100),
    borderRadius: rs(50),
    borderWidth: 3,
    borderColor: colors.primary,
    backgroundColor: colors.surfaceHigh,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraIconBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: colors.primary,
    width: rs(32),
    height: rs(32),
    borderRadius: rs(16),
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.bg,
  },
  formGroup: {
    marginBottom: SPACING.lg,
  },
  label: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: FONT.sm,
    color: colors.textSecondary,
    marginBottom: rs(8),
  },
  input: {
    height: rs(52),
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    fontFamily: 'Metropolis',
    fontSize: FONT.md,
    color: colors.textPrimary,
  },
  row: {
    flexDirection: 'row',
  },
  genderRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  genderChip: {
    flex: 1,
    height: rs(48),
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  genderChipActive: {
    backgroundColor: `${colors.primary}20`,
    borderColor: colors.primary,
  },
  genderText: {
    fontFamily: 'Metropolis',
    fontSize: FONT.sm,
    color: colors.textSecondary,
  },
  genderTextActive: {
    fontFamily: 'Metropolis-SemiBold',
    color: colors.primary,
  },
  submitBtnWrapper: {
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    marginTop: SPACING.md,
    marginBottom: SPACING.xl,
  },
  submitBtn: {
    height: rs(54),
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitBtnText: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: FONT.md,
    color: '#FFF',
  },
});
