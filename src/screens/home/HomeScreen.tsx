import React, { useEffect, useState, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Animated,
  ActivityIndicator,
  Platform,
  AppState,
  RefreshControl,
  Image,
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialIcons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';
import Svg, { Circle, Path } from 'react-native-svg';
import { format } from 'date-fns';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { supabase } from '../../lib/supabase';
import { useAppStore } from '../../state/appStore';
import { useTheme } from '../../theme/useTheme';
import { rs, rf, SPACING, RADIUS, FONT, ICON, SCREEN_W, CONTENT_W, CARD_W_2 } from '../../utils/responsive';
import { usePlanGates } from '../../hooks/usePlanGates';

import AnnouncementCarousel from '../../components/AnnouncementCarousel';
import MealImage from '../../components/MealImage';
import { SectionHeader, PremiumCard, EmptyState, PressableScale, PrimaryButton, AccentBadge, cardShadow, ACCENT } from '../../components/DesignSystem';
import { AuraRing } from '../../components/AuraRing';
import { AnimatedCard } from '../../components/AnimatedCard';
import { SkeletonCard, SkeletonAuraCard, SkeletonNutritionSnapshot, SkeletonMealCard } from '../../components/SkeletonCard';
import { useMinimumLoadingTime } from '../../hooks/useMinimumLoadingTime';
import { CustomRefreshIndicator } from '../../components/CustomRefreshIndicator';
import { QuickActionFAB } from '../../components/QuickActionFAB';
import { SplashLoader } from '../../components/SplashLoader';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);


// ─── Goal → Food recommendation config ───────────────────────────────────────
const GOAL_CONFIG = (colors: any): Record<string, {
  label: string;
  tag: string;
  tagColor: string;
  tagIcon: string;
  categories: string[];
  fallbackMeals: Array<{ id: string; name: string; calories: number; protein: number; tags: string[]; rating: number; nutritionistCount: number; price: number; image: null }>;
}> => ({
  reduce_weight: {
    label: '⚖️ Good for weight loss',
    tag: 'Weight Loss',
    tagColor: colors.accent,
    tagIcon: 'trending-down',
    categories: ['salad', 'grilled', 'soup', 'low_calorie'],
    fallbackMeals: [
      { id: 'r1', name: 'Grilled Lemon Herb Chicken', calories: 380, protein: 42, tags: ['High Protein', 'Low Carb'], rating: 4.8, nutritionistCount: 4, price: 299, image: null },
      { id: 'r2', name: 'Mediterranean Salad Bowl', calories: 290, protein: 18, tags: ['Low Cal', 'Vegan'], rating: 4.6, nutritionistCount: 3, price: 229, image: null },
      { id: 'r3', name: 'Clear Chicken Soup', calories: 210, protein: 22, tags: ['Low Fat', 'Gut Friendly'], rating: 4.7, nutritionistCount: 2, price: 189, image: null },
    ],
  },
  gain_weight: {
    label: '📈 Good for weight gain',
    tag: 'Weight Gain',
    tagColor: colors.primary,
    tagIcon: 'trending-up',
    categories: ['rice_bowl', 'eggs', 'nuts', 'smoothie', 'high_calorie'],
    fallbackMeals: [
      { id: 'g1', name: 'Peanut Butter Banana Smoothie', calories: 620, protein: 28, tags: ['High Cal', 'Quick Energy'], rating: 4.7, nutritionistCount: 3, price: 199, image: null },
      { id: 'g2', name: 'Egg & Avocado Rice Bowl', calories: 740, protein: 34, tags: ['Protein Rich', 'Healthy Fats'], rating: 4.8, nutritionistCount: 4, price: 349, image: null },
      { id: 'g3', name: 'Mixed Nuts & Dried Fruit Pack', calories: 520, protein: 16, tags: ['Energy Dense', 'Snack'], rating: 4.5, nutritionistCount: 2, price: 149, image: null },
    ],
  },
  bulking: {
    label: '💪 Optimized for bulking',
    tag: 'Bulk Fuel',
    tagColor: colors.accent,
    tagIcon: 'fitness-center',
    categories: ['protein_main', 'meal_combo', 'calorie_dense'],
    fallbackMeals: [
      { id: 'b1', name: 'Chicken Rice & Broccoli Combo', calories: 900, protein: 65, tags: ['Muscle Gain', 'High Protein'], rating: 4.9, nutritionistCount: 5, price: 399, image: null },
      { id: 'b2', name: 'Beef Steak with Sweet Potato', calories: 850, protein: 58, tags: ['Mass Builder', 'Iron Rich'], rating: 4.8, nutritionistCount: 4, price: 449, image: null },
      { id: 'b3', name: 'Paneer Tikka Rice Bowl', calories: 780, protein: 48, tags: ['Veg Protein', 'Bulk Meal'], rating: 4.7, nutritionistCount: 3, price: 329, image: null },
    ],
  },
  maintain_weight: {
    label: '✅ Great for balance',
    tag: 'Balanced',
    tagColor: colors.success,
    tagIcon: 'balance',
    categories: ['balanced', 'variety'],
    fallbackMeals: [
      { id: 'm1', name: 'Quinoa & Roast Veggie Bowl', calories: 420, protein: 18, tags: ['Balanced', 'Fiber Rich'], rating: 4.6, nutritionistCount: 3, price: 279, image: null },
      { id: 'm2', name: 'Teriyaki Salmon with Rice', calories: 490, protein: 38, tags: ['Omega 3', 'Heart Healthy'], rating: 4.9, nutritionistCount: 5, price: 349, image: null },
      { id: 'm3', name: 'Dal Tadka with Brown Rice', calories: 440, protein: 22, tags: ['Wholesome', 'Gut Health'], rating: 4.7, nutritionistCount: 3, price: 229, image: null },
    ],
  },
});

// ─── TRIAL REMAINING ───
function TrialRemainingBar({ daysLeft, plan, onSubscribe, onDismiss }: { daysLeft: number, plan: string, onSubscribe: () => void, onDismiss: () => void }) {
  const { colors, isDark } = useTheme();
  if (daysLeft < 0) return null;

  const totalDays = plan === 'trial3day' ? 3 : 7;
  const progress = Math.min(1, Math.max(0, daysLeft / totalDays)); // 1.0 = full, 0 = expired
  const isUrgent = daysLeft <= 2;

  return (
    <View style={{
      marginHorizontal: 16,
      marginBottom: SPACING.sm,
    }}>
      {/* Main pill container */}
      <View style={{
        borderRadius: RADIUS.md,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: isUrgent
          ? `${colors.accent}50`
          : `${colors.success}30`,
      }}>
        {/* Background gradient */}
        <LinearGradient
          colors={isUrgent
            ? [isDark ? '#2D0A0A' : '#FFF5F5', isDark ? '#3D0D0D' : '#FFEBEB']
            : [isDark ? '#0A1E1E' : '#F0F9F9', isDark ? '#0D2D2D' : '#E6F4F4']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={{ padding: rs(12) }}
        >
          {/* Top row */}
          <View style={{ flexDirection: 'row', alignItems: 'center',
            justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: rs(8) }}>
              <MaterialIcons
                name={isUrgent ? 'schedule' : 'check-circle-outline'}
                size={ICON.sm}
                color={isUrgent ? colors.accent : colors.success}
              />
              <Text style={{
                fontFamily: 'Metropolis-SemiBold',
                fontSize: FONT.sm,
                color: isUrgent ? colors.accent : colors.success,
              }}>
                {daysLeft} day{daysLeft !== 1 ? 's' : ''} remaining
              </Text>
              <Text style={{
                fontFamily: 'Metropolis',
                fontSize: FONT.xs,
                color: colors.textMuted,
              }}>
                · {plan === 'trial3day' ? 'Food Trial' : 'Free Trial'}
              </Text>
            </View>

            {/* Actions */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: rs(10) }}>
              <TouchableOpacity onPress={onSubscribe}>
                <Text style={{
                  fontFamily: 'Metropolis-SemiBold',
                  fontSize: FONT.xs,
                  color: isUrgent ? colors.accent : colors.success,
                }}>
                  Subscribe →
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onDismiss} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <MaterialIcons name="close" size={ICON.xs} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Progress bar */}
          <View style={{
            height: rs(3), borderRadius: rs(2),
            backgroundColor: colors.border,
            marginTop: rs(8), overflow: 'hidden',
          }}>
            <View style={{
              width: `${progress * 100}%`,
              height: '100%', borderRadius: rs(2),
              backgroundColor: isUrgent ? colors.accent : colors.success,
            }} />
          </View>
        </LinearGradient>
      </View>
    </View>
  );
}


