import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Dimensions, Animated, FlatList, TextInput, ActivityIndicator,
  LayoutAnimation, Platform, UIManager
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Modal from 'react-native-modal';
import { useAppStore } from '../../state/appStore';
import { supabase } from '../../lib/supabase';
import { PressableButton } from '../../components/PressableButton';

// Enable LayoutAnimation for Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const { width } = Dimensions.get('window');

// ─── Data ──────────────────────────────────────────────────────────────────

const EARN_ACTIONS = [
  { icon: '🍽️', label: 'Log a meal (delivered)',      pts: 10 },
  { icon: '✏️', label: 'Log a meal (manual)',           pts: 5  },
  { icon: '👟', label: 'Reach daily step goal',         pts: 15 },
  { icon: '🔥', label: 'Complete 7-day streak',         pts: 50 },
  { icon: '⭐', label: 'Aura Score above 80',           pts: 20 },
  { icon: '👥', label: 'Refer a friend',                pts: 100 },
  { icon: '🍔', label: 'Order a cheat meal',            pts: 2  },
  { icon: '👩‍⚕️', label: 'Book nutritionist consult',  pts: 10 },
  { icon: '🎉', label: 'Complete onboarding',           pts: 25 },
];

const REWARDS = [
  { id: '1', name: 'Wellora T-Shirt', desc: 'Premium cotton, Wellora logo', category: 'merchandise', emoji: '👕', pts: 500, stock: 45 },
  { id: '2', name: 'Wellora Cap', desc: 'Adjustable snapback', category: 'merchandise', emoji: '🧢', pts: 300, stock: 8 },
  { id: '3', name: 'Free Nutritionist Consult', desc: '1-on-1 session', category: 'fitness', emoji: '👩‍⚕️', pts: 1000, stock: null },
  { id: '4', name: '1 Month Premium', desc: 'Unlock all features', category: 'subscription', emoji: '💎', pts: 1500, stock: null },
  { id: '5', name: 'Wellness Retreat Ticket', desc: 'Day pass to local event', category: 'experience', emoji: '🧘‍♀️', pts: 4000, stock: 2 },
  { id: '6', name: 'Steel Water Bottle', desc: '750ml, double-wall', category: 'merchandise', emoji: '🍶', pts: 400, stock: 15 },
  { id: '7', name: 'Mystery Box', desc: 'Surprise goodies!', category: 'merchandise', emoji: '🎁', pts: 1000, stock: 5 },
];

type Reward = typeof REWARDS[0];

const TABS = ['All', 'Merchandise', 'Fitness', 'Experience', 'Subscription'];

// ─── Helpers ───────────────────────────────────────────────────────────────

const getTierInfo = (pts: number) => {
  if (pts >= 4000) return { name: '✨ Radiant', next: null, currentThreshold: 4000, nextThreshold: 4000, gradient: ['#7C3AED', '#FBBF24'] };
  if (pts >= 2000) return { name: '🔥 Thriving', next: 'Radiant', currentThreshold: 2000, nextThreshold: 4000, gradient: ['#FF6010', '#FF7A30'] };
  if (pts >= 1000) return { name: '⚡ Energized', next: 'Thriving', currentThreshold: 1000, nextThreshold: 2000, gradient: ['#3B82F6', '#60A5FA'] };
  if (pts >= 500)  return { name: '🌿 Green', next: 'Energized', currentThreshold: 500, nextThreshold: 1000, gradient: ['#04825F', '#10B981'] };
  return { name: '🌱 Seedling', next: 'Green', currentThreshold: 0, nextThreshold: 500, gradient: ['#7B6FA8', '#B0A8C8'] };
};

