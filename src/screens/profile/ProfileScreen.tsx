import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Animated,
  ActivityIndicator,
  Platform,
  Image,
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import Modal from 'react-native-modal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import Svg, { Polyline, Circle, Path } from 'react-native-svg';

import { supabase } from '../../lib/supabase';
import { useAppStore } from '../../state/appStore';
import { useTheme } from '../../theme/useTheme';

import { SCREEN_W, rs, rf, FONT, SPACING, RADIUS, ICON, btnHeight } from '../../utils/responsive';
import { AnimatedCard } from '../../components/AnimatedCard';
import { PressableButton } from '../../components/PressableButton';
import { useMinimumLoadingTime } from '../../hooks/useMinimumLoadingTime';
import { SplashLoader } from '../../components/SplashLoader';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const getInitials = (name: string) => {
  if (!name) return 'WL';
  const parts = name.trim().split(' ');
  return parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.substring(0, 2).toUpperCase();
};

const getPlanConfig = (plan: string | null, colors: any) => {
  switch (plan) {
    case 'trial7day':  return { label: 'Free Trial',    gradient: null, border: colors.success };
    case 'trial3day':  return { label: 'Food Trial',   gradient: null, border: colors.accent };
    case 'basic':      return { label: 'Basic',          gradient: colors.gradient as any, border: null };
    case 'premium':    return { label: 'Premium',        gradient: ['#D97706', '#FBBF24'] as const, border: null };
    case 'premiumPlus':return { label: 'Premium Plus',   gradient: ['#5B21B6', '#7C3AED'] as const, border: null };
    default:           return { label: 'Free Trial',    gradient: null, border: colors.success };
  }
};

const getAuraLevel = (score: number, colors: any) => {
  if (score >= 90) return { name: 'Radiant', color: '#A78BFA' };
  if (score >= 75) return { name: 'Thriving', color: '#FBBF24' };
  if (score >= 55) return { name: 'Energized', color: colors.success };
  if (score >= 35) return { name: 'Growing', color: colors.primaryLight };
  return { name: 'Seedling', color: colors.textMuted };
};

// ─── Mini Sparkline ────────────────────────────────────────────────────────────

