import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Image, Modal, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import Animated, { FadeInDown, FadeInUp, useSharedValue, useAnimatedStyle, withSpring, withSequence, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

import { useAppStore } from '../../state/appStore';
import { useTheme } from '../../theme/useTheme';
import { rs, SPACING, FONT, RADIUS, ICON } from '../../utils/responsive';
import { PressableButton } from '../../components/PressableButton';

// ─── Tier config ──────────────────────────────────────────────────────────────

const TIERS = [
  { name: 'Bronze',   min: 0,    max: 499,  color: '#CD7F32', gradient: ['#7A4100', '#CD7F32'] as const },
  { name: 'Silver',   min: 500,  max: 1499, color: '#C0C0C0', gradient: ['#666', '#C0C0C0'] as const },
  { name: 'Gold',     min: 1500, max: 2999, color: '#FBBF24', gradient: ['#92400E', '#FBBF24'] as const },
  { name: 'Platinum', min: 3000, max: 99999,color: '#A78BFA', gradient: ['#5B21B6', '#A78BFA'] as const },
];

function getTier(pts: number) {
  return TIERS.find(t => pts >= t.min && pts <= t.max) ?? TIERS[0];
}
function getNextTier(pts: number) {
  const idx = TIERS.findIndex(t => pts >= t.min && pts <= t.max);
  return idx < TIERS.length - 1 ? TIERS[idx + 1] : null;
}

// ─── Merchandise catalogue ────────────────────────────────────────────────────

const MERCH = [
  {
    id: 'm1',
    name: 'Wellora Water Bottle',
    desc: 'Premium matte black, 750ml double-wall insulated',
    pts: 300,
    image: { uri: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=400&h=400&fit=crop&auto=format' },
    tag: 'Best Seller',
    tagColor: '#04825F',
  },
  {
    id: 'm2',
    name: 'Resistance Bands Set',
    desc: '5 resistance levels · Carrying pouch included',
    pts: 500,
    image: { uri: 'https://images.unsplash.com/photo-1598289431512-b97b0917affc?w=400&h=400&fit=crop&auto=format' },
    tag: 'Popular',
    tagColor: '#7C3AED',
  },
  {
    id: 'm3',
    name: 'Wellora T-Shirt',
    desc: 'Breathable athletic fabric · Dark green',
    pts: 750,
    image: { uri: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=400&h=400&fit=crop&auto=format' },
    tag: 'New',
    tagColor: '#FF6010',
  },
  {
    id: 'm4',
    name: 'Premium Shaker Bottle',
    desc: 'Leak-proof · Metal lid · 700ml',
    pts: 400,
    image: { uri: 'https://images.unsplash.com/photo-1593095948071-474c5cc2989d?w=400&h=400&fit=crop&auto=format' },
    tag: null,
    tagColor: '',
  },
  {
    id: 'm5',
    name: 'Wellora Yoga Mat',
    desc: 'Non-slip · 6mm thick · Carrying strap',
    pts: 1000,
    image: { uri: 'https://images.unsplash.com/photo-1599447421416-3414500d18a5?w=400&h=400&fit=crop&auto=format' },
    tag: 'Premium',
    tagColor: '#FBBF24',
  },
  {
    id: 'm6',
    name: 'Wellora Cap',
    desc: 'Snapback · Embroidered logo · Adjustable',
    pts: 350,
    image: { uri: 'https://images.unsplash.com/photo-1588850561407-ed78c282e89b?w=400&h=400&fit=crop&auto=format' },
    tag: null,
    tagColor: '',
  },
];

// ─── Merch Card ───────────────────────────────────────────────────────────────

function MerchCard({ item, userPoints, onRedeem, index }: {
  item: typeof MERCH[0]; userPoints: number; onRedeem: (item: typeof MERCH[0]) => void; index: number;
}) {
  const canAfford = userPoints >= item.pts;
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 80).springify().damping(14)}
      style={[animStyle, { width: '47%', marginBottom: SPACING.md }]}
    >
      <TouchableOpacity
        onPressIn={() => { scale.value = withSpring(0.97); }}
        onPressOut={() => { scale.value = withSpring(1); }}
        onPress={() => canAfford && onRedeem(item)}
        activeOpacity={1}
        style={[styles.card, { opacity: canAfford ? 1 : 0.6 }]}
      >
        {/* Image */}
        <View style={styles.cardImageWrap}>
          <Image source={item.image} style={styles.cardImage} resizeMode="contain" />
          {item.tag && (
            <View style={[styles.tagBadge, { backgroundColor: item.tagColor }]}>
              <Text style={styles.tagText}>{item.tag}</Text>
            </View>
          )}
          {!canAfford && (
            <View style={styles.lockOverlay}>
              <Ionicons name="lock-closed" size={ICON.md} color="rgba(255,255,255,0.9)" />
            </View>
          )}
        </View>

        {/* Info */}
        <View style={styles.cardBody}>
          <Text style={styles.cardName} numberOfLines={1}>{item.name}</Text>
          <Text style={styles.cardDesc} numberOfLines={2}>{item.desc}</Text>

          <View style={styles.cardFooter}>
            <View style={styles.ptsPill}>
              <MaterialIcons name="stars" size={ICON.xs} color="#FBBF24" />
              <Text style={styles.ptsText}>{item.pts} pts</Text>
            </View>
            {canAfford ? (
              <PressableButton style={styles.redeemBtn} onPress={() => onRedeem(item)}>
                <LinearGradient colors={['#035646', '#04825F']} style={styles.redeemBtnGrad}>
                  <Text style={styles.redeemBtnText}>Redeem</Text>
                </LinearGradient>
              </PressableButton>
            ) : (
              <View style={styles.needMorePill}>
                <Text style={styles.needMoreText}>{item.pts - userPoints} more</Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function RedeemScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  let tabBarHeight = 0;
  try {
    tabBarHeight = useBottomTabBarHeight();
  } catch (e) {
    tabBarHeight = 80;
  }
  const { colors } = useTheme();
  const { rewardPoints, userName } = useAppStore();
  const pts = rewardPoints ?? 0;
  const tier = getTier(pts);
  const nextTier = getNextTier(pts);
  const tierProgress = nextTier
    ? ((pts - tier.min) / (nextTier.min - tier.min)) * 100
    : 100;

  const [confirmItem, setConfirmItem] = useState<typeof MERCH[0] | null>(null);
  const [redeemed, setRedeemed] = useState(false);

  const handleRedeem = (item: typeof MERCH[0]) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setConfirmItem(item);
    setRedeemed(false);
  };

  const confirmRedeem = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setRedeemed(true);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <LinearGradient
        colors={['#0D1F12', '#1A3A2A', '#035646']}
        style={[styles.header, { paddingTop: insets.top + 8 }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={ICON.md} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Wellora Rewards</Text>
        <View style={{ width: ICON.md }} />
      </LinearGradient>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: tabBarHeight + insets.bottom + 24 }}>

        {/* Points Hero */}
        <Animated.View entering={FadeInUp.springify().damping(14)}>
          <LinearGradient colors={tier.gradient} style={styles.pointsHero}>
            <View style={styles.tierBadge}>
              <MaterialIcons name="stars" size={ICON.sm} color={tier.color} />
              <Text style={[styles.tierLabel, { color: tier.color }]}>{tier.name} Member</Text>
            </View>
            <Text style={styles.ptsBalance}>{pts.toLocaleString()}</Text>
            <Text style={styles.ptsBalanceLabel}>Wellora Points</Text>

            {nextTier && (
              <View style={styles.tierProgressWrap}>
                <View style={styles.tierProgressBg}>
                  <View style={[styles.tierProgressFill, { width: `${Math.min(tierProgress, 100)}%` }]} />
                </View>
                <Text style={styles.tierProgressLabel}>
                  {nextTier.min - pts} pts to {nextTier.name}
                </Text>
              </View>
            )}
          </LinearGradient>
        </Animated.View>

        {/* How to Earn */}
        <View style={styles.earnSection}>
          <Text style={styles.sectionTitle}>How to Earn Points</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: SPACING.sm, paddingHorizontal: SPACING.md }}>
            {[
              { icon: 'restaurant-outline', label: 'Log Meals', pts: '+10 pts' },
              { icon: 'footsteps-outline', label: 'Hit Step Goal', pts: '+20 pts' },
              { icon: 'flame-outline', label: '7-Day Streak', pts: '+50 pts' },
              { icon: 'sparkles-outline', label: 'Aura Score 80+', pts: '+30 pts' },
              { icon: 'star-outline', label: 'Perfect Aura', pts: '+100 pts' },
            ].map((e, i) => (
              <View key={i} style={styles.earnChip}>
                <Ionicons name={e.icon as any} size={ICON.sm} color="#04825F" />
                <Text style={styles.earnChipLabel}>{e.label}</Text>
                <Text style={styles.earnChipPts}>{e.pts}</Text>
              </View>
            ))}
          </ScrollView>
        </View>

        {/* Merchandise */}
        <View style={{ paddingHorizontal: SPACING.md }}>
          <Text style={styles.sectionTitle}>Redeem Merchandise</Text>
          <View style={styles.grid}>
            {MERCH.map((item, index) => (
              <MerchCard
                key={item.id}
                item={item}
                userPoints={pts}
                onRedeem={handleRedeem}
                index={index}
              />
            ))}
          </View>
        </View>
      </ScrollView>

      {/* Confirm Modal */}
      <Modal visible={!!confirmItem} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <Animated.View entering={FadeInUp.springify().damping(14)} style={styles.modalBox}>
            {!redeemed ? (
              <>
                <MaterialIcons name="card-giftcard" size={rs(48)} color="#04825F" style={{ marginBottom: SPACING.md }} />
                <Text style={styles.modalTitle}>Confirm Redemption</Text>
                <Text style={styles.modalDesc}>
                  Redeem <Text style={{ color: '#04825F', fontFamily: 'Metropolis-SemiBold' }}>{confirmItem?.name}</Text> for{' '}
                  <Text style={{ color: '#FBBF24', fontFamily: 'Metropolis-SemiBold' }}>{confirmItem?.pts} pts</Text>?
                </Text>
                <Text style={styles.modalBalance}>Your balance: {pts} pts → {pts - (confirmItem?.pts ?? 0)} pts</Text>
                <View style={styles.modalBtns}>
                  <TouchableOpacity style={styles.cancelBtn} onPress={() => setConfirmItem(null)}>
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <PressableButton style={styles.confirmBtn} onPress={confirmRedeem}>
                    <LinearGradient colors={['#035646', '#04825F']} style={styles.confirmBtnGrad}>
                      <Text style={styles.confirmBtnText}>Confirm</Text>
                    </LinearGradient>
                  </PressableButton>
                </View>
              </>
            ) : (
              <>
                <Text style={{ fontSize: rs(56), marginBottom: SPACING.md }}>🎉</Text>
                <Text style={styles.modalTitle}>Redeemed!</Text>
                <Text style={styles.modalDesc}>
                   Your <Text style={{ color: '#04825F' }}>{confirmItem?.name}</Text> is on its way.
                 </Text>
                <Text style={styles.modalDesc}>
                  We'll notify you when it ships.
                </Text>
                <PressableButton style={[styles.confirmBtn, { marginTop: SPACING.lg, width: '100%' }]} onPress={() => setConfirmItem(null)}>
                  <LinearGradient colors={['#035646', '#04825F']} style={styles.confirmBtnGrad}>
                    <Text style={styles.confirmBtnText}>Done</Text>
                  </LinearGradient>
                </PressableButton>
              </>
            )}
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg, paddingBottom: SPACING.lg,
  },
  backBtn: { padding: rs(6) },
  headerTitle: { fontFamily: 'PlayfairDisplay', fontSize: FONT.h3, color: '#FFF' },

  pointsHero: {
    margin: SPACING.md, borderRadius: RADIUS.xl,
    padding: SPACING.xl, alignItems: 'center',
    elevation: 8, shadowColor: '#04825F', shadowRadius: rs(16), shadowOpacity: 0.4,
  },
  tierBadge: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, marginBottom: SPACING.sm },
  tierLabel: { fontFamily: 'Metropolis-SemiBold', fontSize: FONT.sm },
  ptsBalance: { fontFamily: 'PlayfairDisplay', fontSize: rs(52), color: '#FFF' },
  ptsBalanceLabel: { fontFamily: 'Metropolis', fontSize: FONT.sm, color: 'rgba(255,255,255,0.7)', marginTop: rs(2) },
  tierProgressWrap: { width: '100%', marginTop: SPACING.md },
  tierProgressBg: { height: rs(6), backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: rs(3), overflow: 'hidden' },
  tierProgressFill: { height: '100%', backgroundColor: '#FFF', borderRadius: rs(3) },
  tierProgressLabel: { fontFamily: 'Metropolis', fontSize: FONT.xs, color: 'rgba(255,255,255,0.7)', textAlign: 'center', marginTop: SPACING.xs },

  earnSection: { marginVertical: SPACING.md },
  sectionTitle: { fontFamily: 'PlayfairDisplay', fontSize: FONT.xl, color: '#FFF', paddingHorizontal: SPACING.md, marginBottom: SPACING.md },
  earnChip: {
    backgroundColor: '#14102B', borderRadius: RADIUS.lg, borderWidth: 1, borderColor: '#2D1F5A',
    padding: SPACING.md, alignItems: 'center', gap: SPACING.xs, minWidth: rs(90),
  },
  earnChipLabel: { fontFamily: 'Metropolis', fontSize: FONT.xs, color: '#B0A8C8', textAlign: 'center' },
  earnChipPts: { fontFamily: 'Metropolis-SemiBold', fontSize: FONT.sm, color: '#04825F' },

  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },

  card: {
    backgroundColor: '#14102B', borderRadius: RADIUS.xl,
    borderWidth: 1, borderColor: '#2D1F5A', overflow: 'hidden',
  },
  cardImageWrap: { height: rs(130), backgroundColor: '#FFF', position: 'relative' },
  cardImage: { width: '100%', height: '100%' },
  tagBadge: {
    position: 'absolute', top: SPACING.xs, left: SPACING.xs,
    borderRadius: RADIUS.full, paddingHorizontal: SPACING.xs + rs(2), paddingVertical: rs(3),
  },
  tagText: { fontFamily: 'Metropolis-SemiBold', fontSize: FONT.xs - rs(1), color: '#FFF' },
  lockOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(10,6,24,0.65)',
    justifyContent: 'center', alignItems: 'center',
  },
  cardBody: { padding: SPACING.sm },
  cardName: { fontFamily: 'Metropolis-SemiBold', fontSize: FONT.sm, color: '#FFF', marginBottom: rs(2) },
  cardDesc: { fontFamily: 'Metropolis', fontSize: FONT.xs, color: '#7B6FA8', lineHeight: FONT.xs * 1.5, marginBottom: SPACING.sm },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ptsPill: { flexDirection: 'row', alignItems: 'center', gap: rs(3) },
  ptsText: { fontFamily: 'Metropolis-SemiBold', fontSize: FONT.xs, color: '#FBBF24' },
  redeemBtn: { borderRadius: RADIUS.sm, overflow: 'hidden' },
  redeemBtnGrad: { paddingHorizontal: SPACING.sm, paddingVertical: rs(5) },
  redeemBtnText: { fontFamily: 'Metropolis-SemiBold', fontSize: FONT.xs, color: '#FFF' },
  needMorePill: {
    backgroundColor: 'rgba(123,111,168,0.15)', borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.xs, paddingVertical: rs(4),
  },
  needMoreText: { fontFamily: 'Metropolis', fontSize: FONT.xs - rs(1), color: '#7B6FA8' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center', padding: SPACING.lg },
  modalBox: {
    backgroundColor: '#14102B', borderRadius: RADIUS.xl, padding: SPACING.xl,
    width: '100%', alignItems: 'center', borderWidth: 1, borderColor: '#2D1F5A',
  },
  modalTitle: { fontFamily: 'PlayfairDisplay', fontSize: FONT.h3, color: '#FFF', marginBottom: SPACING.sm, textAlign: 'center' },
  modalDesc: { fontFamily: 'Metropolis', fontSize: FONT.md, color: '#B0A8C8', textAlign: 'center', lineHeight: FONT.md * 1.6, marginBottom: SPACING.sm },
  modalBalance: { fontFamily: 'Metropolis', fontSize: FONT.sm, color: '#7B6FA8', marginBottom: SPACING.lg },
  modalBtns: { flexDirection: 'row', gap: SPACING.md, width: '100%' },
  cancelBtn: {
    flex: 1, height: rs(44), borderRadius: RADIUS.md,
    backgroundColor: '#1E1445', borderWidth: 1, borderColor: '#2D1F5A',
    justifyContent: 'center', alignItems: 'center',
  },
  cancelBtnText: { fontFamily: 'Metropolis-SemiBold', fontSize: FONT.md, color: '#7B6FA8' },
  confirmBtn: { flex: 1, borderRadius: RADIUS.md, overflow: 'hidden' },
  confirmBtnGrad: { height: rs(44), justifyContent: 'center', alignItems: 'center' },
  confirmBtnText: { fontFamily: 'Metropolis-SemiBold', fontSize: FONT.md, color: '#FFF' },
});