// ─── HOME SCREEN HEADER — Greeting + Date ───
function HomeGreeting() {
  const { colors } = useTheme();
  const { userProfile } = useAppStore();
  const hour = new Date().getHours();
  const userName = userProfile?.name?.split(' ')[0] ?? 'there';

  const entryAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(entryAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();
  }, []);

  const greeting = hour < 12 ? 'Good Morning'
    : hour < 17 ? 'Good Afternoon'
    : hour < 21 ? 'Good Evening'
    : 'Good Night';

  const getGradientColors = () => {
    if (hour < 12) return ['#FF9800', '#FFEB3B']; // Morning: Orange to Yellow
    if (hour < 17) return ['#2196F3', '#009688']; // Afternoon: Blue to Teal
    return ['#673AB7', '#1A237E']; // Evening/Night: Purple to Navy
  };

  const entryTranslateX = entryAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [20, 0],
  });

  // Format date as "Friday · May 1st"
  const now = new Date();
  const dayName = now.toLocaleDateString('en-US', { weekday: 'long' });
  const monthDay = now.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  const day = now.getDate();
  const suffix = day === 1 || day === 21 || day === 31 ? 'st'
    : day === 2 || day === 22 ? 'nd'
    : day === 3 || day === 23 ? 'rd' : 'th';
  const formattedDate = `${dayName} · ${monthDay}${suffix}`;

  return (
    <View style={styles.greetingWrapper}>
      {/* Time-based background gradient */}
      <LinearGradient
        colors={getGradientColors()}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, { opacity: 0.12, borderRadius: 24 }]}
      />
      
      <Animated.View style={{ opacity: entryAnim, transform: [{ translateX: entryTranslateX }] }}>
        {/* Greeting line */}
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: rs(6) }}>
          <Text style={{
            fontFamily: 'PlayfairDisplay-Italic',
            fontSize: FONT.h2,
            color: colors.textPrimary,
            letterSpacing: 0.3,
          }}>
            {greeting},
          </Text>
        </View>

        {/* Name — on second line, larger */}
        <Text style={{
          fontFamily: 'PlayfairDisplay',
          fontSize: rs(34),
          color: colors.primary,
          lineHeight: rs(38),
          marginTop: rs(-4),
        }}>
          {userName}
        </Text>

        {/* Date line — styled differently */}
        <View style={{
          flexDirection: 'row', alignItems: 'center',
          gap: rs(6), marginTop: rs(6),
        }}>
          <View style={{
            width: rs(5), height: rs(5), borderRadius: rs(3),
            backgroundColor: colors.primary,
            opacity: 0.7,
          }} />
          <Text style={{
            fontFamily: 'Metropolis',
            fontSize: FONT.sm,
            color: colors.textMuted,
            letterSpacing: 0.5,
          }}>
            {formattedDate}
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}