const Sparkline = ({ data, color }: { data: number[]; color: string }) => {
  const W = rs(80), H = rs(30);
  if (!data.length) return null;
  const min = Math.min(...data);
  const max = Math.max(...data) || 1;
  const points = data.map((v, i) => {
    const x = (i / (data.length - 1)) * W;
    const y = H - ((v - min) / (max - min || 1)) * H;
    return `${x},${y}`;
  }).join(' ');
  return (
    <Svg width={W} height={H}>
      <Polyline points={points} fill="none" stroke={color} strokeWidth={rs(2)} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
};

// ─── Menu Item ──────────────────────────────────────────────────────────────────

const MenuItem = ({
  icon, iconBg, label, subtitle, onPress, right, danger, isActive, styles
}: {
  icon: string; iconBg: string; label: string; subtitle?: string;
  onPress?: () => void; right?: React.ReactNode; danger?: boolean; isActive?: boolean; styles: any;
}) => {
  const { colors } = useTheme();
  const baseColor = iconBg.length === 9 ? iconBg.substring(0, 7) : '#7B6FA8';

  return (
    <PressableButton
      onPress={onPress}
      style={[
        styles.menuItem,
        { borderBottomColor: colors.border },
        isActive && { borderLeftWidth: 3, borderLeftColor: colors.primary }
      ]}
    >
      <View style={styles.menuIconContainer}>
        <View style={[styles.menuIconCircle, { backgroundColor: iconBg }]}>
          <Ionicons name={icon as any} size={ICON.sm} color={danger ? colors.accent : baseColor} />
        </View>
      </View>

      <View style={styles.menuTextBlock}>
        <Text style={[styles.menuLabel, { color: danger ? colors.accent : colors.text }]}>
          {label}
        </Text>
        {subtitle && (
          <Text style={[styles.menuSubtitle, { color: colors.textMuted }]}>{subtitle}</Text>
        )}
      </View>

      <View style={styles.menuRightSide}>
        {right ?? <Ionicons name="chevron-forward" size={ICON.sm - rs(2)} color={colors.textMuted} />}
      </View>
    </PressableButton>
  );
};

const SectionHeader = ({ title, styles }: { title: string, styles: any }) => {
  const { colors } = useTheme();
  return (
    <Text style={[styles.sectionHeader, { color: colors.textMuted }]}>{title}</Text>
  );
};

// ─── Current Plan Card ────────────────────────────────────────────────────────

function CurrentPlanCard({ styles }: { styles: any }) {
  const navigation = useNavigation<any>();
  const { colors, isDark } = useTheme();
  const { userPlan, planStartDate } = useAppStore();
  const planCycle = useAppStore((s: any) => s.subscriptionCycle || s.planCycle);
  const planExpiresAt = useAppStore((s: any) => s.trialEndDate || s.planExpiresAt || null);

  type PlanKey = 'trial7day' | 'trial3day' | 'basic' | 'premium' | 'premiumPlus' | 'none';

  const planConfig: Record<PlanKey, { label: string; gradient: readonly [string, string] }> = {
    trial7day:   { label: '7-Day Free Trial', gradient: colors.gradient as any },
    trial3day:   { label: '3-Day Food Trial', gradient: ['#7A3000', '#FF6010'] as const },
    basic:       { label: 'Basic',            gradient: colors.gradient as any },
    premium:     { label: 'Premium',          gradient: ['#92400E', '#FBBF24'] as const },
    premiumPlus: { label: 'Premium Plus',     gradient: ['#5B21B6', '#A78BFA'] as const },
    none:        { label: 'No Active Plan',   gradient: colors.isDark ? ['#111827', '#1F2937'] : ['#E5E7EB', '#F3F4F6'] as any },
  };

  const key = (userPlan as PlanKey) ?? 'none';
  const config = planConfig[key] ?? planConfig.none;

  const daysLeft = planExpiresAt
    ? Math.max(0, Math.ceil((new Date(planExpiresAt).getTime() - Date.now()) / 86_400_000))
    : null;

  return (
    <LinearGradient
      colors={config.gradient}
      style={styles.planCard}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <View style={styles.planCardRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.planCardLabel}>Current Plan</Text>
          <Text style={styles.planCardName}>{config.label}</Text>
          {!!planCycle && (
            <Text style={styles.planCardCycle}>
              {planCycle === 'weekly' ? 'Weekly billing' : 'Monthly billing'}
            </Text>
          )}
          {daysLeft !== null && (
            <Text style={[
              styles.planCardDays,
              { color: daysLeft <= 3 ? '#FBBF24' : 'rgba(255,255,255,0.8)' },
            ]}>
              {daysLeft <= 0 ? 'Expired' : `${daysLeft} day${daysLeft !== 1 ? 's' : ''} remaining`}
            </Text>
          )}
        </View>

        <View style={styles.planCardActions}>
          <PressableButton
            onPress={() => navigation.navigate('PlanSelection')}
            style={styles.upgradeBtn}
          >
            <Text style={styles.upgradeBtnText}>Upgrade</Text>
          </PressableButton>
          <PressableButton
            onPress={() => navigation.navigate('ManageSubscription')}
            style={{ paddingVertical: rs(4) }}
          >
            <Text style={styles.manageText}>Manage</Text>
          </PressableButton>
        </View>
      </View>

      {/* Expiry warning strip */}
      {daysLeft !== null && daysLeft <= 5 && daysLeft > 0 && (
        <View style={styles.expiryWarning}>
          <Ionicons name="warning-outline" size={ICON.xs} color="#FBBF24" />
          <Text style={styles.expiryWarningText}>
            Your plan expires in {daysLeft} day{daysLeft !== 1 ? 's' : ''}. Renew to keep your streak and points.
          </Text>
        </View>
      )}
    </LinearGradient>
  );
}

export default function ProfileScreen() {
  const navigation = useNavigation<any>();
  const { colors, isDark, toggleTheme } = useTheme();
  const insets = useSafeAreaInsets();
  let tabBarHeight = 0;
  try {
    tabBarHeight = useBottomTabBarHeight();
  } catch (e) {
    tabBarHeight = 80;
  }
  
  const { userName, auraScore, pointsBalance, mealsLoggedTotal, userId, userAvatar } = useAppStore();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  
  const [loadingInternal, setLoadingInternal] = useState(true);
  const loading = useMinimumLoadingTime(loadingInternal, 500);

  useEffect(() => {
    const timer = setTimeout(() => setLoadingInternal(false), 800);
    return () => clearTimeout(timer);
  }, []);

  const aura = getAuraLevel(auraScore, colors);
  const headerTop = Math.max(insets.top, Platform.OS === 'android' ? 24 : 44);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right']}>
      <StatusBar 
        backgroundColor={colors.bg} 
        barStyle={isDark ? 'light-content' : 'dark-content'} 
        translucent={false}
      />
      <SplashLoader isLoading={loading}>
        <ScrollView 
          style={styles.container} 
          contentContainerStyle={{ paddingBottom: tabBarHeight + insets.bottom + 24 }}
          showsVerticalScrollIndicator={false}
        >
         <View style={[styles.header, { paddingTop: headerTop }]}>
            <View style={styles.avatarContainer}>
               {userAvatar ? (
                 <Image source={{ uri: userAvatar }} style={{ width: '100%', height: '100%' }} />
               ) : (
                 <LinearGradient colors={colors.gradient as any} style={styles.avatarGradient}>
                    <Text style={styles.avatarText}>{getInitials(userName || 'User')}</Text>
                 </LinearGradient>
               )}
            </View>
            <Text style={[styles.userName, { color: colors.text }]}>{userName || 'Wellora Member'}</Text>
            <View style={[styles.auraBadge, { backgroundColor: `${aura.color}20`, borderColor: aura.color }]}>
               <Ionicons name="sparkles" size={14} color={aura.color} style={{ marginRight: 6 }} />
               <Text style={[styles.auraBadgeText, { color: aura.color }]}>{aura.name} Level</Text>
            </View>
         </View>
  
         <View style={styles.statsRow}>
            <View style={styles.statItem}>
               <Text style={[styles.statValue, { color: colors.text }]}>{mealsLoggedTotal || 0}</Text>
               <Text style={[styles.statLabel, { color: colors.textMuted }]}>Meals</Text>
               <Sparkline data={[10, 15, 8, 20, 18, 25, 22]} color={colors.primary} />
            </View>
            <View style={styles.statItem}>
               <Text style={[styles.statValue, { color: colors.text }]}>{pointsBalance || 0}</Text>
               <Text style={[styles.statLabel, { color: colors.textMuted }]}>Points</Text>
               <Sparkline data={[100, 120, 110, 150, 140, 180, 200]} color={colors.success} />
            </View>
            <View style={styles.statItem}>
               <Text style={[styles.statValue, { color: colors.text }]}>{auraScore}</Text>
               <Text style={[styles.statLabel, { color: colors.textMuted }]}>Aura</Text>
               <Sparkline data={[60, 65, 70, 68, 75, 72, 80]} color={aura.color} />
            </View>
         </View>
  
         <View style={styles.content}>
            <CurrentPlanCard styles={styles} />
            
            <SectionHeader title="Account Settings" styles={styles} />
            <MenuItem 
               icon="person-outline" 
               iconBg={`${colors.primary}20`} 
               label="Edit Profile" 
               onPress={() => navigation.navigate('EditProfile')} 
               styles={styles}
            />
            <MenuItem 
               icon="lock-closed-outline" 
               iconBg={`${colors.accent}20`} 
               label="Change Password" 
               onPress={() => navigation.navigate('ChangePassword')} 
               styles={styles}
            />
            
            <SectionHeader title="Preferences" styles={styles} />
            <MenuItem 
               icon="notifications-outline" 
               iconBg={`${colors.success}20`} 
               label="Notifications" 
               styles={styles}
            />
            <MenuItem 
               icon="moon-outline" 
               iconBg={`${colors.primaryLight}20`} 
               label="Dark Mode" 
               right={<Ionicons name={isDark ? "toggle" : "toggle-outline"} size={32} color={isDark ? colors.success : colors.textMuted} />}
               onPress={() => toggleTheme()}
               styles={styles}
            />
  
            <SectionHeader title="Support" styles={styles} />
            <MenuItem 
               icon="help-circle-outline" 
               iconBg="#7B6FA820" 
               label="Help Center" 
               onPress={() => navigation.navigate('HelpCentre')}
               styles={styles}
            />
            <MenuItem 
               icon="log-out-outline" 
               iconBg={`${colors.accent}20`} 
               label="Sign Out" 
               danger 
               onPress={() => supabase.auth.signOut()}
               styles={styles}
            />
         </View>
        </ScrollView>
      </SplashLoader>
    </SafeAreaView>
  );
}

const makeStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1 },
  header: { alignItems: 'center', paddingVertical: rs(30) },
  avatarContainer: { width: rs(80), height: rs(80), borderRadius: rs(40), marginBottom: rs(16), overflow: 'hidden' },
  avatarGradient: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: '#FFF', fontSize: rf(32), fontWeight: 'bold', fontFamily: 'Metropolis' },
  userName: { fontSize: rf(24), fontWeight: 'bold', fontFamily: 'PlayfairDisplay', marginBottom: rs(8) },
  auraBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: rs(12), paddingVertical: rs(6), borderRadius: rs(16), borderWidth: 1 },
  auraBadgeText: { fontSize: rf(12), fontWeight: 'bold', fontFamily: 'Metropolis' },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: rs(20), marginBottom: rs(30) },
  statItem: { alignItems: 'center', flex: 1 },
  statValue: { fontSize: rf(20), fontWeight: 'bold', fontFamily: 'PlayfairDisplay' },
  statLabel: { fontSize: rf(12), fontFamily: 'Metropolis', marginBottom: rs(8) },
  content: { paddingHorizontal: rs(20) },
  sectionHeader: { fontSize: rf(14), fontWeight: 'bold', fontFamily: 'Metropolis', marginTop: rs(24), marginBottom: rs(12), textTransform: 'uppercase', letterSpacing: 1 },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: rs(14), borderBottomWidth: 1 },
  menuIconContainer: { marginRight: rs(16) },
  menuIconCircle: { width: rs(40), height: rs(40), borderRadius: rs(20), justifyContent: 'center', alignItems: 'center' },
  menuTextBlock: { flex: 1 },
  menuLabel: { fontSize: rf(16), fontFamily: 'Metropolis-SemiBold' },
  menuSubtitle: { fontSize: rf(12), fontFamily: 'Metropolis', marginTop: rs(2) },
  menuRightSide: { marginLeft: rs(8) },
  planCard: { borderRadius: rs(24), padding: rs(20), marginBottom: rs(20) },
  planCardRow: { flexDirection: 'row', alignItems: 'center' },
  planCardLabel: { color: 'rgba(255,255,255,0.8)', fontSize: rf(12), fontFamily: 'Metropolis', marginBottom: rs(4) },
  planCardName: { color: '#FFF', fontSize: rf(22), fontWeight: 'bold', fontFamily: 'PlayfairDisplay' },
  planCardCycle: { color: 'rgba(255,255,255,0.8)', fontSize: rf(12), fontFamily: 'Metropolis', marginTop: rs(4) },
  planCardDays: { fontSize: rf(12), fontFamily: 'Metropolis', fontWeight: 'bold', marginTop: rs(8) },
  planCardActions: { alignItems: 'flex-end' },
  upgradeBtn: { backgroundColor: '#FFF', paddingHorizontal: rs(16), paddingVertical: rs(8), borderRadius: rs(12), marginBottom: rs(8) },
  upgradeBtnText: { color: '#000', fontSize: rf(14), fontWeight: 'bold', fontFamily: 'Metropolis' },
  manageText: { color: '#FFF', fontSize: rf(12), fontFamily: 'Metropolis', fontWeight: 'bold' },
  expiryWarning: { flexDirection: 'row', alignItems: 'center', marginTop: rs(16), paddingTop: rs(16), borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.2)' },
  expiryWarningText: { color: '#FFF', fontSize: rf(11), fontFamily: 'Metropolis', marginLeft: rs(8), flex: 1 },
});
