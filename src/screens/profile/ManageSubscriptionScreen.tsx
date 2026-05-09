import React, { useState, useEffect, useMemo } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  ActivityIndicator,
  Alert,
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { differenceInDays, format } from 'date-fns';

import { supabase } from '../../lib/supabase';
import { useAppStore } from '../../state/appStore';
import { useTheme } from '../../theme/useTheme';
import { rs, rf, ICON } from '../../utils/responsive';

export default function ManageSubscriptionScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  let tabBarHeight = 0;
  try {
    tabBarHeight = useBottomTabBarHeight();
  } catch (e) {
    tabBarHeight = 80;
  }
  
  const { userPlan, userId, trialEndDate } = useAppStore();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [loading, setLoading] = useState(true);
  const [subData, setSubData] = useState<any>(null);

  useEffect(() => {
    fetchData();
  }, [userId]);

  const fetchData = async () => {
    if (!userId) { setLoading(false); return; }
    try {
      const { data: sub } = await supabase.from('subscriptions').select('*').eq('user_id', userId).single();
      if (sub) {
        setSubData(sub);
      } else {
        // Fallback Mock Data
        let eDate = trialEndDate || new Date(Date.now() + 86400000 * 30).toISOString();
        setSubData({
          plan: userPlan || 'basic',
          status: 'active',
          start_date: new Date().toISOString(),
          end_date: eDate,
          billing_cycle: 'monthly'
        });
      }
    } catch (e) {
      console.log(e);
    } finally {
      setLoading(false);
    }
  };

  const triggerHaptic = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

  const handleCancel = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    Alert.alert(
      "Cancel Subscription",
      "Are you sure? You'll lose access to premium features at the end of your billing period.",
      [
        { text: "Keep Subscription", style: "cancel" },
        { 
          text: "Cancel", 
          style: "destructive", 
          onPress: async () => {
            await supabase.from('subscriptions').update({ status: 'cancelled' }).eq('user_id', userId);
            setSubData({ ...subData, status: 'cancelled' });
          }
        }
      ]
    );
  };

  const handleSwitchCycle = () => {
    triggerHaptic();
    const newCycle = subData?.billing_cycle === 'monthly' ? 'weekly' : 'monthly';
    Alert.alert(
      "Switch Billing Cycle",
      `Are you sure you want to switch your billing cycle to ${newCycle}? The change will take effect on your next billing date.`,
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Switch", 
          onPress: async () => {
            // Update Supabase
            await supabase.from('subscriptions').update({ billing_cycle: newCycle }).eq('user_id', userId);
            setSubData({ ...subData, billing_cycle: newCycle });
            Alert.alert("Success", `Billing cycle switched to ${newCycle}.`);
          }
        }
      ]
    );
  };

  const handleViewInvoice = () => {
    triggerHaptic();
    Alert.alert("Invoices", "This feature is coming soon!");
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color={colors.primary} /></View>;
  }

  // Visual Mappings
  const getPlanDetails = () => {
    const p = subData?.plan || userPlan || 'trial';
    if (p === 'premiumPlus') return { name: 'Premium Plus', color: '#7C3AED' };
    if (p === 'premium') return { name: 'Premium', color: '#FBBF24' };
    if (p === 'basic') return { name: 'Basic', color: colors.success };
    return { name: 'Trial', color: colors.textSecondary };
  };

  const planVis = getPlanDetails();
  const daysLeft = subData ? differenceInDays(new Date(subData.end_date), new Date()) : 0;
  
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <StatusBar 
        backgroundColor={colors.background} 
        barStyle={isDark ? 'light-content' : 'dark-content'} 
        translucent={false}
      />
      <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => { triggerHaptic(); navigation.goBack(); }}>
          <Ionicons name="arrow-back" size={ICON.md} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Manage Subscription</Text>
      </View>

      <ScrollView 
        contentContainerStyle={[styles.scrollContent, { paddingBottom: tabBarHeight + insets.bottom + 24 }]} 
        showsVerticalScrollIndicator={false}
      >
        
        {/* CURRENT PLAN CARD */}
        <View style={[styles.planCard, { borderColor: planVis.color }]}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.cardTitle}>Current Plan</Text>
              <View style={{flexDirection: 'row', alignItems: 'center', marginTop: 4}}>
                <Text style={[styles.planNameText, { color: planVis.color }]}>{planVis.name}</Text>
                <View style={[styles.badge, { backgroundColor: `${planVis.color}20`, borderColor: planVis.color }]}>
                  <Text style={[styles.badgeText, { color: planVis.color }]}>{subData?.billing_cycle}</Text>
                </View>
              </View>
            </View>
            <View style={[styles.statusPill, { backgroundColor: subData?.status === 'active' ? `${colors.success}20` : `${colors.accent}20` }]}>
              <Text style={[styles.statusPillText, { color: subData?.status === 'active' ? colors.success : colors.accent }]}>
                {subData?.status?.toUpperCase()}
              </Text>
            </View>
          </View>

          <View style={styles.dateRow}>
            <View>
              <Text style={styles.dateLabel}>Next Billing Date</Text>
              <Text style={styles.dateValue}>{format(new Date(subData?.end_date || new Date()), 'MMM do, yyyy')}</Text>
            </View>
          </View>

          <View style={[styles.countdownBox, { backgroundColor: `${colors.primary}10` }]}>
            <Ionicons name="time-outline" size={16} color={colors.primary} style={{marginRight: 6}} />
            <Text style={[styles.countdownText, { color: colors.primary }]}>{Math.max(0, daysLeft)} days remaining in billing cycle</Text>
          </View>
        </View>

        {/* QUICK ACTIONS */}
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionsContainer}>
          
          <TouchableOpacity style={styles.actionBtn} onPress={() => { triggerHaptic(); navigation.navigate('PlanSelection'); }}>
            <Ionicons name="arrow-up-circle-outline" size={24} color={colors.success} style={{marginRight: 12}} />
            <View style={{ flex: 1 }}>
              <Text style={styles.actionTitle}>Upgrade Plan</Text>
              <Text style={styles.actionDesc}>Get more features & benefits</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionBtn} onPress={handleSwitchCycle}>
            <Ionicons name="calendar-outline" size={24} color="#7C3AED" style={{marginRight: 12}} />
            <View style={{ flex: 1 }}>
              <Text style={styles.actionTitle}>Switch Billing Cycle</Text>
              <Text style={styles.actionDesc}>Change between weekly/monthly</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionBtn} onPress={handleViewInvoice}>
            <Ionicons name="document-text-outline" size={24} color={colors.accent} style={{marginRight: 12}} />
            <View style={{ flex: 1 }}>
              <Text style={styles.actionTitle}>View Invoice</Text>
              <Text style={styles.actionDesc}>Download past billing statements</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
          </TouchableOpacity>

          {subData?.status === 'active' && subData?.plan !== 'trial' && (
            <TouchableOpacity style={styles.actionBtn} onPress={handleCancel}>
              <Ionicons name="close-circle-outline" size={24} color={colors.accent} style={{marginRight: 12}} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.actionTitle, { color: colors.accent }]}>Cancel Subscription</Text>
                <Text style={styles.actionDesc}>Stop automatic renewal</Text>
              </View>
            </TouchableOpacity>
          )}

        </View>

      </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background },
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingHorizontal: rs(20), 
    paddingBottom: rs(20), 
    borderBottomWidth: 1,
    borderBottomColor: colors.border
  },
  backBtn: { marginRight: rs(16) },
  headerTitle: { fontFamily: 'PlayfairDisplay', fontSize: rf(24), fontWeight: 'bold', color: colors.text },
  scrollContent: { padding: rs(20) },
  
  planCard: { 
    borderRadius: rs(20), 
    padding: rs(20), 
    borderWidth: 1, 
    marginBottom: rs(30),
    backgroundColor: colors.card
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: rs(20) },
  cardTitle: { fontFamily: 'Metropolis', fontSize: rf(13), marginBottom: rs(4), color: colors.textSecondary },
  planNameText: { fontFamily: 'PlayfairDisplay', fontSize: rf(24), fontWeight: 'bold', marginRight: rs(10) },
  badge: { borderWidth: 1, paddingHorizontal: rs(8), paddingVertical: rs(2), borderRadius: rs(6) },
  badgeText: { fontFamily: 'Metropolis', fontSize: rf(10), fontWeight: 'bold', textTransform: 'uppercase' },
  statusPill: { paddingHorizontal: rs(12), paddingVertical: rs(6), borderRadius: rs(12) },
  statusPillText: { fontFamily: 'Metropolis', fontSize: rf(12), fontWeight: 'bold' },
  dateRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: rs(20) },
  dateLabel: { fontFamily: 'Metropolis', fontSize: rf(12), marginBottom: rs(4), color: colors.textSecondary },
  dateValue: { fontFamily: 'Metropolis', fontSize: rf(15), fontWeight: 'bold', color: colors.text },
  countdownBox: { padding: rs(12), borderRadius: rs(12), flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  countdownText: { fontFamily: 'Metropolis', fontSize: rf(13), fontWeight: 'bold' },

  sectionTitle: { fontFamily: 'PlayfairDisplay', fontSize: rf(18), fontWeight: 'bold', marginBottom: rs(16), color: colors.text },
  actionsContainer: { gap: rs(12) },
  actionBtn: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    padding: rs(16), 
    borderRadius: rs(16), 
    borderWidth: 1,
    backgroundColor: colors.card,
    borderColor: colors.border
  },
  actionTitle: { fontFamily: 'Metropolis-SemiBold', fontSize: rf(15), marginBottom: rs(2), color: colors.text },
  actionDesc: { fontFamily: 'Metropolis', fontSize: rf(12), color: colors.textSecondary },
});