export default function HomeScreen() {
  const navigation = useNavigation<any>();

  
  const { 
    userName, isTrialActive, userPlan, trialDaysRemaining,
    auraScore, auraState, streakDays, rewardPoints,
    suggestedMeals, userId, hasFeatureAccess, syncDeliveredMealsToNutrition,
    chatTokenLimit, chatTokensUsed, mealsLoggedToday, waterGlasses, goalType, dietPlan,
  } = useAppStore();

  // ── Recommended meals state ─────────────────────────────────────────────────
  const [goalMeals, setGoalMeals] = useState<any[]>([]);
  const [recLoadingInternal, setRecLoadingInternal] = useState(false);
  const recLoading = useMinimumLoadingTime(recLoadingInternal, 400);

  const dietPlanGoalMap: Record<string, string> = {
    lose: 'reduce_weight',
    gain: 'gain_weight',
    bulk: 'bulking',
    maintain: 'maintain_weight',
  };

  const { colors, isDark, toggleTheme } = useTheme();

  const effectiveGoal = (
    goalType ||
    (dietPlan?.goalType ? dietPlanGoalMap[dietPlan.goalType] : null) ||
    'maintain_weight'
  ) as keyof ReturnType<typeof GOAL_CONFIG>;
  const goalCfg = GOAL_CONFIG(colors)[effectiveGoal] ?? GOAL_CONFIG(colors)['maintain_weight'];

  const insets = useSafeAreaInsets();
  const TAB_BAR_HEIGHT = 60;
  const headerTop = Math.max(insets.top, Platform.OS === 'android' ? 24 : 44);

  // Check if feature is accessible:
  const { 
    canAccessNutritionTracker, 
    canBookNutritionist, 
    canAccessWhatsApp,
    hasActivePaidPlan,
    isTrialActive: planGateTrialActive
  } = usePlanGates();
  
  const isLocked = !hasActivePaidPlan && !planGateTrialActive;

  const [loadingInternal, setLoadingInternal] = useState(true);
  const loading = useMinimumLoadingTime(loadingInternal, 600); // Home screen is heavy, give it a bit more
  const [hideBanner, setHideBanner] = useState(false);
  const [todayCalories, setTodayCalories] = useState(0);
  const [todayMacros, setTodayMacros] = useState({ p: 0, c: 0, f: 0 });
  const [todayMeals, setTodayMeals] = useState<any[]>([]);
  const [scheduledMeals, setScheduledMeals] = useState<any[]>([]);
  const [showSources, setShowSources] = useState(false);

  // \u2500\u2500 Fetch goal-mapped meals from Supabase \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  useEffect(() => {
    const fetchGoalMeals = async () => {
      setRecLoadingInternal(true);
      try {
        const categories = goalCfg.categories;
        const { data, error } = await supabase
          .from('meals')
          .select('id, name, image_url, calories, protein, category, tags, price, nutritionist_rating, nutritionist_count')
          .in('category', categories)
          .limit(6);

        if (!error && data && data.length > 0) {
          setGoalMeals(data.map(m => ({
            ...m,
            rating: m.nutritionist_rating ?? 4.5,
            nutritionistCount: m.nutritionist_count ?? 1,
            tags: Array.isArray(m.tags) ? m.tags : [],
          })));
        } else {
          setGoalMeals(goalCfg.fallbackMeals);
        }
      } catch {
        setGoalMeals(goalCfg.fallbackMeals);
      } finally {
        setRecLoadingInternal(false);
      }
    };
    fetchGoalMeals();
  }, [effectiveGoal]);



  // Nutrition Math & Animations
  const NUTRITION_GOAL = 2000;
  const NUTRI_RADIUS = 55;
  const NUTRI_CIRC = 2 * Math.PI * NUTRI_RADIUS;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.5, duration: 1500, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1500, useNativeDriver: true })
      ])
    ).start();
  }, []);

  const calsAnim = useRef(new Animated.Value(0)).current;
  const pAnim = useRef(new Animated.Value(0)).current;
  const cAnim = useRef(new Animated.Value(0)).current;
  const fAnim = useRef(new Animated.Value(0)).current;
  const waterAnim = useRef(new Animated.Value(0)).current;
  const trialRingAnim = useRef(new Animated.Value(0)).current;

  const _trialTotal = userPlan === 'trial7day' ? 7 : 3;
  const _trialElapsed = Math.max(0, _trialTotal - Math.max(0, trialDaysRemaining));
  useEffect(() => {
    Animated.spring(trialRingAnim, {
      toValue: _trialTotal > 0 ? _trialElapsed / _trialTotal : 1,
      useNativeDriver: false,
      tension: 40,
      friction: 7,
    }).start();
  }, [trialDaysRemaining]);

  useEffect(() => {
    Animated.spring(calsAnim, { toValue: todayCalories, useNativeDriver: false }).start();
    Animated.spring(pAnim, { toValue: todayMacros.p, useNativeDriver: false }).start();
    Animated.spring(cAnim, { toValue: todayMacros.c, useNativeDriver: false }).start();
    Animated.spring(fAnim, { toValue: todayMacros.f, useNativeDriver: false }).start();
    Animated.spring(waterAnim, { toValue: waterGlasses || 0, useNativeDriver: false }).start();
  }, [todayCalories, todayMacros, waterGlasses]);

  const ringColor = calsAnim.interpolate({
    inputRange: [0, NUTRITION_GOAL * 0.85, NUTRITION_GOAL, NUTRITION_GOAL + 1],
    outputRange: [colors.success, colors.primary, colors.accent, colors.accent],
    extrapolate: 'clamp'
  });

  const calsOffset = calsAnim.interpolate({
    inputRange: [0, NUTRITION_GOAL],
    outputRange: [NUTRI_CIRC, 0],
    extrapolate: 'clamp'
  });

  const pWidth = pAnim.interpolate({ inputRange: [0, 50], outputRange: ['0%', '100%'], extrapolate: 'clamp' });
  const cWidth = cAnim.interpolate({ inputRange: [0, 250], outputRange: ['0%', '100%'], extrapolate: 'clamp' });
  const fWidth = fAnim.interpolate({ inputRange: [0, 65], outputRange: ['0%', '100%'], extrapolate: 'clamp' });
  const wWidth = waterAnim.interpolate({ inputRange: [0, 8], outputRange: ['0%', '100%'], extrapolate: 'clamp' });

  const ptsAnim = useRef(new Animated.Value(0)).current;
  const [displayPts, setDisplayPts] = useState(0);
  const arcAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(ptsAnim, {
      toValue: rewardPoints ?? 0,
      duration: 1000,
      useNativeDriver: false
    }).start();
    
    const listenerId = ptsAnim.addListener(({ value }) => {
      setDisplayPts(Math.floor(value));
    });
    return () => ptsAnim.removeListener(listenerId);
  }, [rewardPoints]);

  const pts = rewardPoints ?? 0;
  const milestoneProgressVal = ((pts % 500) / 500) * 100;

  useEffect(() => {
    Animated.spring(arcAnim, { toValue: milestoneProgressVal, useNativeDriver: false }).start();
  }, [milestoneProgressVal]);

  const ARC_LENGTH = Math.PI * 40;
  const arcOffset = arcAnim.interpolate({
    inputRange: [0, 100],
    outputRange: [ARC_LENGTH, 0],
    extrapolate: 'clamp'
  });

  // Pulse animation for tier badge
  const badgePulseAnim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(badgePulseAnim, { toValue: 1.05, duration: 1200, useNativeDriver: true }),
        Animated.timing(badgePulseAnim, { toValue: 1, duration: 1200, useNativeDriver: true })
      ])
    ).start();
  }, []);

  const fetchTodayStats = async () => {
    if (!userId) return;
    try {
      const start = new Date();
      start.setHours(0,0,0,0);
      const todayStr = start.toISOString().split('T')[0];
      const end = new Date();
      end.setHours(23,59,59,999);

      // PARALLEL QUERIES — use Promise.all and SELECT specific columns
      const [mealLogsResult, manualLogsResult, scheduleResult, ordersResult] = await Promise.all([
        supabase
          .from('meal_logs')
          .select('calories, protein, carbs, fat, created_at')
          .eq('user_id', userId)
          .gte('created_at', start.toISOString())
          .lte('created_at', end.toISOString()),
        supabase
          .from('manual_nutrition_logs')
          .select('calories, protein, carbs, fat, food_name, created_at')
          .eq('user_id', userId)
          .eq('logged_date', todayStr),
        supabase
          .from('meal_schedule')
          .select('*, meal_id(*, image:image_url)')
          .eq('date', todayStr),
        supabase
          .from('orders')
          .select('meals(category), status')
          .eq('user_id', userId)
          .eq('delivery_date', todayStr)
      ]);

      const mealLogs = mealLogsResult.data;
      const manualLogs = manualLogsResult.data;
      const scheduleData = scheduleResult.data;
      const orderData = ordersResult.data;

      let cals = 0, p = 0, c = 0, f = 0;
      let combinedMeals: any[] = [];

      if (mealLogs && userPlan !== 'trial7day') {
        mealLogs.forEach(log => {
          cals += log.calories || 0;
          p += log.protein || 0;
          c += log.carbs || 0;
          f += log.fat || 0;
        });
        combinedMeals = [...mealLogs];
      }

      if (manualLogs) {
        manualLogs.forEach(log => {
          cals += log.calories || 0;
          p += log.protein || 0;
          c += log.carbs || 0;
          f += log.fat || 0;
          
          combinedMeals.push({
            ...log,
            name: log.food_name,
            isManual: true
          });
        });
      }

      // Sort recent first
      combinedMeals.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      setTodayCalories(cals);
      setTodayMacros({ p, c, f });
      setTodayMeals(combinedMeals);

      // Update Zustand Cache for NutritionTrackerScreen
      useAppStore.getState().setNutritionLogs(combinedMeals, todayStr);

      const slots = ['Breakfast', 'Lunch', 'Dinner'];
      const mappedSchedule = slots.map(slot => {
        const sched = scheduleData?.find(s => s.category === slot);
        const order = orderData?.find(o => (o.meals as any)?.category === slot);
        let status = 'Upcoming';
        if (order) {
          if (order.status === 'delivered') status = 'Delivered';
          else if (order.status === 'cancelled') status = 'Missed';
        }
        return {
          category: slot,
          meal: sched?.meal_id,
          status
        };
      });
      setScheduledMeals(mappedSchedule);

    } catch (e) {
      console.log("Stats fetch error", e);
    } finally {
      setLoadingInternal(false);
    }
  };

  useEffect(() => {
    fetchTodayStats();

    // Supabase Realtime for today's logs
    if (userId) {
      const channel1 = supabase.channel('meal_logs_realtime')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'meal_logs', filter: `user_id=eq.${userId}` },
          () => fetchTodayStats()
        )
        .subscribe();
        
      const channel2 = supabase.channel('manual_logs_realtime')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'manual_nutrition_logs', filter: `user_id=eq.${userId}` },
          () => fetchTodayStats()
        )
        .subscribe();
        
      return () => { supabase.removeChannel(channel1); supabase.removeChannel(channel2); };
    } else {
      setLoadingInternal(false);
    }
  }, [userId]);

  useEffect(() => {
    // 1. Check on mount
    syncDeliveredMealsToNutrition();

    // 2. Check on AppState change
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (nextAppState === 'active') {
        syncDeliveredMealsToNutrition();
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    await syncDeliveredMealsToNutrition();
    await fetchTodayStats();
    setRefreshing(false);
  };

  const triggerHaptic = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);



  const getTier = () => {
    if (rewardPoints < 500) return 'Bronze';
    if (rewardPoints < 1500) return 'Silver';
    if (rewardPoints < 3000) return 'Gold';
    return 'Platinum';
  };


  if (loading) {
    return (
      <ScrollView 
        style={[styles.container, { backgroundColor: colors.bg }]} 
        contentContainerStyle={[styles.scrollContent, { paddingTop: headerTop }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ marginBottom: 20 }}>
          <SkeletonCard width={120} height={24} borderRadius={12} style={{ marginBottom: 8 }} />
          <SkeletonCard width={180} height={40} borderRadius={12} />
        </View>
        <SkeletonAuraCard />
        <SkeletonNutritionSnapshot />
        <View style={{ flexDirection: 'row', gap: 16, width: SCREEN_W - 32, alignSelf: 'center' }}>
          <SkeletonCard width={(SCREEN_W - 48) / 2} height={180} borderRadius={16} />
          <SkeletonCard width={(SCREEN_W - 48) / 2} height={180} borderRadius={16} />
        </View>
      </ScrollView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right']}>
      <StatusBar 
        backgroundColor={colors.bg} 
        barStyle={isDark ? 'light-content' : 'dark-content'} 
        translucent={false}
      />
      <SplashLoader isLoading={loading}>
        <CustomRefreshIndicator refreshing={refreshing} />
        <ScrollView 
          style={styles.container} 
          contentContainerStyle={[
            styles.scrollContent, 
            { paddingBottom: 100 + insets.bottom }
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl 
              refreshing={refreshing} 
              onRefresh={onRefresh} 
              tintColor={colors.primary} 
              progressViewOffset={20}
            />
          }
        >
        
        {/* 1. HEADER ROW */}
        <AnimatedCard delay={0}>
          <View style={[styles.headerRow, { alignItems: 'flex-start' }]}>
            {/* LEFT SIDE: Greeting & Date */}
            <View style={{ flex: 1 }}>
              <HomeGreeting />
            </View>

            {/* RIGHT SIDE: Icons only */}
            <View style={{ alignItems: 'flex-end', justifyContent: 'flex-start' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: rs(8) }}>
                <TouchableOpacity onPress={toggleTheme} style={[styles.iconBtn, { backgroundColor: colors.surface }]}>
                  <Ionicons name={isDark ? "sunny" : "moon"} size={18} color={colors.textPrimary} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => { triggerHaptic(); navigation.navigate('SearchScreen'); }} style={[styles.iconBtn, { backgroundColor: colors.surface }]}>
                  <Ionicons name="search" size={18} color={colors.textPrimary} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => { triggerHaptic(); navigation.navigate('ChatbotScreen'); }} style={[styles.iconBtn, { backgroundColor: colors.surface }]}>
                  <MaterialIcons name="chat-bubble-outline" size={18} color={colors.textPrimary} />
                  {((chatTokenLimit || 0) - (chatTokensUsed || 0)) < 10 && userPlan !== 'premiumPlus' && (
                    <View style={[styles.tokenBadge, { top: -4, right: -4 }]}>
                      <Text style={styles.tokenBadgeText}>{(chatTokenLimit || 0) - (chatTokensUsed || 0)}</Text>
                    </View>
                  )}
                </TouchableOpacity>
                <TouchableOpacity onPress={() => { triggerHaptic(); navigation.navigate('Notifications'); }} style={[styles.iconBtn, { backgroundColor: colors.surface }]}>
                  <Ionicons name="notifications-outline" size={18} color={colors.textPrimary} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </AnimatedCard>

        {/* ANNOUNCEMENT CAROUSEL */}
        <AnimatedCard delay={80}>
          <AnnouncementCarousel />
        </AnimatedCard>

        {/* NEW: TODAY'S MEALS REDESIGN */}
        <AnimatedCard delay={120}>
          <View style={styles.section}>
            <SectionHeader title="Today's Menu" actionLabel="View Schedule" onAction={() => navigation.navigate('Meals')} />
            {scheduledMeals.map((slot, idx) => (
              <MealSlotCard key={slot.category} slot={slot} index={idx} />
            ))}
          </View>
        </AnimatedCard>

        {/* 2. TRIAL BANNER */}
        {['trial3day', 'trial7day'].includes(userPlan || '') && !hideBanner && (
          <AnimatedCard delay={160}>
            <TrialRemainingBar 
              daysLeft={Math.max(0, trialDaysRemaining)}
              plan={userPlan || ''}
              onSubscribe={() => { triggerHaptic(); navigation.navigate('PlanSelection'); }}
              onDismiss={() => { triggerHaptic(); setHideBanner(true); }}
            />
          </AnimatedCard>
        )}

        {/* 3. Aura Score CARD */}
        <AnimatedCard delay={240}>
          <PremiumCard>

            {/* ── Empty state: gate not yet met today ── */}
            {auraScore === 0 && !isLocked ? (
              <View style={styles.auraEmptyState}>
                <MaterialIcons name="stars" size={40} color={colors.success} style={{ marginBottom: 12 }} />
                <Text style={[styles.AuraScoreLabel, { color: colors.text, fontSize: 15, textAlign: 'center' }]}>
                  Start logging meals to earn your
                </Text>
                <Text style={[styles.AuraScoreLabel, { color: colors.success, fontSize: 15, fontWeight: 'bold', textAlign: 'center', marginBottom: 6 }]}>
                  Aura Score
                </Text>
                <Text style={[styles.AuraScoreLabel, { color: colors.textMuted, fontSize: 12 }]}>
                  {mealsLoggedToday} meal{mealsLoggedToday !== 1 ? 's' : ''} logged today
                </Text>
                {/* Progress bar toward 1-meal minimum */}
                <View style={styles.auraGateBarBg}>
                  <View style={[styles.auraGateBarFill, { width: `${Math.min(mealsLoggedToday, 1) * 100}%` }]} />
                </View>
                <Text style={[styles.AuraScoreLabel, { color: colors.textMuted, fontSize: 11, marginTop: 6 }]}>
                  {auraState?.noteToday || 'Log your meals to earn your Aura Score today'}
                </Text>
              </View>
            ) : (
              /* ── Full state ── */
              <View>
                <AuraRing score={auraScore} />

                {/* Bottom: Points Ledger */}
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: SPACING.md, paddingTop: SPACING.md, borderTopWidth: 1, borderTopColor: colors.border }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: rs(6) }}>
                    <Ionicons name="star" size={16} color={colors.accent} />
                    <Text style={{ fontFamily: 'Metropolis-SemiBold', fontSize: rf(13), color: colors.text }}>Points: {rewardPoints}</Text>
                  </View>
                  <Text style={{ fontFamily: 'Metropolis-SemiBold', fontSize: rf(13), color: colors.success }}>+{auraScore} today</Text>
                </View>
              </View>
            )}

            {isLocked && (
              <BlurView intensity={25} tint={isDark ? 'dark' : 'light'} style={styles.lockedOverlay}>
                <Ionicons name="lock-closed" size={32} color={colors.textPrimary} style={{marginBottom: 8}} />
                <Text style={[styles.lockedText, { color: colors.textPrimary }]}>Subscribe to unlock Aura Score</Text>
              </BlurView>
            )}
          </PremiumCard>
        </AnimatedCard>

        {/* 4. NUTRITION SNAPSHOT */}
        <AnimatedCard delay={320}>
          <PremiumCard>
          {/* Top Row */}
          <SectionHeader 
            title="Nutrition Today" 
            actionLabel="View Full →" 
            onAction={() => { triggerHaptic(); navigation.navigate('NutritionTracker'); }}
            style={{ marginHorizontal: 0 }}
          />

          {/* Centerpiece: Calorie Ring */}
          <View style={{ alignItems: 'center', marginBottom: rs(20) }}>
            <View style={{ width: rs(130), height: rs(130), justifyContent: 'center', alignItems: 'center' }}>
              <Svg width={rs(130)} height={rs(130)} viewBox="0 0 130 130" style={{ transform: [{ rotate: '-90deg' }] }}>
                <Circle cx="65" cy="65" r={NUTRI_RADIUS} stroke={colors.border} strokeWidth="10" fill="transparent" />
                <AnimatedCircle 
                  cx="65" cy="65" r={NUTRI_RADIUS} 
                  stroke={ringColor} strokeWidth="10" fill="transparent" 
                  strokeDasharray={NUTRI_CIRC} 
                  strokeDashoffset={calsOffset} 
                  strokeLinecap="round" 
                />
              </Svg>
              <View style={[StyleSheet.absoluteFillObject, { justifyContent: 'center', alignItems: 'center' }]}>
                <Text style={{ fontFamily: 'PlayfairDisplay', fontSize: rf(32), color: colors.text, fontWeight: 'bold' }}>{todayCalories}</Text>
                <Text style={{ fontFamily: 'Metropolis', fontSize: rf(12), color: colors.textMuted, marginTop: -rs(4) }}>of {NUTRITION_GOAL} goal</Text>
              </View>
            </View>
          </View>

          {/* Macro Row: 3 Pill Cards */}
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: rs(16) }}>
            {/* Protein Pill */}
            <View style={{ width: (SCREEN_W - 56) / 3, backgroundColor: colors.cardElevated, borderRadius: RADIUS.md, paddingVertical: rs(10), alignItems: 'center', overflow: 'hidden' }}>
              <Text style={{ flex: 1, fontFamily: 'Metropolis-SemiBold', fontSize: rf(9), color: colors.textMuted, letterSpacing: 0.5, textTransform: 'uppercase' }}>Protein</Text>
              <Text style={{ flex: 1, fontFamily: 'PlayfairDisplay', fontSize: rf(16), color: colors.text, fontWeight: 'bold', marginTop: rs(2) }}>{todayMacros.p}g</Text>
              <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: rs(3), backgroundColor: `${colors.success}10` }}>
                <Animated.View style={{ height: '100%', width: pWidth, backgroundColor: colors.success }} />
              </View>
            </View>
            {/* Carbs Pill */}
            <View style={{ width: (SCREEN_W - 56) / 3, backgroundColor: colors.cardElevated, borderRadius: RADIUS.md, paddingVertical: rs(10), alignItems: 'center', overflow: 'hidden' }}>
              <Text style={{ flex: 1, fontFamily: 'Metropolis-SemiBold', fontSize: rf(9), color: colors.textMuted, letterSpacing: 0.5, textTransform: 'uppercase' }}>Carbs</Text>
              <Text style={{ flex: 1, fontFamily: 'PlayfairDisplay', fontSize: rf(16), color: colors.text, fontWeight: 'bold', marginTop: rs(2) }}>{todayMacros.c}g</Text>
              <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: rs(3), backgroundColor: `${colors.primary}10` }}>
                <Animated.View style={{ height: '100%', width: cWidth, backgroundColor: colors.primary }} />
              </View>
            </View>
            {/* Fats Pill */}
            <View style={{ width: (SCREEN_W - 56) / 3, backgroundColor: colors.cardElevated, borderRadius: RADIUS.md, paddingVertical: rs(10), alignItems: 'center', overflow: 'hidden' }}>
              <Text style={{ flex: 1, fontFamily: 'Metropolis-SemiBold', fontSize: rf(9), color: colors.textMuted, letterSpacing: 0.5, textTransform: 'uppercase' }}>Fats</Text>
              <Text style={{ flex: 1, fontFamily: 'PlayfairDisplay', fontSize: rf(16), color: colors.text, fontWeight: 'bold', marginTop: rs(2) }}>{todayMacros.f}g</Text>
              <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: rs(3), backgroundColor: `${colors.accent}10` }}>
                <Animated.View style={{ height: '100%', width: fWidth, backgroundColor: colors.accent }} />
              </View>
            </View>
          </View>

          {/* Water Strip */}
          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.cardElevated, borderRadius: RADIUS.md, paddingHorizontal: rs(12), height: rs(36), overflow: 'hidden' }}>
            <View style={[StyleSheet.absoluteFillObject, { backgroundColor: `${colors.primary}10` }]}>
              <Animated.View style={{ height: '100%', width: wWidth, backgroundColor: `${colors.primary}20` }} />
            </View>
            <Ionicons name="water-outline" size={16} color={colors.primary} />
            <Text style={{ fontFamily: 'Metropolis-SemiBold', fontSize: rf(11), color: colors.text, marginLeft: rs(6) }}>Water Intake</Text>
            <View style={{ flex: 1 }} />
            <Text style={{ fontFamily: 'Metropolis-SemiBold', fontSize: rf(11), color: colors.primary }}>{waterGlasses || 0} / 8 glasses</Text>
          </View>

          <TouchableOpacity style={{ marginTop: 16 }} onPress={() => { triggerHaptic(); setShowSources(!showSources); }}>
            <Text style={{ fontFamily: 'Metropolis', fontSize: 12, color: colors.primary }}>Sources {showSources ? '↑' : '↓'}</Text>
          </TouchableOpacity>

          {showSources && (
            <View style={styles.snapshotSourcesWrap}>
              {todayMeals.map((meal, i) => (
                <View key={i} style={[styles.sourceChip, { backgroundColor: colors.cardElevated }, meal.isManual ? styles.sourceChipManual : meal.type === 'cheat' ? styles.sourceChipCheat : styles.sourceChipDelivered]}>
                  <Text style={[styles.sourceChipText, { color: colors.text }]} numberOfLines={1}>
                    {meal.isManual ? <Ionicons name="pencil-outline" size={12} /> : meal.type === 'cheat' ? <MaterialIcons name="fastfood" size={12} /> : <Ionicons name="restaurant-outline" size={12} />}
                    {' '}{meal.isManual ? 'Manual:' : meal.type === 'cheat' ? 'Cheat:' : 'Delivered:'} {meal.name}
                  </Text>
                  <Text style={[styles.sourceChipCal, { color: colors.text }]}>+{meal.calories} cal</Text>
                </View>
              ))}
              {todayMeals.length === 0 && (
                <Text style={{ fontFamily: 'Metropolis', fontSize: 12, color: colors.textMuted }}>No sources today</Text>
              )}
            </View>
          )}

          {userPlan === 'trial7day' && (
            <View style={[styles.snapshotTrialNotice, { borderColor: colors.accent }]}>
              <Text style={[styles.snapshotTrialNoticeTitle, { color: colors.accent }]}><Ionicons name="pencil-outline" size={12} /> You're on the free trial</Text>
              <Text style={[styles.snapshotTrialNoticeSub, { color: colors.textMuted }]}>Log your meals manually in the Nutrition Tracker to see them here.</Text>
              <TouchableOpacity onPress={() => { triggerHaptic(); navigation.navigate('NutritionTracker'); }}>
                <Text style={[styles.snapshotTrialNoticeLink, { color: colors.accent }]}>Go to Tracker →</Text>
              </TouchableOpacity>
            </View>
          )}

          {isLocked && userPlan !== 'trial7day' && (
            <BlurView intensity={30} tint={isDark ? 'dark' : 'light'} style={styles.lockedOverlay}>
              <Ionicons name="lock-closed" size={24} color={colors.text} style={{marginBottom: 8}} />
              <Text style={[styles.lockedTextSmall, { color: colors.text }]}>Subscribe to track macros</Text>
            </BlurView>
          )}
        </PremiumCard>
      </AnimatedCard>

      {/* 5. REWARDS REDEEM PANEL */}
      <AnimatedCard delay={400}>
        {(() => {
          const nextMilestone = Math.ceil((pts + 1) / 500) * 500;
          const ptsToNext = nextMilestone - pts;

          let planTierName = 'Basic Plan';
          let planColor = colors.success; 
          let planMultiplier = '1.0×';
          if (userPlan === 'premium') { planTierName = 'Premium'; planColor = colors.primary; planMultiplier = '1.5×'; }
          else if (userPlan === 'premiumPlus') { planTierName = 'Premium+'; planColor = colors.accent; planMultiplier = '2.0×'; }
          else if (userPlan?.startsWith('trial')) { planTierName = 'Trial'; planColor = colors.textMuted; planMultiplier = '1.0×'; }

          const MOCK_LEDGER = [
            { id: '1', action: 'Daily Aura Score', pts: auraScore > 0 ? auraScore : 45, isPositive: true, time: 'Today' },
            { id: '2', action: 'Redeemed Item', pts: 200, isPositive: false, time: 'Yesterday' },
            { id: '3', action: 'Streak Bonus', pts: 20, isPositive: true, time: 'Mon' },
          ];

          return (
            <PremiumCard style={{ marginBottom: 16 }}>
              {/* Header Row */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: rs(16) }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: rs(6) }}>
                  <MaterialIcons name="stars" size={20} color={colors.accent} />
                  <Text style={{ fontFamily: 'PlayfairDisplay', fontSize: rf(18), color: colors.text, fontWeight: 'bold' }}>Wellora Points</Text>
                </View>
                <Text style={{ fontFamily: 'PlayfairDisplay', fontSize: rf(26), color: colors.text, fontWeight: 'bold' }}>{displayPts}</Text>
              </View>

              {/* Tier Badge & Milestone Arc */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: rs(20) }}>
                <Animated.View style={{ transform: [{ scale: badgePulseAnim }] }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: `${planColor}20`, paddingHorizontal: rs(10), paddingVertical: rs(4), borderRadius: rs(12), borderWidth: 1, borderColor: `${planColor}50` }}>
                    <Text style={{ fontFamily: 'Metropolis-SemiBold', fontSize: rf(11), color: planColor }}>{planTierName}</Text>
                    <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: planColor, marginHorizontal: 6 }} />
                    <Text style={{ fontFamily: 'Metropolis-SemiBold', fontSize: rf(11), color: planColor }}>{planMultiplier}</Text>
                  </View>
                </Animated.View>
                
                <View style={{ width: rs(100), height: rs(50), position: 'relative', alignItems: 'center' }}>
                  <Svg width={rs(100)} height={rs(50)} viewBox="0 0 100 50">
                    <Path d="M 5,45 A 40,40 0 0,1 95,45" stroke={colors.border} strokeWidth="6" fill="none" strokeLinecap="round" />
                    <AnimatedPath 
                      d="M 5,45 A 40,40 0 0,1 95,45" 
                      stroke={planColor} 
                      strokeWidth="6" 
                      fill="none" 
                      strokeLinecap="round"
                      strokeDasharray={ARC_LENGTH}
                      strokeDashoffset={arcOffset} 
                    />
                  </Svg>
                  <View style={{ position: 'absolute', bottom: 0, alignItems: 'center' }}>
                    <Text style={{ fontFamily: 'Metropolis-SemiBold', fontSize: rf(12), color: colors.text }}>{ptsToNext}</Text>
                    <Text style={{ fontFamily: 'Metropolis', fontSize: rf(9), color: colors.textMuted }}>to next reward</Text>
                  </View>
                </View>
              </View>

              {/* Ledger Preview */}
              <View style={{ backgroundColor: colors.cardElevated, borderRadius: RADIUS.md, padding: rs(12), marginBottom: rs(20) }}>
                <Text style={{ fontFamily: 'Metropolis-SemiBold', fontSize: rf(11), color: colors.textMuted, marginBottom: rs(10), textTransform: 'uppercase', letterSpacing: 1 }}>Recent Activity</Text>
                {MOCK_LEDGER.map((item, idx) => (
                  <View key={item.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: idx === 2 ? 0 : rs(10) }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: rs(8) }}>
                      <View style={{ width: rs(24), height: rs(24), borderRadius: rs(12), backgroundColor: item.isPositive ? `${colors.success}20` : `${colors.accent}20`, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name={item.isPositive ? 'add' : 'remove'} size={14} color={item.isPositive ? colors.success : colors.accent} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ flex: 1, fontFamily: 'Metropolis', fontSize: rf(13), color: colors.text }}>{item.action}</Text>
                        <Text style={{ fontFamily: 'Metropolis', fontSize: rf(10), color: colors.textMuted }}>{item.time}</Text>
                      </View>
                    </View>
                    <Text style={{ fontFamily: 'Metropolis-SemiBold', fontSize: rf(13), color: item.isPositive ? colors.success : colors.accent }}>
                      {item.isPositive ? '+' : '-'}{item.pts}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Redeem Button */}
              <PrimaryButton 
                label="Redeem Points" 
                onPress={() => { triggerHaptic(); navigation.navigate('Redeem'); }}
                style={{ marginTop: rs(4) }}
              />
            </PremiumCard>
          );
        })()}
      </AnimatedCard>

      {/* 6. RECOMMENDED FOR YOU — Goal-based */}
      <AnimatedCard delay={480}>
        <View style={styles.section}>
          <SectionHeader 
            title="Recommended For You" 
            actionLabel="See All →" 
            onAction={() => { triggerHaptic(); navigation.navigate('Meals'); }} 
            style={{ marginHorizontal: 0, marginBottom: 2 }} 
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: rs(4), marginBottom: rs(16) }}>
            <MaterialIcons name="auto-awesome" size={11} color={goalCfg.tagColor} />
            <Text style={{ fontFamily: 'Metropolis', fontStyle: 'italic', fontSize: rf(11), color: goalCfg.tagColor }}>
              {goalCfg.label}
            </Text>
          </View>

          {recLoading ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingLeft: 4, gap: 14 }}>
              {[1, 2, 3].map(i => (
                <View key={i} style={{ width: 220, height: 280, backgroundColor: colors.card, borderRadius: 16, overflow: 'hidden' }}>
                  <SkeletonCard width="100%" height={130} borderRadius={0} />
                  <View style={{ padding: 12, gap: 10 }}>
                    <SkeletonCard width="80%" height={14} borderRadius={7} />
                    <SkeletonCard width="60%" height={10} borderRadius={5} />
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
                      <SkeletonCard width={50} height={16} borderRadius={8} />
                      <SkeletonCard width={36} height={36} borderRadius={18} />
                    </View>
                  </View>
                </View>
              ))}
            </ScrollView>
          ) : goalMeals.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingLeft: 4, gap: 14 }}>
              {goalMeals.map((meal, i) => (
                <PressableScale key={meal.id ?? i} style={[styles.recommendedCard, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]}>
                  {/* IMAGE AREA */}
                  <View style={styles.recImageArea}>
                    <View style={styles.recImagePlaceholder}>
                      <MealImage imageUrl={meal.image_url ?? meal.image} mealName={meal.name} size={220} style={{ width: '100%', height: '100%', borderRadius: 0 }} />
                    </View>
                    <LinearGradient colors={['transparent', 'rgba(0,0,0,0.7)']} style={styles.recGradientOverlay} />

                    {/* Goal-match tag (replaces generic Nutritionist Pick) */}
                    <View style={[styles.recBadge, { backgroundColor: `${goalCfg.tagColor}CC` }]}>
                      <Text style={styles.recBadgeText}>{goalCfg.tag}</Text>
                    </View>

                    <View style={styles.recTagsRow}>
                      {(meal.tags ?? []).slice(0, 2).map((tag: string, tIdx: number) => (
                        <View key={tIdx} style={styles.recTag}>
                          <Text style={styles.recTagText}>{tag}</Text>
                        </View>
                      ))}
                    </View>
                  </View>

                  {/* CONTENT AREA */}
                  <View style={styles.recContentArea}>
                    <Text style={[styles.recName, { color: colors.text }]} numberOfLines={1}>{meal.name}</Text>

                    <View style={styles.recCalorieRow}>
                      <Text style={[styles.recCalorieText, { color: colors.accent }]}><MaterialIcons name="local-fire-department" size={12} color={colors.accent} /> {meal.calories} cal</Text>
                      <Text style={{ color: colors.textMuted }}>·</Text>
                      <Text style={[styles.recProteinText, { color: colors.success }]}><MaterialCommunityIcons name="arm-flex-outline" size={12} color={colors.success} /> {meal.protein}g protein</Text>
                    </View>

                    <View style={styles.recRatingRow}>
                      <View style={{ flexDirection: 'row', gap: 2 }}>
                        {[...Array(5)].map((_, starIdx) => (
                          <Ionicons
                            key={starIdx}
                            name={starIdx < Math.floor(meal.rating) ? 'star' : (starIdx < meal.rating ? 'star-half' : 'star-outline')}
                            size={12}
                            color={starIdx < meal.rating ? colors.accent : colors.border}
                          />
                        ))}
                      </View>
                      <Text style={[styles.recRatingNum, { color: colors.accent }]}>{(meal.rating ?? 0).toFixed(1)}</Text>
                      <View style={[styles.recNutriPill, { backgroundColor: `${colors.success}15`, borderColor: `${colors.success}30` }]}>
                        <Text style={[styles.recNutriPillText, { color: colors.success }]}><MaterialIcons name="medical-services" size={11} color={colors.success} /> {meal.nutritionistCount ?? 1} nutritionist{(meal.nutritionistCount ?? 1) > 1 ? 's' : ''}</Text>
                      </View>
                    </View>

                    <View style={styles.recBottomRow}>
                      <Text style={[styles.recPrice, { color: colors.text }]}>₹{meal.price}</Text>
                      <TouchableOpacity
                        style={styles.recAddBtn}
                        onPress={() => {
                          triggerHaptic();
                          if (isLocked) {
                            navigation.navigate('PlanSelection');
                          } else {
                            navigation.navigate('NutritionTracker');
                          }
                        }}
                      >
                        <LinearGradient colors={colors.gradient} style={styles.recAddBtnGradient}>
                          <Ionicons name="add" size={20} color="#FFF" />
                        </LinearGradient>
                      </TouchableOpacity>
                    </View>
                  </View>
                </PressableScale>
              ))}
            </ScrollView>
          ) : (
            <EmptyState 
              message="Our nutritionists are curating meals for you" 
              subMessage="Check back soon!" 
            />
          )}
        </View>
      </AnimatedCard>

      {/* 7. DAILY ACTIVITY PANEL */}
      <AnimatedCard delay={560}>
        <View style={styles.activityPanelContainer}>
          <SectionHeader 
            title="Daily Activity" 
            actionLabel="View All →" 
            onAction={() => { triggerHaptic(); navigation.navigate('ProgressScreen'); }}
            style={{ marginHorizontal: 0, marginBottom: rs(12) }}
          />
          
          <View style={styles.activityGrid}>
            <View style={styles.activityItem}>
              <MaterialCommunityIcons name="walk" size={28} color={colors.primary} style={styles.activityIcon} />
              <Text style={[styles.activityItemValue, { color: colors.text }]}>0</Text>
              <Text style={[styles.activityItemLabel, { color: colors.textMuted }]}>Steps</Text>
            </View>

            <View style={styles.activityItem}>
              <MaterialCommunityIcons name="fire" size={28} color={colors.accent} style={styles.activityIcon} />
              <Text style={[styles.activityItemValue, { color: colors.text }]}>0</Text>
              <Text style={[styles.activityItemLabel, { color: colors.textMuted }]}>Cal Burned</Text>
            </View>

            <View style={styles.activityItem}>
              <Feather name="clock" size={24} color={colors.success} style={styles.activityIcon} />
              <Text style={[styles.activityItemValue, { color: colors.text }]}>0</Text>
              <Text style={[styles.activityItemLabel, { color: colors.textMuted }]}>Active Min</Text>
            </View>

            <View style={styles.activityItem}>
              <MaterialCommunityIcons name="water" size={28} color="#22D3EE" style={styles.activityIcon} />
              <Text style={[styles.activityItemValue, { color: colors.text }]}>{waterGlasses || 0}</Text>
              <Text style={[styles.activityItemLabel, { color: colors.textMuted }]}>Glasses Water</Text>
            </View>
          </View>
        </View>
      </AnimatedCard>

      </ScrollView>
      <QuickActionFAB />
      </SplashLoader>
    </SafeAreaView>
  );
}

