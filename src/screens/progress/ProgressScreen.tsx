import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Animated, 
  Dimensions,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import Modal from 'react-native-modal';
import Svg, { Circle } from 'react-native-svg';
import { format, startOfMonth, endOfMonth, getDaysInMonth, startOfWeek, addDays, isSameDay } from 'date-fns';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BarChart, LineChart } from 'react-native-chart-kit';

import { supabase } from '../../lib/supabase';
import { useAppStore } from '../../state/appStore';
import { useTheme } from '../../theme/useTheme';

const { width } = Dimensions.get('window');

const MILESTONES = [
  { id: 'm1', icon: 'leaf-outline', title: 'First Meal', unlocked: true },
  { id: 'm2', icon: 'flame-outline', title: '7-Day Streak', unlocked: true },
  { id: 'm3', icon: 'barbell-outline', title: 'Reached Goal Weight', unlocked: false },
  { id: 'm4', icon: 'bar-chart-outline', title: 'Tracked 30 Days', unlocked: false },
  { id: 'm5', icon: 'restaurant-outline', title: '100 Meals Ordered', unlocked: false },
  { id: 'm6', icon: 'star-outline', title: 'Aura Score 80+', unlocked: true },
];

export default function ProgressScreen() {
  const navigation = useNavigation<any>();
  const { userPlan, subscriptionCycle, isTrialActive, auraScore, stepsToday, stepGoal, streakDays, userId, hasFeatureAccess, trialEndDate } = useAppStore();
  const { colors, brand, fonts } = useTheme();
  const insets = useSafeAreaInsets();
  const TAB_BAR_HEIGHT = 60;
  const headerTop = Math.max(insets.top, Platform.OS === 'android' ? 24 : 44);

  const isTrialExpired = trialEndDate ? new Date(trialEndDate).getTime() < Date.now() : false;

  // Check if feature is accessible:
  const canAccessNutritionTracker = (isTrialActive && !isTrialExpired) || 
                                     ['basic','premium','premiumPlus'].includes(userPlan || '');

  const canBookNutritionist = ['premium','premiumPlus'].includes(userPlan || '');

  const canAccessWhatsApp = userPlan === 'premiumPlus';

  // Trial feature expiry check:
  const trialDaysLeft = trialEndDate ? 
    Math.max(0, Math.ceil((new Date(trialEndDate).getTime() - new Date().getTime()) / (1000*60*60*24))) : 0;

  const canAccessMonthlyProgress = subscriptionCycle === 'monthly' && ['basic', 'premium', 'premiumPlus'].includes(userPlan || '');

  // Weekly / Monthly view toggle
  const [viewMode, setViewMode] = useState<'weekly' | 'monthly'>(
    canAccessMonthlyProgress ? 'monthly' : 'weekly'
  );

  const [loading, setLoading] = useState(false);
  const [weightModalVisible, setWeightModalVisible] = useState(false);
  const [newWeight, setNewWeight] = useState('');
  const [currentWeight, setCurrentWeight] = useState<number | null>(75);
  const [mealsToday, setMealsToday] = useState(0);
  const [loggedDays, setLoggedDays] = useState<string[]>([]);
  const [monthlyCalories, setMonthlyCalories] = useState<number[]>([18000, 19500, 17200, 18400]);

  // Entry Animations
  const fadeAnims = useRef([...Array(6)].map(() => new Animated.Value(0))).current;
  const slideAnims = useRef([...Array(6)].map(() => new Animated.Value(30))).current;
  
  // Ring Animation
  const ringAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Only run animations if not locked
    if (userPlan || !isTrialExpired) {
      const animations = fadeAnims.map((fadeAnim, index) => {
        return Animated.parallel([
          Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
          Animated.timing(slideAnims[index], { toValue: 0, duration: 500, useNativeDriver: true }),
        ]);
      });
      Animated.stagger(100, animations).start();

      Animated.timing(ringAnim, {
        toValue: auraScore / 100,
        duration: 1200,
        useNativeDriver: false,
      }).start();

      fetchStats();
    }
  }, [userPlan, isTrialExpired]);

  const fetchStats = async () => {
    if (!userId) return;
    try {
      const { data: profile } = await supabase.from('users_profile').select('weight').eq('id', userId).single();
      if (profile?.weight) setCurrentWeight(profile.weight);

      const start = new Date(); start.setHours(0,0,0,0);
      const end = new Date(); end.setHours(23,59,59,999);
      const { data: logs } = await supabase.from('meal_logs').select('id').eq('user_id', userId).gte('created_at', start.toISOString()).lte('created_at', end.toISOString());
      if (logs) setMealsToday(logs.length);

      // Fetch all logs for the current month
      const monthStart = startOfMonth(new Date());
      const monthEnd = endOfMonth(new Date());
      const { data: monthLogs } = await supabase
        .from('meal_logs')
        .select('created_at')
        .eq('user_id', userId)
        .gte('created_at', monthStart.toISOString())
        .lte('created_at', monthEnd.toISOString());

      if (monthLogs) {
        const uniqueDays = [...new Set(monthLogs.map(log => format(new Date(log.created_at), 'yyyy-MM-dd')))];
        setLoggedDays(uniqueDays);
        
        const weeklyCals = [0, 0, 0, 0];
        uniqueDays.forEach(dayStr => {
           const d = new Date(dayStr);
           const weekIdx = Math.min(Math.floor((d.getDate() - 1) / 7), 3);
           weeklyCals[weekIdx] += 2100; // Mock average 2100 calories per logged day
        });
        if (uniqueDays.length > 0) setMonthlyCalories(weeklyCals);
      }
    } catch (e) {
      console.log(e);
    }
  };

  const handleUpdateWeight = async () => {
    if (!newWeight || !userId) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setLoading(true);
    try {
      const weightNum = parseFloat(newWeight);
      await supabase.from('users_profile').update({ weight: weightNum }).eq('id', userId);
      setCurrentWeight(weightNum);
      setWeightModalVisible(false);
      setNewWeight('');
    } catch (e) {
      console.log(e);
    } finally {
      setLoading(false);
    }
  };

  const triggerHaptic = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

  // PLAN GATE
  if (!userPlan && isTrialExpired) {
    return (
      <View style={[styles.lockedContainer, { backgroundColor: colors.bg }]}>
        <Ionicons name="lock-closed-outline" size={60} color="#FFF" style={{ marginBottom: 20 }} />
        <Text style={styles.lockedTitle}>Progress tracking requires a subscription</Text>
        <TouchableOpacity 
          style={styles.subscribeBtn} 
          onPress={() => { triggerHaptic(); navigation.navigate('PlanSelection'); }}
        >
          <Text style={styles.subscribeBtnText}>Subscribe Now</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const chartConfig = {
    backgroundGradientFromOpacity: 0,
    backgroundGradientToOpacity: 0,
    color: (opacity = 1) => `rgba(3, 86, 70, ${opacity})`,
    labelColor: (opacity = 1) => `rgba(176, 168, 200, ${opacity})`,
    strokeWidth: 2,
    barPercentage: 0.6,
    useShadowColorFromDataset: false,
    decimalPlaces: 0,
  };

  const renderSection = (index: number, content: React.ReactNode) => (
    <Animated.View style={{ opacity: fadeAnims[index], transform: [{ translateY: slideAnims[index] }], width: '100%' }}>
      {content}
    </Animated.View>
  );

  const radius = 120;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = ringAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [circumference, 0]
  });

  const renderMonthlyGrid = () => {
    const today = new Date();
    const daysInMonth = getDaysInMonth(today);
    const startDayOfWeek = startOfMonth(today).getDay();
    const startDayOffset = startDayOfWeek === 0 ? 6 : startDayOfWeek - 1; 
    
    // We'll generate an array of 35 cells for a 5x7 grid
    const gridCells = Array.from({ length: 35 });
    
    return (
      <View style={{ marginTop: 16 }}>
        <View style={styles.gridContainer}>
          {gridCells.map((_, i) => {
            const dateNum = i - startDayOffset + 1;
            const isValidDate = dateNum > 0 && dateNum <= daysInMonth;
            
            if (!isValidDate) return <View key={i} style={styles.streakCircleEmpty} />;
            
            const dateObj = new Date(today.getFullYear(), today.getMonth(), dateNum);
            const dateStr = format(dateObj, 'yyyy-MM-dd');
            const isLogged = loggedDays.includes(dateStr);
            const isToday = isSameDay(dateObj, today);
            
            return (
              <View key={i} style={[
                styles.streakCircleMonthly,
                isLogged && styles.streakLogged,
                isToday && styles.streakToday,
                !isLogged && !isToday && { borderColor: '#2D1F5A', borderWidth: 1 }
              ]}>
                 {isLogged && <Ionicons name="checkmark" size={12} color="#FFF" />}
                 {!isLogged && <Text style={[{fontSize: 11, fontFamily: 'Metropolis', color: '#7B6FA8'}, isToday && {color: '#FFF', fontWeight: 'bold'}]}>{dateNum}</Text>}
              </View>
            );
          })}
        </View>
        <Text style={styles.monthlyProgressText}>
          {loggedDays.length} / {daysInMonth} day streak
        </Text>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingTop: headerTop, paddingBottom: 80 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        
        {/* HEADER */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Your Progress <Ionicons name="bar-chart-outline" size={26} color="#FFF" /></Text>
          <Text style={styles.headerDate}>{format(new Date(), 'EEEE, MMMM do')}</Text>
        </View>

        {/* WEEKLY / MONTHLY TOGGLE */}
        <View style={styles.viewToggleContainer}>
          <TouchableOpacity
            style={[styles.viewToggleBtn, viewMode === 'weekly' && styles.viewToggleBtnActive]}
            onPress={() => { triggerHaptic(); setViewMode('weekly'); }}
          >
            <Text style={[styles.viewToggleText, viewMode === 'weekly' && styles.viewToggleTextActive]}>Weekly</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.viewToggleBtn, 
              viewMode === 'monthly' && styles.viewToggleBtnActive,
              !canAccessMonthlyProgress && { opacity: 0.5 }
            ]}
            onPress={() => { 
              triggerHaptic(); 
              if (!canAccessMonthlyProgress) {
                Alert.alert('Plan Restriction', 'Available on Monthly subscription plans.');
                return;
              }
              setViewMode('monthly'); 
            }}
            activeOpacity={0.8}
          >
            <Text style={[styles.viewToggleText, viewMode === 'monthly' && styles.viewToggleTextActive]}>Monthly</Text>
          </TouchableOpacity>
        </View>

        {/* 1. Aura Score CARD */}
        {renderSection(0, (
          <View style={styles.riseCard}>
            <View style={styles.ringContainer}>
              <Svg width={260} height={260} viewBox="0 0 260 260" style={{ transform: [{ rotate: '-90deg' }] }}>
                <Circle cx="130" cy="130" r={radius} stroke="#1E1445" strokeWidth="16" fill="transparent" />
                <AnimatedCircle 
                  cx="130" cy="130" r={radius} 
                  stroke="#04825F" strokeWidth="16" fill="transparent" 
                  strokeDasharray={circumference} 
                  strokeDashoffset={strokeDashoffset} 
                  strokeLinecap="round" 
                />
              </Svg>
              <View style={styles.ringCenter}>
                <Text style={styles.ringScore}>{auraScore}</Text>
                <Text style={styles.ringLabel}>Aura Score</Text>
              </View>
            </View>

            <View style={styles.badgesRow}>
              <View style={styles.statusBadge}>
                <Ionicons name="restaurant-outline" size={16} color={mealsToday > 0 ? '#04825F' : '#B0A8C8'} style={{ marginRight: 6 }} />
                <Text style={[styles.statusBadgeText, mealsToday > 0 && { color: '#04825F' }]}>Meals {mealsToday > 0 && '✓'}</Text>
              </View>
              <View style={styles.statusBadge}>
                <Ionicons name="walk-outline" size={16} color={stepsToday > 0 ? '#04825F' : '#B0A8C8'} style={{ marginRight: 6 }} />
                <Text style={[styles.statusBadgeText, stepsToday > 0 && { color: '#04825F' }]}>Steps {stepsToday > 0 && '✓'}</Text>
              </View>
              <View style={styles.statusBadge}>
                <Ionicons name="flame-outline" size={16} color={streakDays > 0 ? '#FF6010' : '#B0A8C8'} style={{ marginRight: 6 }} />
                <Text style={[styles.statusBadgeText, streakDays > 0 && { color: '#FF6010' }]}>Streak {streakDays > 0 && '✓'}</Text>
              </View>
            </View>
          </View>
        ))}

        {/* 2. CALORIE CHART — adapts to weekly/monthly */}
        {renderSection(1, (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              {viewMode === 'weekly' ? 'Calories This Week' : 'Calories This Month'}
            </Text>
            {viewMode === 'weekly' ? (
              <BarChart
                data={{
                  labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
                  datasets: [{ data: [1800, 2100, 1950, 2200, 2000, 1850, 2100] }]
                }}
                width={width - 80}
                height={220}
                yAxisLabel=""
                yAxisSuffix=""
                chartConfig={{...chartConfig, color: () => '#035646'}}
                style={{ marginVertical: 8, borderRadius: 16 }}
                withInnerLines={false}
              />
            ) : (
              <BarChart
                data={{
                  labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
                  datasets: [{ data: monthlyCalories }]
                }}
                width={width - 80}
                height={220}
                yAxisLabel=""
                yAxisSuffix=""
                chartConfig={{...chartConfig, color: () => '#04825F'}}
                style={{ marginVertical: 8, borderRadius: 16 }}
                withInnerLines={false}
              />
            )}
          </View>
        ))}

        {/* 3. STEP GOAL CARD */}
        {renderSection(2, (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Today's Steps</Text>
              <TouchableOpacity onPress={() => { triggerHaptic(); navigation.navigate('GoalSelectionScreen'); }}>
                <Text style={styles.linkText}>Set New Goal</Text>
              </TouchableOpacity>
            </View>
            
            <Text style={styles.stepValueText}>
              <Text style={{ color: '#04825F' }}>{stepsToday}</Text> / {stepGoal}
            </Text>
            
            <View style={styles.progressBarBg}>
              <View style={[styles.progressBarFill, { width: `${Math.min((stepsToday/stepGoal)*100, 100)}%` }]} />
            </View>
            <Text style={styles.progressLabel}>{Math.round((stepsToday/stepGoal)*100)}% of daily goal</Text>
          </View>
        ))}

        {/* 4. WEIGHT TRACKING */}
        {renderSection(3, (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Weight Progress</Text>
              <TouchableOpacity onPress={() => { triggerHaptic(); setWeightModalVisible(true); }}>
                <Text style={styles.linkText}>Update Weight</Text>
              </TouchableOpacity>
            </View>
            
            <LineChart
              data={{
                labels: ['W1', 'W2', 'W3', 'W4'],
                datasets: [{ data: [76.5, 76.0, 75.8, currentWeight || 75.0] }]
              }}
              width={width - 80}
              height={220}
              yAxisLabel=""
              yAxisSuffix=" kg"
              chartConfig={{...chartConfig, color: () => '#A78BFA'}}
              bezier
              style={{ marginVertical: 8, borderRadius: 16 }}
              withInnerLines={false}
            />
            {currentWeight && <Text style={styles.diffText}>-1.5 kg since last month</Text>}
          </View>
        ))}

        {/* 5. STREAK — labelled by billing cycle */}
        {renderSection(4, (
          <View style={[styles.card, { borderColor: '#FF6010', borderWidth: 1 }]}>
            <View style={styles.cardHeaderRow}>
              <Text style={[styles.cardTitle, { color: '#FF6010' }]}><Ionicons name="flame-outline" size={18} color="#FF6010" /> {streakDays}-Day Streak</Text>
              {viewMode === 'weekly' ? (
                <View style={[styles.cycleBadge, { backgroundColor: 'rgba(4, 130, 95, 0.15)', borderColor: '#04825F' }]}>
                  <Text style={[styles.cycleBadgeText, { color: '#04825F' }]}>{Math.min(streakDays, 7)} / 7 days</Text>
                </View>
              ) : (
                <View style={styles.cycleBadge}>
                  <Text style={styles.cycleBadgeText}>This Month</Text>
                </View>
              )}
            </View>
            {viewMode === 'weekly' ? (
              <View style={styles.streakRow}>
                {['M','T','W','T','F','S','S'].map((day, i) => {
                  const isLogged = i < 3;
                  const isToday  = i === 3;
                  return (
                    <View key={i} style={{alignItems: 'center'}}>
                      <View style={[
                        styles.streakCircle,
                        isLogged && styles.streakLogged,
                        isToday && styles.streakToday
                      ]}>
                        {isLogged && <Ionicons name="checkmark" size={16} color="#FFF" />}
                      </View>
                      <Text style={styles.streakDayLabel}>{day}</Text>
                    </View>
                  );
                })}
              </View>
            ) : (
              renderMonthlyGrid()
            )}
          </View>
        ))}

        {/* 6. MILESTONES */}
        {renderSection(5, (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Achievements <Ionicons name="trophy-outline" size={18} color="#FFF" /></Text>
            <View style={styles.badgesGrid}>
              {MILESTONES.map((m) => (
                <View key={m.id} style={[styles.badgeItem, !m.unlocked && styles.badgeLocked]}>
                  <Ionicons name={m.icon as any} size={32} color={m.unlocked ? '#04825F' : '#B0A8C8'} style={{ marginBottom: 8 }} />
                  <Text style={styles.badgeTitle}>{m.title}</Text>
                  {!m.unlocked && (
                    <View style={styles.badgeOverlay}>
                      <Ionicons name="lock-closed" size={20} color="#7B6FA8" />
                    </View>
                  )}
                </View>
              ))}
            </View>
          </View>
        ))}

      </ScrollView>

      {/* UPDATE WEIGHT MODAL */}
      <Modal 
        isVisible={weightModalVisible}
        onBackdropPress={() => setWeightModalVisible(false)}
        style={styles.modal}
        avoidKeyboard
      >
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>Update Current Weight</Text>
          <Text style={styles.modalSub}>Enter your weight to track progress.</Text>
          
          <TextInput
            style={styles.weightInput}
            placeholder="e.g. 75"
            placeholderTextColor="#7B6FA8"
            keyboardType="decimal-pad"
            value={newWeight}
            onChangeText={setNewWeight}
            autoFocus
          />
          <Text style={styles.kgLabel}>kg</Text>

          <TouchableOpacity 
            style={styles.saveBtn} 
            onPress={handleUpdateWeight}
            disabled={loading || !newWeight}
          >
            {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveBtnText}>Save Entry</Text>}
          </TouchableOpacity>
        </View>
      </Modal>

    </View>
  );
}

