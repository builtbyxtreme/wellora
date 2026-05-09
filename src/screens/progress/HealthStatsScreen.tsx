import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Dimensions, Animated, Modal, ActivityIndicator, Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import Svg, { Polyline, Circle, Line, Text as SvgText } from 'react-native-svg';
import ConfettiCannon from 'react-native-confetti-cannon';
import * as Haptics from 'expo-haptics';

import { supabase } from '../../lib/supabase';
import { useAppStore } from '../../state/appStore';
import { useTheme } from '../../theme/useTheme';
import { awardPoints, calculatePoints } from '../../utils/pointsEngine';
import { SubscriptionPlan } from '../../types/points';
import { useEntranceAnimation } from '../../hooks/useEntranceAnimation';

const { width: SW } = Dimensions.get('window');

// ── Helpers ───────────────────────────────────────────────────────────────────

function checkGoalAttained(current: number, goal: number): boolean {
  return Math.abs(current - goal) <= 0.5;
}

type Period = '7d' | '30d' | '90d';
interface WeightEntry { date: string; weight: number }

async function fetchWeightHistory(userId: string, period: Period): Promise<WeightEntry[]> {
  const days = period === '7d' ? 7 : period === '30d' ? 30 : 90;
  const from = new Date();
  from.setDate(from.getDate() - days);

  const { data, error } = await supabase
    .from('health_logs')
    .select('weight_kg, logged_at')
    .eq('user_id', userId)
    .gte('logged_at', from.toISOString())
    .order('logged_at', { ascending: true });

  if (error || !data) return [];

  const byDay: Record<string, number> = {};
  data.forEach((r: any) => {
    const day = r.logged_at.split('T')[0];
    byDay[day] = r.weight_kg;
  });

  return Object.entries(byDay).map(([date, weight]) => ({ date, weight }));
}

// ── Mini SVG Line Chart ───────────────────────────────────────────────────────

function WeightLineChart({ data, colors }: { data: WeightEntry[]; colors: any }) {
  const [tooltip, setTooltip] = useState<{ x: number; y: number; entry: WeightEntry } | null>(null);
  const W = SW - 64, H = 140, PAD = 16;

  if (data.length < 2) {
    return (
      <View style={{ height: H, justifyContent: 'center', alignItems: 'center' }}>
        <Ionicons name="analytics-outline" size={36} color={colors.textMuted} />
        <Text style={{ fontFamily: 'Metropolis', fontSize: 13, color: colors.textMuted, marginTop: 8, textAlign: 'center' }}>
          Log more weights to see your graph
        </Text>
      </View>
    );
  }

  const weights = data.map(d => d.weight);
  const minW = Math.min(...weights) - 1;
  const maxW = Math.max(...weights) + 1;
  const rangeW = maxW - minW || 1;
  const chartW = W - PAD * 2;
  const chartH = H - PAD * 2;

  const toX = (i: number) => PAD + (i / (data.length - 1)) * chartW;
  const toY = (w: number) => PAD + (1 - (w - minW) / rangeW) * chartH;

  const points = data.map((d, i) => `${toX(i)},${toY(d.weight)}`).join(' ');

  return (
    <View>
      <Svg width={W} height={H}>
        {/* Grid lines */}
        {[0, 0.5, 1].map(f => (
          <Line key={f}
            x1={PAD} y1={PAD + f * chartH} x2={PAD + chartW} y2={PAD + f * chartH}
            stroke={colors.border} strokeWidth={1} strokeDasharray="4 4" />
        ))}

        {/* Line */}
        <Polyline points={points} fill="none" stroke="#04825F" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />

        {/* Dots */}
        {data.map((d, i) => (
          <Circle key={i}
            cx={toX(i)} cy={toY(d.weight)} r={5}
            fill="#04825F" stroke={colors.surface} strokeWidth={2}
            onPress={() => setTooltip(tooltip?.entry === d ? null : { x: toX(i), y: toY(d.weight), entry: d })}
          />
        ))}

        {/* Tooltip */}
        {tooltip && (
          <>
            <SvgText x={Math.min(tooltip.x, W - 70)} y={Math.max(tooltip.y - 14, 12)}
              fill={colors.textPrimary} fontSize={12} fontFamily="Metropolis">
              {tooltip.entry.weight}kg · {tooltip.entry.date.slice(5).replace('-', '/')}
            </SvgText>
          </>
        )}

        {/* X axis labels — first and last */}
        <SvgText x={PAD} y={H - 2} fill={colors.textMuted} fontSize={10} fontFamily="Metropolis">
          {data[0].date.slice(5).replace('-', '/')}
        </SvgText>
        <SvgText x={PAD + chartW} y={H - 2} fill={colors.textMuted} fontSize={10} fontFamily="Metropolis" textAnchor="end">
          {data[data.length - 1].date.slice(5).replace('-', '/')}
        </SvgText>
      </Svg>
    </View>
  );
}