const getCategoryGradient = (cat: string) => {
  switch (cat) {
    case 'merchandise': return ['#0D2B1F', '#035646'];
    case 'fitness': return ['#1A0A3E', '#2D1F5A'];
    case 'experience': return ['#2D1500', '#7A3000'];
    case 'subscription': return ['#1A1A0A', '#5A5A00'];
    default: return ['#1A0A3E', '#2D1F5A'];
  }
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'pending': return { bg: '#7B6FA822', border: '#7B6FA855', text: '#B0A8C8', label: 'Processing' };
    case 'processing': return { bg: '#3B82F622', border: '#3B82F655', text: '#60A5FA', label: 'On its way 🚚' };
    case 'shipped': return { bg: '#06B6D422', border: '#06B6D455', text: '#22D3EE', label: 'Shipped' };
    case 'delivered': return { bg: '#04825F22', border: '#04825F55', text: '#10B981', label: 'Delivered ✅' };
    default: return { bg: '#7B6FA822', border: '#7B6FA855', text: '#B0A8C8', label: 'Unknown' };
  }
};

// ─── Main Component ────────────────────────────────────────────────────────

export default function RedeemScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { rewardPoints, userId, addRewardPoints } = useAppStore();
  const currentPoints = rewardPoints ?? 0;

  const [animatedPts, setAnimatedPts] = useState(0);
  const [isEarnOpen, setIsEarnOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState('All');
  
  // Modals & Redemptions
  const [selectedReward, setSelectedReward] = useState<Reward | null>(null);
  const [address, setAddress] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [redemptions, setRedemptions] = useState<any[]>([
    // Mock past redemption for UI
    // { id: 'r1', reward: REWARDS[0], date: 'Oct 12, 2026', status: 'delivered' }
  ]);

  // Points Animation
  useEffect(() => {
    let startTimestamp: number | null = null;
    const duration = 800;

    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / duration, 1);
      
      // Easing function: easeOutExpo
      const easeProgress = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      
      setAnimatedPts(Math.floor(easeProgress * currentPoints));
      
      if (progress < 1) {
        requestAnimationFrame(step);
      }
    };
    
    requestAnimationFrame(step);
  }, [currentPoints]);

  const toggleEarn = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIsEarnOpen(!isEarnOpen);
  };

  const handleRedeemPress = (reward: Reward) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSelectedReward(reward);
    setIsSuccess(false);
    setIsConfirming(false);
  };

  const handleConfirmRedeem = async () => {
    if (!selectedReward || !userId) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsConfirming(true);
    
    try {
      const { data } = await supabase
        .from('wellora_points')
        .select('points')
        .eq('user_id', userId);

      const userTotalPoints = data?.reduce((sum: number, row: any) => sum + row.points, 0) ?? 0;

      if (userTotalPoints < selectedReward.pts) {
        alert('Not enough points');
        setIsConfirming(false);
        return;
      }

      const { error: redemptionError } = await supabase
        .from('wellora_redemptions')
        .insert({
          user_id: userId,
          reward_id: selectedReward.id,
          points_spent: selectedReward.pts,
          delivery_address: selectedReward.category === 'merchandise' ? address : null,
          status: 'pending',
        });

      if (redemptionError) { 
        alert('Error processing redemption'); 
        setIsConfirming(false); 
        return; 
      }

      await supabase.from('wellora_points').insert({
        user_id: userId,
        points: -selectedReward.pts,
        action: 'redemption',
        description: `Redeemed: ${selectedReward.name} (-${selectedReward.pts} pts)`,
      });

      if (addRewardPoints) {
        addRewardPoints(-selectedReward.pts);
      }

      setRedemptions(prev => [
        { id: Math.random().toString(), reward: selectedReward, date: new Date().toLocaleDateString(), status: 'pending' },
        ...prev
      ]);
      
      setIsSuccess(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      alert('Something went wrong');
    } finally {
      setIsConfirming(false);
    }
  };

  const closeModal = () => {
    setSelectedReward(null);
    setIsSuccess(false);
  };

  const filteredRewards = activeFilter === 'All' 
    ? REWARDS 
    : REWARDS.filter(r => r.category.toLowerCase() === activeFilter.toLowerCase());

  const tier = getTierInfo(currentPoints);
  const tierProgress = tier.next 
    ? ((currentPoints - tier.currentThreshold) / (tier.nextThreshold - tier.currentThreshold)) * 100 
    : 100;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      
      {/* ── HEADER ── */}
      <View style={styles.headerRow}>
        <TouchableOpacity style={styles.headerIconWrapper} onPress={() => navigation.goBack()} hitSlop={{top:10,bottom:10,left:10,right:10}}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>🎁 Rewards</Text>
        <View style={styles.headerIconWrapper} />
      </View>

      <FlatList
        data={[{key: 'header'}, {key: 'tabs'}, {key: 'grid'}, {key: 'history'}]}
        keyExtractor={item => item.key}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 80 + insets.bottom }}
        renderItem={({ item }) => {
          
          if (item.key === 'header') {
            return (
              <>
                {/* ── POINTS HERO CARD ── */}
                <View style={styles.heroCardContainer}>
                  <LinearGradient colors={['#1A0A3E', '#2D1F5A', '#3D2A7A']} style={styles.heroCard}>
                    <View style={styles.heroCircle1} />
                    <View style={styles.heroCircle2} />
                    
                    <Text style={styles.heroLabel}>Your Wellora Points</Text>
                    
                    <View style={styles.pointsDisplay}>
                      <Text style={styles.pointsValue}>{animatedPts}</Text>
                      <Text style={styles.pointsUnit}>pts</Text>
                    </View>

                    <LinearGradient colors={tier.gradient as any} style={styles.tierPill}>
                      <Text style={styles.tierText}>{tier.name}</Text>
                    </LinearGradient>

                    {tier.next && (
                      <View style={styles.progressContainer}>
                        <Text style={styles.progressText}>{tier.nextThreshold - currentPoints} pts to {tier.next}</Text>
                        <View style={styles.progressBarBg}>
                          <View style={[styles.progressBarFill, { width: `${tierProgress}%`, backgroundColor: tier.gradient[1] }]} />
                        </View>
                      </View>
                    )}
                  </LinearGradient>
                </View>

                {/* ── HOW TO EARN POINTS ── */}
                <View style={styles.earnSection}>
                  <TouchableOpacity style={styles.earnHeader} onPress={toggleEarn} activeOpacity={0.8}>
                    <Text style={styles.earnTitle}>⚡ How to Earn Points</Text>
                    <Ionicons 
                      name="chevron-down" 
                      size={20} 
                      color="#FFF" 
                      style={{ transform: [{ rotate: isEarnOpen ? '180deg' : '0deg' }] }}
                    />
                  </TouchableOpacity>
                  
                  {isEarnOpen && (
                    <View style={styles.earnContent}>
                      {EARN_ACTIONS.map((action, idx) => (
                        <View key={idx} style={[styles.earnActionRow, idx === EARN_ACTIONS.length - 1 && { borderBottomWidth: 0 }]}>
                          <Text style={styles.earnActionLabel}>{action.icon}  {action.label}</Text>
                          <View style={styles.earnActionPill}>
                            <Text style={styles.earnActionPillText}>+{action.pts} pts</Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              </>
            );
          }

          if (item.key === 'tabs') {
            return (
              <ScrollView 
                horizontal 
                showsHorizontalScrollIndicator={false} 
                style={styles.tabsScroll}
                contentContainerStyle={styles.tabsContainer}
              >
                {TABS.map(tab => {
                  const isActive = activeFilter === tab;
                  return (
                    <PressableButton 
                      key={tab} 
                      onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setActiveFilter(tab); }}
                    >
                      {isActive ? (
                        <LinearGradient colors={['#035646', '#04825F']} style={[styles.filterTab, { borderWidth: 0 }]}>
                          <Text style={[styles.filterTabText, { color: '#FFF' }]}>{tab}</Text>
                        </LinearGradient>
                      ) : (
                        <View style={[styles.filterTab, { backgroundColor: '#14102B', borderColor: '#2D1F5A' }]}>
                          <Text style={styles.filterTabText}>{tab}</Text>
                        </View>
                      )}
                    </PressableButton>
                  );
                })}
              </ScrollView>
            );
          }

          if (item.key === 'grid') {
            return (
              <View style={styles.gridContainer}>
                {filteredRewards.map((reward, index) => {
                  const canAfford = currentPoints >= reward.pts;
                  
                  return (
                    <View key={reward.id} style={styles.rewardCardWrapper}>
                      <View style={styles.rewardCard}>
                        <LinearGradient colors={getCategoryGradient(reward.category) as any} style={styles.rewardImageArea}>
                          <Text style={styles.rewardEmoji}>{reward.emoji}</Text>
                          {reward.stock !== null && (
                            <View style={[styles.stockBadge, reward.stock <= 10 && { backgroundColor: '#EF4444' }]}>
                              <Text style={styles.stockText}>Only {reward.stock} left!</Text>
                            </View>
                          )}
                        </LinearGradient>
                        
                        <View style={styles.rewardContent}>
                          <Text style={styles.rewardName} numberOfLines={2}>{reward.name}</Text>
                          <Text style={styles.rewardDesc} numberOfLines={2}>{reward.desc}</Text>
                          
                          <View style={styles.rewardPointsRow}>
                            <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                              <Text style={styles.rewardPtsValue}>{reward.pts}</Text>
                              <Text style={styles.rewardPtsLabel}> pts</Text>
                            </View>
                            
                            <PressableButton 
                              style={[styles.redeemBtn, !canAfford && styles.redeemBtnDisabled]} 
                              disabled={!canAfford}
                              onPress={() => handleRedeemPress(reward)}
                            >
                              {canAfford ? (
                                <LinearGradient colors={['#035646', '#04825F']} style={styles.redeemBtnGradient}>
                                  <Text style={styles.redeemBtnText}>Redeem</Text>
                                </LinearGradient>
                              ) : (
                                <Text style={styles.redeemBtnDisabledText}>{reward.pts - currentPoints} more</Text>
                              )}
                            </PressableButton>
                          </View>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            );
          }

          if (item.key === 'history') {
            return (
              <View style={styles.historySection}>
                <Text style={styles.historyTitle}>My Redemptions</Text>
                
                {redemptions.length === 0 ? (
                  <Text style={styles.historyEmpty}>No redemptions yet. Start earning! 🎁</Text>
                ) : (
                  redemptions.map(r => {
                    const status = getStatusColor(r.status);
                    return (
                      <View key={r.id} style={styles.historyRow}>
                        <Text style={styles.historyEmoji}>{r.reward.emoji}</Text>
                        <View style={styles.historyInfo}>
                          <Text style={styles.historyName}>{r.reward.name}</Text>
                          <Text style={styles.historyDate}>{r.date}</Text>
                        </View>
                        <View style={[styles.historyStatusPill, { backgroundColor: status.bg, borderColor: status.border }]}>
                          <Text style={[styles.historyStatusText, { color: status.text }]}>{status.label}</Text>
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            );
          }
          return null;
        }}
      />

      {/* ── REDEEM CONFIRMATION MODAL ── */}
      <Modal
        isVisible={!!selectedReward}
        onBackdropPress={closeModal}
        style={styles.modal}
        avoidKeyboard
      >
        <View style={styles.modalContent}>
          {isSuccess ? (
            <View style={styles.successState}>
              <View style={styles.successIconCircle}>
                <Ionicons name="checkmark" size={40} color="#10B981" />
              </View>
              <Text style={styles.successTitle}>Redeemed! 🎉</Text>
              <Text style={styles.successDesc}>We'll process your order within 2-3 business days.</Text>
              <PressableButton style={styles.doneBtn} onPress={closeModal}>
                <Text style={styles.doneBtnText}>Done</Text>
              </PressableButton>
            </View>
          ) : (
            selectedReward && (
              <>
                <Text style={styles.modalEmoji}>{selectedReward.emoji}</Text>
                <Text style={styles.modalRewardName}>{selectedReward.name}</Text>
                <Text style={styles.modalCost}>This will cost {selectedReward.pts} pts</Text>
                <Text style={styles.modalRemaining}>You'll have {currentPoints - selectedReward.pts} pts left</Text>
                
                {selectedReward.category === 'merchandise' && (
                  <View style={styles.addressSection}>
                    <Text style={styles.addressLabel}>Deliver to:</Text>
                    <TextInput 
                      style={styles.addressInput}
                      placeholder="Enter shipping address..."
                      placeholderTextColor="#7B6FA8"
                      value={address}
                      onChangeText={setAddress}
                    />
                  </View>
                )}

                <PressableButton 
                  style={styles.confirmBtn} 
                  onPress={handleConfirmRedeem}
                  disabled={isConfirming}
                >
                  <LinearGradient colors={['#035646', '#04825F']} style={styles.confirmBtnGradient}>
                    {isConfirming ? <ActivityIndicator color="#FFF" /> : <Text style={styles.confirmBtnText}>Confirm Redeem</Text>}
                  </LinearGradient>
                </PressableButton>
                <TouchableOpacity style={styles.cancelBtn} onPress={closeModal} disabled={isConfirming}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
              </>
            )
          )}
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0618' },
  
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  headerIconWrapper: { width: 40, alignItems: 'center' },
  headerTitle: { fontFamily: 'PlayfairDisplay', fontSize: 26, color: '#FFF' },

  heroCardContainer: { marginHorizontal: 16, marginTop: 16 },
  heroCard: { borderRadius: 28, borderWidth: 1, borderColor: 'rgba(167,139,250,0.3)', padding: 24, overflow: 'hidden', alignItems: 'center' },
  heroCircle1: { position: 'absolute', width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(167,139,250,0.08)', top: -40, right: -40 },
  heroCircle2: { position: 'absolute', width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(167,139,250,0.05)', bottom: -20, left: 20 },
  heroLabel: { fontFamily: 'Metropolis-SemiBold', fontSize: 13, color: '#A78BFA' },
  pointsDisplay: { flexDirection: 'row', alignItems: 'baseline', marginTop: 4 },
  pointsValue: { fontFamily: 'PlayfairDisplay', fontSize: 64, color: '#FFF' },
  pointsUnit: { fontFamily: 'Metropolis-SemiBold', fontSize: 18, color: '#A78BFA', marginLeft: 8 },
  tierPill: { borderRadius: 20, paddingHorizontal: 16, paddingVertical: 6, marginTop: 8 },
  tierText: { fontFamily: 'PlayfairDisplay-Italic', fontSize: 14, color: '#FFF' },
  progressContainer: { width: '100%', marginTop: 16, alignItems: 'center' },
  progressText: { fontFamily: 'Metropolis', fontSize: 12, color: 'rgba(255,255,255,0.5)' },
  progressBarBg: { width: '80%', height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.1)', marginTop: 8, overflow: 'hidden' },
  progressBarFill: { height: '100%', borderRadius: 2 },

  earnSection: { marginHorizontal: 16, marginTop: 16 },
  earnHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
  earnTitle: { fontFamily: 'Metropolis-SemiBold', fontSize: 14, color: '#FFF' },
  earnContent: { backgroundColor: '#14102B', borderRadius: 16, padding: 14, marginTop: 8 },
  earnActionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#1E1445' },
  earnActionLabel: { fontFamily: 'Metropolis', fontSize: 13, color: '#FFF' },
  earnActionPill: { backgroundColor: '#04825F22', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 4 },
  earnActionPillText: { fontFamily: 'Metropolis-SemiBold', fontSize: 12, color: '#04825F' },

  tabsScroll: { marginTop: 20 },
  tabsContainer: { paddingHorizontal: 16, gap: 10 },
  filterTab: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  filterTabText: { fontFamily: 'Metropolis', fontSize: 13, color: '#7B6FA8' },

  gridContainer: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 10, marginTop: 12 },
  rewardCardWrapper: { width: '50%', paddingHorizontal: 6, paddingVertical: 6 },
  rewardCard: { flex: 1, backgroundColor: '#14102B', borderRadius: 20, borderWidth: 1.5, borderColor: '#2D1F5A', overflow: 'hidden' },
  rewardImageArea: { height: 120, alignItems: 'center', justifyContent: 'center' },
  rewardEmoji: { fontSize: 52 },
  stockBadge: { position: 'absolute', top: 8, right: 8, backgroundColor: '#7B6FA8', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  stockText: { fontFamily: 'Metropolis-SemiBold', fontSize: 10, color: '#FFF' },
  rewardContent: { padding: 12, flex: 1, justifyContent: 'space-between' },
  rewardName: { fontFamily: 'Metropolis-SemiBold', fontSize: 14, color: '#FFF' },
  rewardDesc: { fontFamily: 'Metropolis', fontSize: 11, color: '#7B6FA8', marginTop: 4, height: 30 },
  rewardPointsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 10 },
  rewardPtsValue: { fontFamily: 'PlayfairDisplay', fontSize: 20, color: '#A78BFA' },
  rewardPtsLabel: { fontFamily: 'Metropolis', fontSize: 12, color: '#7B6FA8' },
  redeemBtn: { borderRadius: 12, overflow: 'hidden' },
  redeemBtnGradient: { paddingHorizontal: 10, paddingVertical: 6 },
  redeemBtnText: { fontFamily: 'Metropolis-SemiBold', fontSize: 12, color: '#FFF', textAlign: 'center' },
  redeemBtnDisabled: { backgroundColor: '#1E1445', borderWidth: 1, borderColor: '#2D1F5A', paddingHorizontal: 10, paddingVertical: 6 },
  redeemBtnDisabledText: { fontFamily: 'Metropolis-SemiBold', fontSize: 12, color: '#7B6FA8', textAlign: 'center' },

  historySection: { marginHorizontal: 16, marginTop: 30 },
  historyTitle: { fontFamily: 'PlayfairDisplay', fontSize: 18, color: '#FFF', marginBottom: 12 },
  historyEmpty: { fontFamily: 'Metropolis', fontSize: 13, color: '#7B6FA8' },
  historyRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#14102B', padding: 12, borderRadius: 16, marginBottom: 8 },
  historyEmoji: { fontSize: 24, marginRight: 12 },
  historyInfo: { flex: 1 },
  historyName: { fontFamily: 'Metropolis-SemiBold', fontSize: 14, color: '#FFF' },
  historyDate: { fontFamily: 'Metropolis', fontSize: 11, color: '#7B6FA8', marginTop: 2 },
  historyStatusPill: { borderWidth: 1, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  historyStatusText: { fontFamily: 'Metropolis-SemiBold', fontSize: 11 },

  modal: { margin: 0, justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#14102B', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40, alignItems: 'center' },
  modalEmoji: { fontSize: 64, marginBottom: 16 },
  modalRewardName: { fontFamily: 'PlayfairDisplay', fontSize: 22, color: '#FFF', textAlign: 'center', marginBottom: 8 },
  modalCost: { fontFamily: 'Metropolis', fontSize: 14, color: '#B0A8C8', textAlign: 'center' },
  modalRemaining: { fontFamily: 'Metropolis', fontSize: 12, color: '#7B6FA8', textAlign: 'center', marginTop: 4 },
  addressSection: { width: '100%', marginTop: 20 },
  addressLabel: { fontFamily: 'Metropolis', fontSize: 13, color: '#FFF', marginBottom: 8 },
  addressInput: { backgroundColor: '#1E1445', borderRadius: 12, padding: 14, color: '#FFF', fontFamily: 'Metropolis' },
  confirmBtn: { width: '100%', marginTop: 24, borderRadius: 16, overflow: 'hidden' },
  confirmBtnGradient: { height: 50, justifyContent: 'center', alignItems: 'center' },
  confirmBtnText: { fontFamily: 'Metropolis-SemiBold', fontSize: 16, color: '#FFF' },
  cancelBtn: { marginTop: 16, padding: 8 },
  cancelBtnText: { fontFamily: 'Metropolis-SemiBold', fontSize: 14, color: '#7B6FA8' },
  
  successState: { alignItems: 'center', width: '100%', paddingVertical: 20 },
  successIconCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#04825F22', justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  successTitle: { fontFamily: 'PlayfairDisplay', fontSize: 24, color: '#FFF', marginBottom: 12 },
  successDesc: { fontFamily: 'Metropolis', fontSize: 14, color: '#B0A8C8', textAlign: 'center', marginBottom: 30, lineHeight: 20 },
  doneBtn: { width: '100%', backgroundColor: '#1E1445', height: 50, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  doneBtnText: { fontFamily: 'Metropolis-SemiBold', fontSize: 16, color: '#FFF' },
});