// Wrapper for animated SVG Circle
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0618',
  },
  scrollContent: {
    paddingHorizontal: 24,
  },
  lockedContainer: {
    flex: 1,
    backgroundColor: '#0A0618',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  lockedEmoji: {
    fontSize: 60,
    marginBottom: 20,
  },
  lockedTitle: {
    color: '#FFF',
    fontFamily: 'PlayfairDisplay',
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 30,
  },
  subscribeBtn: {
    backgroundColor: '#04825F',
    paddingHorizontal: 30,
    paddingVertical: 14,
    borderRadius: 20,
  },
  subscribeBtnText: {
    color: '#FFF',
    fontFamily: 'Metropolis',
    fontSize: 16,
    fontWeight: 'bold',
  },
  header: {
    marginBottom: 30,
  },
  headerTitle: {
    color: '#FFF',
    fontFamily: 'PlayfairDisplay',
    fontSize: 26,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  headerDate: {
    color: '#7B6FA8',
    fontFamily: 'Metropolis',
    fontSize: 13,
  },
  // Weekly / Monthly view toggle
  viewToggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#14102B',
    borderRadius: 20,
    padding: 4,
    marginBottom: 28,
    borderWidth: 1,
    borderColor: '#2D1F5A',
    alignSelf: 'center',
    width: '100%',
  },
  viewToggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 16,
    alignItems: 'center',
  },
  viewToggleBtnActive: {
    backgroundColor: '#FF6010',
  },
  viewToggleText: {
    color: '#7B6FA8',
    fontFamily: 'Metropolis',
    fontWeight: '600',
    fontSize: 14,
  },
  viewToggleTextActive: {
    color: '#FFF',
    fontWeight: 'bold',
  },
  // Billing cycle badge on streak card
  cycleBadge: {
    backgroundColor: 'rgba(255, 96, 16, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FF6010',
  },
  cycleBadgeText: {
    color: '#FF6010',
    fontFamily: 'Metropolis',
    fontSize: 11,
    fontWeight: 'bold',
  },
  riseCard: {
    alignItems: 'center',
    marginBottom: 40,
  },
  ringContainer: {
    width: 260,
    height: 260,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
  },
  ringScore: {
    color: '#FFF',
    fontFamily: 'PlayfairDisplay',
    fontSize: 52,
    fontWeight: 'bold',
  },
  ringLabel: {
    color: '#B0A8C8',
    fontFamily: 'Metropolis',
    fontSize: 14,
  },
  badgesRow: {
    flexDirection: 'row',
    gap: 16,
  },
  statusBadge: {
    backgroundColor: '#14102B',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1E1445',
  },
  statusBadgeIcon: {
    fontSize: 16,
    marginRight: 6,
  },
  statusBadgeText: {
    color: '#B0A8C8',
    fontFamily: 'Metropolis',
    fontSize: 12,
    fontWeight: 'bold',
  },
  card: {
    backgroundColor: '#14102B',
    borderRadius: 24,
    padding: 20,
    marginBottom: 24,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  cardTitle: {
    color: '#FFF',
    fontFamily: 'PlayfairDisplay',
    fontSize: 18,
    fontWeight: 'bold',
  },
  linkText: {
    color: '#04825F',
    fontFamily: 'Metropolis',
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  stepValueText: {
    color: '#FFF',
    fontFamily: 'PlayfairDisplay',
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  progressBarBg: {
    height: 12,
    backgroundColor: '#1E1445',
    borderRadius: 6,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#04825F',
    borderRadius: 6,
  },
  progressLabel: {
    color: '#B0A8C8',
    fontFamily: 'Metropolis',
    fontSize: 12,
  },
  diffText: {
    color: '#04825F',
    fontFamily: 'Metropolis',
    fontSize: 13,
    fontWeight: 'bold',
    textAlign: 'center',
    marginTop: 8,
  },
  streakRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
    paddingHorizontal: 10,
  },
  streakCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: '#2D1F5A',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  streakLogged: {
    backgroundColor: '#04825F',
    borderColor: '#04825F',
  },
  streakToday: {
    borderColor: '#FF6010',
  },
  streakDayLabel: {
    color: '#7B6FA8',
    fontFamily: 'Metropolis',
    fontSize: 11,
  },
  // Monthly Streak Grid
  gridContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  streakCircleMonthly: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#14102B', justifyContent: 'center', alignItems: 'center' },
  streakCircleEmpty: { width: 34, height: 34 },
  monthlyProgressText: { color: '#04825F', fontFamily: 'Metropolis', fontSize: 14, fontWeight: 'bold', textAlign: 'center', marginTop: 24 },
  section: {
    marginTop: 10,
  },
  sectionTitle: {
    color: '#FFF',
    fontFamily: 'PlayfairDisplay',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  badgesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  badgeItem: {
    width: '31%',
    backgroundColor: '#14102B',
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 16,
    position: 'relative',
  },
  badgeLocked: {
    opacity: 0.5,
  },
  badgeEmoji: {
    fontSize: 32,
    marginBottom: 8,
  },
  badgeTitle: {
    color: '#FFF',
    fontFamily: 'Metropolis',
    fontSize: 11,
    textAlign: 'center',
  },
  badgeOverlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(10, 6, 24, 0.4)',
    borderRadius: 16,
  },
  modal: {
    margin: 0,
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#14102B',
    padding: 30,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    alignItems: 'center',
  },
  modalTitle: {
    color: '#FFF',
    fontFamily: 'PlayfairDisplay',
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  modalSub: {
    color: '#B0A8C8',
    fontFamily: 'Metropolis',
    fontSize: 14,
    marginBottom: 30,
  },
  weightInput: {
    backgroundColor: '#0A0618',
    color: '#FFF',
    fontFamily: 'PlayfairDisplay',
    fontSize: 48,
    paddingVertical: 20,
    paddingHorizontal: 40,
    borderRadius: 24,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: '#2D1F5A',
    marginBottom: 10,
  },
  kgLabel: {
    color: '#B0A8C8',
    fontFamily: 'Metropolis',
    fontSize: 18,
    marginBottom: 30,
  },
  saveBtn: {
    backgroundColor: '#04825F',
    width: '100%',
    paddingVertical: 16,
    borderRadius: 24,
    alignItems: 'center',
    marginBottom: 20,
  },
  saveBtnText: {
    color: '#FFF',
    fontFamily: 'Metropolis',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