// ─── NEW: Redesigned Meal Slot Component ───
function MealSlotCard({ slot, index }: { slot: any, index: number }) {
  const { colors } = useTheme();
  const highlightAnim = useRef(new Animated.Value(0)).current;

  const handleLongPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Animated.sequence([
      Animated.timing(highlightAnim, { toValue: 1, duration: 200, useNativeDriver: false }),
      Animated.timing(highlightAnim, { toValue: 0, duration: 200, useNativeDriver: false }),
    ]).start();
  };

  const bgColor = highlightAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.card, `${colors.primary}26`], // 0.15 opacity is ~26 in hex
  });

  const getIcon = () => {
    if (slot.category === 'Breakfast') return 'wb-sunny';
    if (slot.category === 'Lunch') return 'restaurant';
    return 'nights-stay';
  };

  const getIconColor = () => {
    if (slot.category === 'Breakfast') return '#FF9800';
    if (slot.category === 'Lunch') return '#04825F';
    return '#6366F1';
  };

  const getStatusColor = () => {
    if (slot.status === 'Delivered') return colors.success;
    if (slot.status === 'Missed') return colors.accent;
    return colors.textMuted;
  };

  return (
    <Animated.View style={{ backgroundColor: bgColor, borderRadius: 16, marginBottom: 12 }}>
      <TouchableOpacity
        onLongPress={handleLongPress}
        activeOpacity={0.9}
        style={[styles.mealSlotContainer, { borderLeftColor: colors.primary }]}
      >
        <View style={[styles.mealSlotIconWrap, { backgroundColor: `${getIconColor()}15` }]}>
          <MaterialIcons name={getIcon() as any} size={24} color={getIconColor()} />
        </View>

        <View style={styles.mealSlotInfo}>
          <Text style={[styles.mealSlotName, { color: colors.text }]} numberOfLines={1}>
            {slot.meal?.name || `No ${slot.category} scheduled`}
          </Text>
          <Text style={[styles.mealSlotCal, { color: colors.textMuted }]}>
            {slot.meal?.calories ? `${slot.meal.calories} kcal` : '---'}
          </Text>
        </View>

        <View style={[styles.mealSlotStatus, { backgroundColor: `${getStatusColor()}15` }]}>
          <Text style={[styles.mealSlotStatusText, { color: getStatusColor() }]}>{slot.status}</Text>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingVertical: 20 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 },
  greetingWrapper: { padding: 16, borderRadius: 24, overflow: 'hidden' },
  greeting: { fontFamily: 'PlayfairDisplay', fontSize: 22, fontWeight: 'bold', marginBottom: 4 },
  dateText: { fontFamily: 'Metropolis', fontSize: 13, letterSpacing: 0.2 },
  headerIcons: { flexDirection: 'row', gap: 12 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },

  trialBanner: { borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  trialBannerContent: { flex: 1 },
  trialBannerText: { color: '#FFF', fontFamily: 'Metropolis-SemiBold', fontSize: 13, fontWeight: '600', marginBottom: 4 },
  trialBannerAction: { color: '#FFF', fontFamily: 'Metropolis-SemiBold', fontSize: 13, textDecorationLine: 'underline' },
  trialBannerClose: { padding: 8 },

  // ── Aura Score ──
  AuraScoreCard: {
    borderRadius: 16, padding: 20, alignItems: 'center', marginBottom: 12,
    shadowColor: ACCENT, shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 4 },
    elevation: 4, overflow: 'hidden',
    ...cardShadow,
  },
  AuraScoreContent: { position: 'relative', width: 150, height: 150, justifyContent: 'center', alignItems: 'center' },
  AuraScoreCenter: { position: 'absolute', justifyContent: 'center', alignItems: 'center' },
  AuraScoreValue: { fontFamily: 'PlayfairDisplay', fontSize: 48, fontWeight: '500' },
  AuraScoreLabel: { fontFamily: 'Metropolis', fontSize: 12, letterSpacing: 0.2 },

  auraEmptyState: { alignItems: 'center', paddingVertical: 20, paddingHorizontal: 8 },
  auraGateBarBg: { width: '70%', height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.1)', marginTop: 10, overflow: 'hidden' },
  auraGateBarFill: { height: '100%', borderRadius: 2, backgroundColor: ACCENT },

  lockedOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', borderRadius: 16, overflow: 'hidden' },
  lockedText: { fontFamily: 'Metropolis-SemiBold', fontSize: 15, fontWeight: '600' },
  lockedTextSmall: { fontFamily: 'Metropolis-SemiBold', fontSize: 13, fontWeight: '600' },

  // ── Nutrition Snapshot ──
  snapshotCard: {
    borderRadius: 16, padding: 18, marginBottom: 12, borderWidth: 1,
    overflow: 'hidden',
    ...cardShadow,
  },
  snapshotHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  snapshotTitle: { fontFamily: 'PlayfairDisplay', fontSize: 18, fontWeight: '500' },
  snapshotSourceTrial: { fontFamily: 'Metropolis', fontSize: 11, letterSpacing: 0.2 },
  snapshotSourceSub: { fontFamily: 'Metropolis', fontSize: 11, color: ACCENT },
  snapshotViewFull: { fontFamily: 'Metropolis-SemiBold', fontWeight: '600', fontSize: 12, color: ACCENT },

  snapshotRingContainer: { alignItems: 'center', justifyContent: 'center', marginBottom: 20, position: 'relative', height: 100 },
  snapshotRingCenter: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  snapshotRingValue: { fontFamily: 'PlayfairDisplay', fontSize: 22, fontWeight: '500' },
  snapshotRingUnit: { fontFamily: 'Metropolis', fontSize: 11, letterSpacing: 0.3 },
  snapshotRingSub: { fontFamily: 'Metropolis', fontSize: 10, letterSpacing: 0.2 },

  snapshotMacroRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  macroPill: { flex: 1, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 10, alignItems: 'center' },
  macroDot: { width: 6, height: 6, borderRadius: 3, marginBottom: 4 },
  macroPillVal: { fontFamily: 'Metropolis-SemiBold', fontWeight: '500', fontSize: 15 },
  macroPillLabel: { fontFamily: 'Metropolis', fontSize: 10, letterSpacing: 1, textTransform: 'uppercase' },

  snapshotSourcesWrap: { marginTop: 12, gap: 8 },
  sourceChip: { borderRadius: 10, padding: 10, flexDirection: 'row', justifyContent: 'space-between', borderLeftWidth: 3 },
  sourceChipDelivered: { borderLeftColor: '#04825F' },
  sourceChipCheat: { borderLeftColor: '#FF6010' },
  sourceChipManual: { borderLeftColor: '#22D3EE' },
  sourceChipText: { fontFamily: 'Metropolis', fontSize: 12, flex: 1, marginRight: 8 },
  sourceChipCal: { fontFamily: 'Metropolis-SemiBold', fontWeight: '500', fontSize: 12 },

  snapshotTrialNotice: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 12, padding: 10, marginTop: 12 },
  snapshotTrialNoticeTitle: { fontFamily: 'Metropolis-SemiBold', fontWeight: '600', fontSize: 12, marginBottom: 4 },
  snapshotTrialNoticeSub: { fontFamily: 'Metropolis', fontSize: 11, marginBottom: 8, letterSpacing: 0.2 },
  snapshotTrialNoticeLink: { fontFamily: 'Metropolis-SemiBold', fontWeight: '600', fontSize: 12 },

  // ── Activity Panel ──
  activityPanelContainer: {
    width: SCREEN_W - 32,
    alignSelf: 'center',
    marginHorizontal: 16,
    marginBottom: 20,
  },
  activityGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginHorizontal: -4,
  },
  activityItem: {
    width: (SCREEN_W - 64) / 2,
    height: 90,
    borderRadius: 14,
    backgroundColor: '#14102B', // Placeholder, will be overriden if needed but requested specifically
    padding: 12,
    margin: 4,
    justifyContent: 'center',
    alignItems: 'flex-start',
    ...cardShadow,
    elevation: 4,
  },
  activityIcon: {
    marginBottom: 6,
  },
  activityItemValue: {
    fontFamily: 'Metropolis-Bold',
    fontSize: rf(18),
    fontWeight: 'bold',
  },
  activityItemLabel: {
    fontFamily: 'Metropolis',
    fontSize: rf(11),
    marginTop: 2,
  },

  // ── Recommended Cards ──
  recommendedCard: {
    width: 220, borderRadius: 16, overflow: 'hidden',
    ...cardShadow,
  },
  recImageArea: { height: 130, width: '100%', position: 'relative' },
  recImagePlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  recGradientOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0, height: '50%' },
  recBadge: { position: 'absolute', top: 10, left: 10, backgroundColor: 'rgba(3,86,70,0.9)', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 4 },
  recBadgeText: { fontFamily: 'Metropolis-SemiBold', fontWeight: '600', fontSize: 10, color: '#FFF' },
  recTagsRow: { position: 'absolute', bottom: 8, left: 8, flexDirection: 'row', gap: 6 },
  recTag: { backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 10, paddingHorizontal: 6, paddingVertical: 3 },
  recTagText: { fontFamily: 'Metropolis', fontSize: 9, color: '#FFF' },

  recContentArea: { padding: 12 },
  recName: { fontFamily: 'Metropolis-SemiBold', fontWeight: '500', fontSize: 15 },
  recCalorieRow: { flexDirection: 'row', gap: 6, marginTop: 4, alignItems: 'center' },
  recCalorieText: { fontFamily: 'Metropolis', fontSize: 12, color: '#FF6010' },
  recProteinText: { fontFamily: 'Metropolis', fontSize: 12, color: '#04825F' },

  recRatingRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  recRatingNum: { fontFamily: 'Metropolis-SemiBold', fontWeight: '500', fontSize: 13, color: '#FBBF24' },
  recNutriPill: { backgroundColor: 'rgba(3,86,70,0.15)', borderWidth: 1, borderColor: 'rgba(3,86,70,0.3)', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 },
  recNutriPillText: { fontFamily: 'Metropolis', fontSize: 11, color: '#04825F' },

  recBottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  recPrice: { fontFamily: 'PlayfairDisplay', fontSize: 16, fontWeight: '500' },
  recAddBtn: {
    height: 36, borderRadius: 18, overflow: 'hidden',
    elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 4,
  },
  recAddBtnGradient: { flex: 1, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },

  headerIconBtn: {
    width: 38, height: 38, borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  noriIconWrapper: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: ACCENT,
    alignItems: 'center', justifyContent: 'center',
  },
  tokenBadge: {
    position: 'absolute', top: -4, right: -4,
    width: 16, height: 16, borderRadius: 8,
    backgroundColor: '#EF4444',
    alignItems: 'center', justifyContent: 'center',
  },
  tokenBadgeText: { color: '#FFF', fontSize: 9, fontFamily: 'Metropolis-SemiBold' },

  // ── Section chrome ──
  section: { marginBottom: 12 },
  sectionHeader: { marginBottom: 12 },
  sectionTitle: { fontFamily: 'Metropolis-SemiBold', fontSize: 15, fontWeight: '600', marginBottom: 2 },
  sectionSubtitle: { fontFamily: 'Metropolis', fontSize: 12, letterSpacing: 0.2 },

  // ── Aura Score Card (rewards section reuse) ──
  AuraScoreCard2: {},
  // ── Meal Slot Styles ──
  mealSlotContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 16,
    borderLeftWidth: 4,
    ...cardShadow,
    elevation: 2,
  },
  mealSlotIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mealSlotInfo: {
    flex: 1,
    marginLeft: 12,
  },
  mealSlotName: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: 15,
    marginBottom: 2,
  },
  mealSlotCal: {
    fontFamily: 'Metropolis',
    fontSize: 12,
  },
  mealSlotStatus: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  mealSlotStatusText: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: 11,
  },
});