// ── Goal Attained Celebration Modal ──────────────────────────────────────────

function GoalCelebration({
  visible, onClose, goalType, weight, pointsEarned, onSetNewGoal,
}: {
  visible: boolean; onClose: () => void;
  goalType: string; weight: number; pointsEarned: number;
  onSetNewGoal: () => void;
}) {
  const confettiRef = useRef<any>(null);
  useEffect(() => { if (visible) setTimeout(() => confettiRef.current?.start(), 200); }, [visible]);

  const goalLabels: Record<string, string> = {
    lose: 'Weight Loss Goal', gain: 'Weight Gain Goal',
    bulk: 'Bulk Goal', maintain: 'Maintenance Goal',
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={cel.overlay}>
        <ConfettiCannon ref={confettiRef} count={180} origin={{ x: SW / 2, y: -10 }}
          autoStart={false} fadeOut explosionSpeed={350} fallSpeed={2800} />

        <View style={cel.card}>
          <LinearGradient colors={['#1A0A3E', '#2D1F5A']} style={[StyleSheet.absoluteFillObject, { borderRadius: 24 }]} />

          <View style={cel.trophy}>
            <LinearGradient colors={['#D97706', '#FBBF24']} style={cel.trophyGrad}>
              <Ionicons name="trophy" size={40} color="#FFF" />
            </LinearGradient>
          </View>

          <Text style={cel.headline}>Goal Reached!</Text>
          <Text style={cel.sub}>{goalLabels[goalType] ?? 'Health Goal'} achieved</Text>

          <View style={cel.weightBadge}>
            <Text style={cel.weightVal}>{weight} kg</Text>
            <Text style={cel.weightLabel}>Achievement weight</Text>
          </View>

          <View style={cel.ptsBadge}>
            <Ionicons name="star" size={16} color="#FBBF24" />
            <Text style={cel.ptsText}>+{pointsEarned} Wellora Points</Text>
          </View>

          <View style={cel.btnRow}>
            <TouchableOpacity onPress={onSetNewGoal} style={cel.btnPrimary} activeOpacity={0.85}>
              <LinearGradient colors={['#035646', '#04825F']} style={cel.btnGrad}>
                <Text style={cel.btnPrimaryText}>Set New Goal</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity onPress={onClose} style={cel.btnSecondary} activeOpacity={0.8}>
              <Text style={cel.btnSecondaryText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const cel = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  card: { width: '100%', borderRadius: 24, padding: 28, alignItems: 'center', overflow: 'hidden' },
  trophy: { width: 80, height: 80, borderRadius: 40, overflow: 'hidden', marginBottom: 16 },
  trophyGrad: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  headline: { fontFamily: 'PlayfairDisplay', fontSize: 32, color: '#FFF', marginBottom: 6 },
  sub: { fontFamily: 'Metropolis', fontSize: 14, color: '#B0A8C8', marginBottom: 20 },
  weightBadge: { backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 16, paddingHorizontal: 24, paddingVertical: 12, alignItems: 'center', marginBottom: 14 },
  weightVal: { fontFamily: 'PlayfairDisplay', fontSize: 28, color: '#FFF' },
  weightLabel: { fontFamily: 'Metropolis', fontSize: 12, color: '#B0A8C8', marginTop: 2 },
  ptsBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(251,191,36,0.15)', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8, marginBottom: 24 },
  ptsText: { fontFamily: 'Metropolis-SemiBold', fontSize: 14, color: '#FBBF24' },
  btnRow: { width: '100%', gap: 10 },
  btnPrimary: { borderRadius: 14, overflow: 'hidden' },
  btnGrad: { height: 48, justifyContent: 'center', alignItems: 'center' },
  btnPrimaryText: { fontFamily: 'Metropolis-SemiBold', fontSize: 15, color: '#FFF' },
  btnSecondary: { height: 44, justifyContent: 'center', alignItems: 'center' },
  btnSecondaryText: { fontFamily: 'Metropolis', fontSize: 14, color: '#7B6FA8' },
});

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function HealthStatsScreen() {
  const navigation  = useNavigation<any>();
  const insets      = useSafeAreaInsets();
  let tabBarHeight = 0;
  try {
    tabBarHeight = useBottomTabBarHeight();
  } catch(e) {
    tabBarHeight = 80;
  }
  
  const { colors }  = useTheme();
  const entrance    = useEntranceAnimation();
  const { userId, userPlan, dietPlan } = useAppStore();

  const [currentWeight, setCurrentWeight] = useState<number>(0);
  const [newWeightInput, setNewWeightInput] = useState('');
  const [logging, setLogging] = useState(false);
  const [period, setPeriod] = useState<Period>('30d');
  const [history, setHistory] = useState<WeightEntry[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [celebration, setCelebration] = useState<{ weight: number; pts: number } | null>(null);

  const goalWeight = dietPlan?.targetWeightKg ?? null;
  const goalType   = dietPlan?.goalType ?? 'maintain';

  // Stats derived from history
  const firstWeight  = history[0]?.weight ?? currentWeight;
  const weightChange = +(currentWeight - firstWeight).toFixed(1);

  const styles = useMemo(() => makeStyles(colors), [colors]);

  useEffect(() => { loadProfile(); }, []);
  useEffect(() => { if (userId) loadHistory(); }, [userId, period]);

  const loadProfile = async () => {
    if (!userId) return;
    const { data } = await supabase.from('users_profile').select('weight').eq('id', userId).single();
    if (data?.weight) setCurrentWeight(data.weight);
  };

  const loadHistory = async () => {
    if (!userId) return;
    setLoadingHistory(true);
    const result = await fetchWeightHistory(userId, period);
    setHistory(result);
    setLoadingHistory(false);
  };

  // ── Log new weight ──────────────────────────────────────────────────────────
  const handleLogWeight = async () => {
    const w = parseFloat(newWeightInput);
    if (!w || w < 20 || w > 300) {
      Alert.alert('Invalid weight', 'Please enter a valid weight between 20 and 300 kg.');
      return;
    }
    if (!userId) return;
    setLogging(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      // 1. Update profile
      await supabase.from('users_profile').update({ weight: w }).eq('id', userId);

      // 2. Insert into health_logs
      await supabase.from('health_logs').insert({ user_id: userId, weight_kg: w, logged_at: new Date().toISOString() });

      setCurrentWeight(w);
      setNewWeightInput('');
      await loadHistory();

      // 3. Check goal attainment
      if (goalWeight && checkGoalAttained(w, goalWeight)) {
        const pts = calculatePoints('goal_attained', (userPlan ?? 'none') as SubscriptionPlan);
        const p = await awardPoints(userId, 'goal_attained', (userPlan ?? 'none') as SubscriptionPlan, supabase);
        if (p > 0) useAppStore.getState().addRewardPoints(p);
        await supabase.from('users_profile').update({
          goal_attained_at: new Date().toISOString(),
          goal_attained_weight: w,
        }).eq('id', userId);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setCelebration({ weight: w, pts });
      }
    } catch (e: any) {
      Alert.alert('Error', e.message ?? 'Could not log weight.');
    } finally {
      setLogging(false);
    }
  };

  const bg = colors.bg;

  return (
    <View style={[styles.container, { backgroundColor: bg }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: tabBarHeight + insets.bottom + 40 }}
      >
        <Animated.View style={entrance.style}>

          {/* ── Header ── */}
          <LinearGradient colors={['#0D1F12', '#1A3A2A']} style={[styles.header, { paddingTop: insets.top + 16 }]}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
              <Ionicons name="arrow-back" size={22} color="#FFF" />
            </TouchableOpacity>
            <View>
              <Text style={styles.headerTitle}>Health Stats</Text>
              <Text style={styles.headerSub}>Track your body metrics</Text>
            </View>
          </LinearGradient>

          {/* ── Log Weight ── */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, marginTop: 16 }]}>
            <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Log Today's Weight</Text>
            <View style={styles.logRow}>
              <View style={[styles.weightInput, { backgroundColor: colors.surfaceHigh, borderColor: colors.border }]}>
                <Ionicons name="scale-outline" size={18} color={colors.textMuted} style={{ marginRight: 8 }} />
                <Text
                  style={[styles.weightInputText, { color: newWeightInput ? colors.textPrimary : colors.textMuted }]}
                  onPress={() => {}}
                >
                  {newWeightInput || 'e.g. 72.5'}
                </Text>
                {/* Simple number controls */}
                <View style={styles.stepBtns}>
                  {['-', '+'].map(sym => (
                    <TouchableOpacity key={sym} style={[styles.stepBtn, { borderColor: colors.border }]}
                      onPress={() => {
                        const cur = parseFloat(newWeightInput) || currentWeight;
                        const next = sym === '+' ? +(cur + 0.1).toFixed(1) : +(cur - 0.1).toFixed(1);
                        if (next > 20 && next < 300) setNewWeightInput(String(next));
                      }}>
                      <Text style={{ color: colors.textPrimary, fontSize: 16 }}>{sym}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              <TouchableOpacity onPress={handleLogWeight} disabled={logging} activeOpacity={0.85} style={styles.logBtn}>
                <LinearGradient colors={['#035646', '#04825F']} style={styles.logBtnGrad}>
                  {logging ? <ActivityIndicator color="#FFF" size="small" />
                    : <Text style={styles.logBtnText}>Log</Text>}
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>

          {/* ── Weight History Graph ── */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {/* Card header */}
            <View style={styles.graphHeader}>
              <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Weight History</Text>
              <View style={[styles.periodToggle, { backgroundColor: colors.surfaceHigh }]}>
                {(['7d', '30d', '90d'] as Period[]).map(p => (
                  <TouchableOpacity key={p} onPress={() => setPeriod(p)}
                    style={[styles.periodBtn, period === p && { backgroundColor: '#035646' }]}>
                    <Text style={[styles.periodText, { color: period === p ? '#FFF' : colors.textMuted }]}>
                      {p.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Stats strip */}
            <View style={styles.statsStrip}>
              {[
                { label: 'Current', value: `${currentWeight} kg`, color: colors.textPrimary },
                {
                  label: 'Change',
                  value: weightChange >= 0 ? `+${weightChange} kg` : `${weightChange} kg`,
                  color: goalType === 'lose'
                    ? (weightChange < 0 ? '#04825F' : '#EF4444')
                    : (weightChange > 0 ? '#04825F' : '#EF4444'),
                },
                { label: 'Target', value: goalWeight ? `${goalWeight} kg` : '—', color: colors.textPrimary },
              ].map(stat => (
                <View key={stat.label} style={{ flex: 1, alignItems: 'center' }}>
                  <Text style={[styles.statVal, { color: stat.color }]}>{stat.value}</Text>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>{stat.label}</Text>
                </View>
              ))}
            </View>

            {/* Chart */}
            {loadingHistory
              ? <ActivityIndicator color="#04825F" style={{ marginVertical: 40 }} />
              : <WeightLineChart data={history} colors={colors} />
            }

            {goalWeight && (
              <View style={[styles.goalStrip, { borderColor: colors.border }]}>
                <Ionicons name="flag-outline" size={14} color="#04825F" />
                <Text style={[styles.goalStripText, { color: colors.textMuted }]}>
                  Goal: {goalWeight} kg · {goalType === 'lose' ? 'Losing' : goalType === 'gain' ? 'Gaining' : 'Maintaining'}
                  {goalWeight && currentWeight
                    ? `  ·  ${Math.abs(currentWeight - goalWeight).toFixed(1)} kg to go`
                    : ''}
                </Text>
              </View>
            )}
          </View>

          {/* ── BMI Card ── */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Body Metrics</Text>
            <View style={styles.statsStrip}>
              {[
                { label: 'Weight', value: `${currentWeight} kg`, icon: 'scale-outline' },
                {
                  label: 'BMI',
                  value: currentWeight && dietPlan ? (currentWeight / ((168 / 100) ** 2)).toFixed(1) : '—',
                  icon: 'pulse-outline',
                },
                { label: 'Goal', value: goalWeight ? `${goalWeight} kg` : 'Not set', icon: 'flag-outline' },
              ].map(m => (
                <View key={m.label} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                  <Ionicons name={m.icon as any} size={20} color="#04825F" />
                  <Text style={[styles.statVal, { color: colors.textPrimary }]}>{m.value}</Text>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>{m.label}</Text>
                </View>
              ))}
            </View>
          </View>

        </Animated.View>
      </ScrollView>

      {/* ── Goal Celebration Modal ── */}
      {celebration && (
        <GoalCelebration
          visible
          weight={celebration.weight}
          pointsEarned={celebration.pts}
          goalType={goalType}
          onClose={() => setCelebration(null)}
          onSetNewGoal={() => { setCelebration(null); navigation.navigate('GoalSetup'); }}
        />
      )}
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const makeStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 20, flexDirection: 'row', alignItems: 'center', gap: 16 },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontFamily: 'PlayfairDisplay', fontSize: 24, color: '#FFF' },
  headerSub: { fontFamily: 'Metropolis', fontSize: 13, color: 'rgba(255,255,255,0.55)', marginTop: 2 },

  card: {
    marginHorizontal: 16, marginBottom: 12,
    borderRadius: 20, borderWidth: 1, padding: 16,
  },
  cardTitle: { fontFamily: 'PlayfairDisplay', fontSize: 18, marginBottom: 12 },

  // Log weight
  logRow: { flexDirection: 'row', gap: 10 },
  weightInput: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, height: 48,
  },
  weightInputText: { flex: 1, fontFamily: 'Metropolis', fontSize: 15 },
  stepBtns: { flexDirection: 'row', gap: 6 },
  stepBtn: {
    width: 30, height: 30, borderRadius: 8, borderWidth: 1,
    justifyContent: 'center', alignItems: 'center',
  },
  logBtn: { width: 72, borderRadius: 14, overflow: 'hidden' },
  logBtnGrad: { flex: 1, justifyContent: 'center', alignItems: 'center', height: 48 },
  logBtnText: { fontFamily: 'Metropolis-SemiBold', fontSize: 15, color: '#FFF' },

  // Graph card
  graphHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  periodToggle: { flexDirection: 'row', borderRadius: 20, padding: 3 },
  periodBtn: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 17 },
  periodText: { fontFamily: 'Metropolis-SemiBold', fontSize: 12 },

  // Stats
  statsStrip: { flexDirection: 'row', marginBottom: 16 },
  statVal: { fontFamily: 'PlayfairDisplay', fontSize: 18, marginBottom: 2 },
  statLabel: { fontFamily: 'Metropolis', fontSize: 11 },

  goalStrip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderTopWidth: 1, marginTop: 10, paddingTop: 10,
  },
  goalStripText: { fontFamily: 'Metropolis', fontSize: 12, flex: 1 },
});
