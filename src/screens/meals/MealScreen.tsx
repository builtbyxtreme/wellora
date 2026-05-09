import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TextInput, 
  TouchableOpacity, 
  FlatList, 
  ScrollView, 
  ActivityIndicator,
  Animated,
  Dimensions,
  Image,
  Platform,
  RefreshControl,
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import Modal from 'react-native-modal';
import { BlurView } from 'expo-blur';
import { startOfWeek, addDays, format, isSameDay } from 'date-fns';

import { supabase, getNextBusinessDay, recordMealOrderToDb } from '../../lib/supabase';
import { useAppStore } from '../../state/appStore';
import { useTheme } from '../../theme/useTheme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePlanGates } from '../../hooks/usePlanGates';
import CheatMealOrderModal from '../../components/CheatMealOrderModal';
import AddExtraDishModal from '../../components/AddExtraDishModal';
import MealImage from '../../components/MealImage';
import { rs, rf, SPACING, RADIUS, FONT, ICON, SCREEN_W, CONTENT_W, CARD_W_2 } from '../../utils/responsive';
import { AnimatedCard } from '../../components/AnimatedCard';
import { PressableButton } from '../../components/PressableButton';
import { CustomRefreshIndicator } from '../../components/CustomRefreshIndicator';
import { SplashLoader } from '../../components/SplashLoader';

// Remove direct Dimensions call as we use SCREEN_W from responsive utility

const CHEAT_MEALS = [
  { id: 'c1', name: 'Beef Burger', image: 'file:///C:/Users/acer/.gemini/antigravity/brain/9b333fee-36b9-4461-b608-0e5f320e5bf7/beef_burger_cheat_meal_1777753257069.png', calories: 680, protein: 35, carbs: 45, fat: 30, fibre: 3, vitamins: 'B12, Iron', price: 249 },
  { id: 'c2', name: 'Margherita Pizza', image: 'file:///C:/Users/acer/.gemini/antigravity/brain/9b333fee-36b9-4461-b608-0e5f320e5bf7/margherita_pizza_cheat_meal_1777753541035.png', calories: 720, protein: 25, carbs: 80, fat: 28, fibre: 4, vitamins: 'Calcium, A', price: 299 },
  { id: 'c3', name: 'Chocolate Cake', image: 'file:///C:/Users/acer/.gemini/antigravity/brain/9b333fee-36b9-4461-b608-0e5f320e5bf7/chocolate_cake_cheat_meal_1777753639934.png', calories: 540, protein: 6, carbs: 65, fat: 26, fibre: 2, vitamins: 'Magnesium', price: 199 },

  { id: 'c4', name: 'Fried Chicken', image: 'file:///C:/Users/acer/.gemini/antigravity/brain/9b333fee-36b9-4461-b608-0e5f320e5bf7/fried_chicken_cheat_meal_1777753655988.png', calories: 590, protein: 32, carbs: 20, fat: 38, fibre: 1, vitamins: 'Niacin', price: 279 },
  { id: 'c5', name: 'Loaded Nachos', image: 'file:///C:/Users/acer/.gemini/antigravity/brain/9b333fee-36b9-4461-b608-0e5f320e5bf7/loaded_nachos_cheat_meal_1777753991533.png', calories: 620, protein: 18, carbs: 55, fat: 32, fibre: 6, vitamins: 'C, K', price: 229 },
  { id: 'c6', name: 'Ice Cream Sundae', image: 'https://images.unsplash.com/photo-1563805042-7684c8a9e9ce?q=80&w=300&auto=format&fit=crop', calories: 480, protein: 8, carbs: 58, fat: 22, fibre: 0, vitamins: 'Calcium', price: 179 },
];

const MOCK_MEALS = [
  { id: 'm1', name: 'Oatmeal & Berries', category: 'Breakfast', image: null, calories: 320, protein: 12, carbs: 45, fat: 8, fibre: 6, vitamins: 'A, C', price: 149, is_dietitian_pick: true },
  { id: 'm2', name: 'Grilled Chicken Salad', category: 'Lunch', image: null, calories: 450, protein: 35, carbs: 15, fat: 18, fibre: 8, vitamins: 'B6, K', price: 299, is_dietitian_pick: true },
  { id: 'm3', name: 'Salmon Quinoa Bowl', category: 'Dinner', image: null, calories: 520, protein: 40, carbs: 35, fat: 22, fibre: 5, vitamins: 'D, Omega-3', price: 349, is_dietitian_pick: false },
  // Premium Plus Evening Snacks
  { id: 'es1', name: 'Mixed Nuts & Seeds', category: 'Evening Snack', image: null, calories: 180, protein: 6, carbs: 8, fat: 15, fibre: 3, vitamins: 'E, Magnesium', price: 89, is_dietitian_pick: true, is_evening_snack: true },
  { id: 'es2', name: 'Banana Protein Shake', category: 'Evening Snack', image: null, calories: 220, protein: 20, carbs: 25, fat: 2, fibre: 3, vitamins: 'Potassium', price: 99, is_dietitian_pick: true, is_evening_snack: true },
  { id: 'es3', name: 'Cottage Cheese Bowl', category: 'Evening Snack', image: null, calories: 150, protein: 15, carbs: 5, fat: 5, fibre: 0, vitamins: 'Calcium', price: 109, is_dietitian_pick: false, is_evening_snack: true },
  { id: 'es4', name: 'Fruit & Yogurt Cup', category: 'Evening Snack', image: null, calories: 160, protein: 8, carbs: 22, fat: 4, fibre: 2, vitamins: 'C, Calcium', price: 79, is_dietitian_pick: true, is_evening_snack: true },
  { id: 'es5', name: 'Hummus & Veggie Sticks', category: 'Evening Snack', image: null, calories: 140, protein: 4, carbs: 12, fat: 8, fibre: 4, vitamins: 'A, K', price: 89, is_dietitian_pick: false, is_evening_snack: true },
];

type TabType = 'All' | 'Breakfast' | 'Lunch' | 'Dinner' | 'Evening Snack' | 'Cheat' | 'meals' | 'snacks' | 'cheat';

const TRIAL_TABS = (colors: any) => [
  {
    id: 'meals',
    label: 'Main Courses',
    icon: 'restaurant',
    color: colors.success,
  },
  {
    id: 'snacks',
    label: 'Snacks',
    icon: 'local-cafe',
    color: colors.primary,
  },
];

function SubscribeNudgeBanner({ colors }: { colors: any }) {
  const navigation = useNavigation<any>();
  return (
    <AnimatedCard delay={0}>
      <PressableButton 
        onPress={() => navigation.navigate('PlanSelection')}
        style={{
          marginHorizontal: 16,
          marginVertical: SPACING.sm,
          padding: 16,
          backgroundColor: colors.card,
          borderRadius: RADIUS.md,
          borderWidth: 1,
          borderColor: colors.border,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12
        }}
      >
        <LinearGradient
          colors={colors.gradient}
          style={{ width: rs(40), height: rs(40), borderRadius: rs(12), alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="sparkles" size={rs(20)} color="#FFF" />
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: 'Metropolis-SemiBold', fontSize: rf(14), color: colors.text }}>
            Enjoying the trial?
          </Text>
          <Text style={{ fontFamily: 'Metropolis', fontSize: rf(12), color: colors.textSecondary, marginTop: rs(2) }}>
            Subscribe now to keep your meal plan active!
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={rs(16)} color={colors.textMuted} />
      </PressableButton>
    </AnimatedCard>
  );
}

export default function MealScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { userId, userPlan, isTrialActive, trialDaysRemaining, canOrderMealCategory, getDailyMealLimit, hasFeatureAccess, recordMealOrder: storeRecordMealOrder, trialEndDate } = useAppStore();
  const recordMealOrder = storeRecordMealOrder || (() => {});
  const dailyMealLimit = getDailyMealLimit();
  
  const { colors, brand, fonts, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const TAB_BAR_HEIGHT = 60;
  const headerTop = Math.max(insets.top, Platform.OS === 'android' ? 24 : 44);

  const { canOrderMeals, canViewMealCalendar, canAccessCheatMenu, trialDaysLeft } = usePlanGates();

  const canAccessNutritionTracker = isTrialActive || 
                                     ['basic','premium','premiumPlus'].includes(userPlan || '');

  const canBookNutritionist = ['premium','premiumPlus'].includes(userPlan || '');

  const canAccessWhatsApp = userPlan === 'premiumPlus';

  const [searchQuery, setSearchQuery] = useState('');
  const hasFoodSubscription = ['trial3day', 'basic', 'premium', 'premiumPlus'].includes(userPlan || '');
  const isTrialView = userPlan === 'trial7day' || userPlan === 'none';
  const [activeTab, setActiveTab] = useState<TabType>(route.params?.tab || (isTrialView ? 'meals' : (hasFoodSubscription ? 'Breakfast' : 'All')));
  const [viewMode, setViewMode] = useState<'plan' | 'all' | 'cheat'>(
    route.params?.tab === 'Cheat' ? 'all' : (userPlan === 'trial7day' ? 'all' : (canViewMealCalendar ? 'plan' : 'all'))
  );
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [refreshing, setRefreshing] = useState(false);
  
  useEffect(() => {
    if (!canViewMealCalendar && viewMode === 'plan') {
      setViewMode('all');
    }
  }, [canViewMealCalendar]);
  
  const [meals, setMeals] = useState<any[]>([]);
  const [loggedDates, setLoggedDates] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [scheduledOrders, setScheduledOrders] = useState<any[]>([]);
  const [isMealPickerVisible, setIsMealPickerVisible] = useState(false);
  const [pickingCategory, setPickingCategory] = useState<string | null>(null);
  
  const [selectedMealModal, setSelectedMealModal] = useState<any>(null);
  const [snackbarMsg, setSnackbarMsg] = useState('');

  const [cheatOrderModalVisible, setCheatOrderModalVisible] = useState(false);
  const [isExtraDishModalVisible, setIsExtraDishModalVisible] = useState(false);
  const [orderingCheatMeal, setOrderingCheatMeal] = useState<any>(null);



  // Calendar Generation
  const todayDate = new Date();
  const isTrial = userPlan === 'trial3day';
  const calendarDays = isTrial ? 3 : 7;
  const weekDays = Array.from({ length: calendarDays }).map((_, i) => addDays(todayDate, i));

  useEffect(() => {
    fetchData();
  }, [activeTab, selectedDate]);

  const fetchData = async () => {
    setLoading(true);
    if (!userId) { setLoading(false); return; }

    try {
      // Fetch Logged Dates for dots (optional, keeping forward looking window)
      const sIso = todayDate.toISOString();
      const eIso = addDays(todayDate, 6).toISOString();
      
      const { data: logData } = await supabase
        .from('meal_logs')
        .select('created_at')
        .eq('user_id', userId)
        .gte('created_at', sIso)
        .lte('created_at', eIso);
      
      if (logData) {
        const dates = logData.map(d => format(new Date(d.created_at), 'yyyy-MM-dd'));
        setLoggedDates([...new Set(dates)]);
      }

      // Fetch Admin Meal Schedule for Selected Date
      const selectedDateStr = format(selectedDate, 'yyyy-MM-dd');
      const { data: scheduleData, error: scheduleError } = await supabase
        .from('meal_schedule')
        .select(`
          id,
          date,
          meal_id ( id, name, calories, protein, carbs, fat, fibre, vitamins, price, image:image_url )
        `)
        .eq('date', selectedDateStr);

      if (scheduleError) {
        console.error('DEBUG-MEAL-SCHEDULE Error fetching meal schedule:', scheduleError);
      }
      
      let finalSchedule: any[] = [];
      if (scheduleData && scheduleData.length > 0) {
        finalSchedule = scheduleData.filter(item => item.meal_id?.category !== 'Evening Snack').map(item => ({
          status: 'Scheduled',
          delivery_date: selectedDateStr,
          meals: item.meal_id
        }));
      } else {
        // Temporary placeholder for all weeks: generate temporary menu for now
        finalSchedule = [
          { status: 'Scheduled', delivery_date: selectedDateStr, meals: MOCK_MEALS.find(m => m.category === 'Breakfast') || MOCK_MEALS[0] },
          { status: 'Scheduled', delivery_date: selectedDateStr, meals: MOCK_MEALS.find(m => m.category === 'Lunch') || MOCK_MEALS[1] },
          { status: 'Scheduled', delivery_date: selectedDateStr, meals: MOCK_MEALS.find(m => m.category === 'Dinner') || MOCK_MEALS[2] },
        ];
      }

      if (userPlan === 'premiumPlus') {
        const { data: snackData, error: snackError } = await supabase
          .from('plan_meals')
          .select('meal_schedule ( meal_id ( id, name, calories, protein, carbs, fat, fibre, vitamins, price, image:image_url ) )')
          .eq('plan_type', 'premium_plus')
          .eq('meal_slot', 'evening_snack')
          .limit(1);

        if (snackError) {
          console.error('DEBUG-PLAN-MEALS Error fetching snack:', snackError);
        }

        if (snackData && snackData.length > 0 && snackData[0].meal_schedule?.meal_id) {
          finalSchedule.push({
            status: 'Scheduled',
            delivery_date: selectedDateStr,
            meals: { ...(snackData[0].meal_schedule.meal_id as any), category: 'Evening Snack' }
          });
        } else {
          finalSchedule.push({ status: 'Scheduled', delivery_date: selectedDateStr, meals: MOCK_MEALS.find(m => m.category === 'Evening Snack') || MOCK_MEALS[3] });
        }
      }
      
      setScheduledOrders(finalSchedule);

      // Fetch Meals
      const { data: mealData, error } = await supabase
        .from('meals')
        .select('*')
        .eq('is_active', true);

      // Fallback to mock meals if table is empty or schema missing
      let fetchedMeals = mealData && mealData.length > 0 ? mealData : MOCK_MEALS;

      if (activeTab !== 'All' && activeTab !== 'Cheat') {
        fetchedMeals = fetchedMeals.filter(m => m.category === activeTab);
      }

      setMeals(fetchedMeals);
    } catch (e) {
      console.error(e);
      setMeals(MOCK_MEALS); // fallback
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
  };

  const triggerHaptic = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

  const handleOrder = async (meal: any) => {
    triggerHaptic();
    if (!userId) return;

    // ── Per-category daily meal limit (Basic / Trial) ──────────────────────
    const mealCategory = meal.category || 'Cheat';
    if (mealCategory !== 'Cheat' && !canOrderMealCategory(mealCategory)) {
      showSnackbar(`⚠️ You've already ordered ${mealCategory} today`);
      return;
    }
    // ───────────────────────────────────────────────────────────────────────

    try {
      // Use the selected date from the calendar for the delivery date
      const deliveryDate = format(selectedDate, 'yyyy-MM-dd');

      await supabase.from('orders').insert({
        user_id: userId,
        meal_id: meal.id,
        delivery_date: deliveryDate,
        status: 'Scheduled'
      });

      // Record in store with category for daily tracking
      try { recordMealOrder(meal.name, mealCategory); } catch(e) {}
      try { await recordMealOrderToDb(userId, meal.name); } catch(e) {}

      showSnackbar(`✅ Ordered! Delivery: ${deliveryDate}`);
      setSelectedMealModal(null);
      fetchData(); // Refresh the meals/orders
    } catch (error) {
      console.error(error);
      showSnackbar(`❌ Failed to order meal`);
    }
  };

  const handleCheatOrderConfirm = async (target: 'myself' | 'other') => {
    if (!orderingCheatMeal) return;

    try {
      const todayStr = format(new Date(), 'yyyy-MM-dd');
      const deliveryDate = getNextBusinessDay();

      if (target === 'myself') {
        // 1. INSERT into orders table
        await supabase.from('orders').insert({
          user_id: userId,
          meal_id: orderingCheatMeal.id,
          meal_name: orderingCheatMeal.name,
          date: todayStr,
          delivery_date: deliveryDate,
          status: 'Scheduled',
          delivery_note: 'cheat_meal'
        });

        // 2. UPDATE appStore
        try { recordMealOrder(orderingCheatMeal.name, 'Cheat'); } catch (e) {}

        fetchData();
        // Do not close modal here, it will handle its own success state
      } else {
        // For someone else - just standard order
        await supabase.from('orders').insert({
          user_id: userId,
          meal_id: orderingCheatMeal.id,
          delivery_date: deliveryDate,
          status: 'Scheduled',
          delivery_note: 'cheat_meal_other'
        });
        showSnackbar(`✅ Ordered for someone else! Delivery: ${deliveryDate}`);
        fetchData();
      }
    } catch (e) {
      console.error('Failed to order cheat meal', e);
      showSnackbar(`❌ Failed to order meal`);
      throw e;
    }
  };

  const showSnackbar = (msg: string) => {
    setSnackbarMsg(msg);
    setTimeout(() => setSnackbarMsg(''), 3000);
  };

  const getTabColor = (tab: TabType) => {
    if (tab === 'Breakfast') return colors.accent;
    if (tab === 'Lunch') return colors.success;
    if (tab === 'Dinner') return colors.primary;
    if (tab === 'Evening Snack') return colors.primaryLight;
    if (tab === 'Cheat') return colors.accent;
    return colors.success; // All
  };

  const filteredMeals = meals.filter(m => m.name.toLowerCase().includes(searchQuery.toLowerCase()));

  const handleSlotAction = (category: string) => {
    triggerHaptic();
    setPickingCategory(category);
    setIsMealPickerVisible(true);
  };

  const handlePickMeal = async (meal: any) => {
    triggerHaptic();
    setIsMealPickerVisible(false);
    setLoading(true);
    
    const existingOrder = scheduledOrders.find(o => o.meals?.category === pickingCategory);
    const dateStr = format(selectedDate, 'yyyy-MM-dd');
    
    try {
      if (existingOrder) {
        await supabase.from('orders').update({ meal_id: meal.id }).eq('id', existingOrder.id);
      } else {
        await supabase.from('orders').insert({
          user_id: userId,
          meal_id: meal.id,
          delivery_date: dateStr,
          status: 'Scheduled'
        });
      }
      showSnackbar(`✅ ${pickingCategory} updated!`);
      fetchData();
    } catch (e) {
      console.error(e);
      showSnackbar(`❌ Failed to update meal`);
      setLoading(false);
    }
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'Preparing': return { backgroundColor: `${colors.accent}22`, borderColor: colors.accent };
      case 'Out for Delivery': return { backgroundColor: `${colors.primary}22`, borderColor: colors.primary };
      case 'Delivered': return { backgroundColor: `${colors.success}22`, borderColor: colors.success };
      default: return { backgroundColor: `${colors.textMuted}22`, borderColor: colors.border };
    }
  };
  const getStatusTextStyle = (status: string) => {
    switch (status) {
      case 'Preparing': return { color: colors.accent };
      case 'Out for Delivery': return { color: colors.primary };
      case 'Delivered': return { color: colors.success };
      default: return { color: colors.textMuted };
    }
  };

  const renderMealSlot = (category: 'Breakfast' | 'Lunch' | 'Dinner' | 'Evening Snack', index: number) => {
    if (activeTab !== 'All' && activeTab !== category) return null;

    const order = scheduledOrders.find(o => o.meals?.category === category);
    const meal = order?.meals;
    const catColors: Record<string, string> = { Breakfast: colors.accent, Lunch: colors.success, Dinner: colors.primary, 'Evening Snack': colors.primaryLight };
    const cColor = catColors[category] || colors.border;

    if (meal) {
      const isToday = isSameDay(selectedDate, new Date());
      const deliveryStatus = order?.status?.toLowerCase() || 'scheduled';
      const isDelivered = deliveryStatus === 'delivered';

      return (
        <AnimatedCard key={category} delay={index * 80} style={{ marginBottom: 16 }}>
          <TouchableOpacity 
            style={{
              borderRadius: 16, overflow: 'hidden',
              borderWidth: 1,
              borderColor: isDelivered ? colors.success : colors.border,
              marginHorizontal: 16,
              backgroundColor: colors.card
            }}
            onPress={() => { triggerHaptic(); setSelectedMealModal(meal); }}
            activeOpacity={0.9}
          >
            <View style={{ position: 'relative' }}>
              <MealImage 
                imageUrl={meal.image} 
                mealName={meal.name} 
                size={400} 
                style={{ width: '100%', height: rs(120), borderRadius: 0 }} 
              />
              {/* Category Overlay */}
              <View style={{
                position: 'absolute', top: 12, left: 12,
                backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 8, 
                paddingVertical: 4, borderRadius: 8
              }}>
                <Text style={{ color: '#FFF', fontFamily: 'Metropolis-SemiBold', fontSize: 11 }}>
                  {category}
                </Text>
              </View>

            </View>
            <View style={{ padding: 16 }}>
              <Text style={{ fontFamily: 'Metropolis-SemiBold', fontSize: 16, color: colors.text }}>
                {meal.name}
              </Text>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                <Text style={{ fontFamily: 'Metropolis', fontSize: 14, color: colors.textMuted }}>
                  {meal.calories} cal · {meal.protein}g protein
                </Text>
                {isDelivered && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <MaterialIcons name="check-circle" size={16} color={colors.success} />
                    <Text style={{ fontFamily: 'Metropolis-SemiBold', fontSize: 12, color: colors.success }}>
                      Logged
                    </Text>
                  </View>
                )}
                {isToday && !isDelivered && (
                  <Text style={{ fontFamily: 'Metropolis-SemiBold', fontSize: 12, color: colors.accent }}>
                    Arriving today
                  </Text>
                )}
              </View>
            </View>
          </TouchableOpacity>

          {/* Cheat Meal Button */}
          <PressableButton 
            style={styles.addExtraBtnSmall} 
            onPress={() => { triggerHaptic(); setIsExtraDishModalVisible(true); }}
          >
            <Text style={[styles.addExtraBtnSmallText, { color: colors.primary }]}>+ Cheat Meal</Text>
          </PressableButton>
        </AnimatedCard>
      );
    } else {
      const canAdd = canOrderMealCategory(category);
      return (
        <AnimatedCard key={category} delay={index * 80} style={{ marginBottom: 16 }}>
          <PressableButton 
            style={[styles.mealSlotCardEmpty, { backgroundColor: colors.card, borderColor: colors.border }, !canAdd && { opacity: 0.6 }]} 
            onPress={() => canAdd ? handleSlotAction(category) : showSnackbar(`⚠️ You've reached your daily meal limit`)}
            disabled={!canAdd}
          >
            <View style={[styles.slotColorBar, { backgroundColor: cColor }]} />
            <View style={styles.slotContent}>
              <View style={styles.slotHeader}>
                <View style={[styles.categoryBadge, { backgroundColor: cColor }]}>
                  <Text style={styles.categoryBadgeText}>{category}</Text>
                </View>
              </View>
              <View style={styles.slotEmptyBody}>
                {canAdd ? (
                  <View style={[styles.slotEmptyBtn, { borderColor: colors.primary }]}>
                    <Text style={[styles.slotEmptyBtnText, { color: colors.primary }]}>+ Choose Meal</Text>
                  </View>
                ) : (
                  <View style={[styles.slotEmptyBtn, { backgroundColor: `${colors.textMuted}15`, borderColor: colors.textMuted }]}>
                    <Text style={[styles.slotEmptyBtnText, { color: colors.textMuted }]}>🔒 Limit Reached</Text>
                  </View>
                )}
              </View>
            </View>
          </PressableButton>
        </AnimatedCard>
      );
    }
  };

  const renderMealCard = (meal: any, index: number, isCheat = false) => {
    const mealCategory = meal.category || 'Cheat';
    const alreadyOrdered = !isCheat && !canOrderMealCategory(mealCategory);
    return (
    <AnimatedCard 
      key={meal.id} 
      delay={index * 80}
      style={[
        styles.mealCard, 
        { backgroundColor: colors.card, borderColor: isCheat ? colors.accent : colors.border },
        isCheat && styles.cheatGlow,
        alreadyOrdered && styles.mealCardOrdered,
      ]}
    >
      <TouchableOpacity 
        onPress={() => { triggerHaptic(); setSelectedMealModal(meal); }}
        activeOpacity={0.9}
        style={{ flex: 1 }}
      >
        <View style={styles.mealCardHeader}>
          <View style={[styles.categoryBadge, { backgroundColor: getTabColor(meal.category || 'Cheat') }]}>
            <Text style={styles.categoryBadgeText}>{meal.category || 'Cheat'}</Text>
          </View>
          {alreadyOrdered && (
            <View style={[styles.orderedBadge, { backgroundColor: colors.success }]}>
              <Text style={styles.orderedBadgeText}>✓ Ordered Today</Text>
            </View>
          )}
          {!alreadyOrdered && meal.is_dietitian_pick && (
            <View style={[styles.dietitianRibbon, { backgroundColor: colors.primary }]}>
              <Text style={styles.dietitianRibbonText}>Dietitian Pick <MaterialIcons name="medical-services" size={10} color="#FFF" /></Text>
            </View>
          )}
        </View>

        <View style={styles.mealCardBody}>
          <View style={styles.mealImagePlaceholder}>
            <MealImage imageUrl={meal.image} mealName={meal.name} size={60} />
          </View>
          <View style={styles.mealInfo}>
            <Text style={[styles.mealName, { color: colors.text }]}>{meal.name}</Text>
            <View style={styles.pillsRow}>
              <Text style={[styles.macroPill, { backgroundColor: colors.cardElevated, color: colors.textMuted }]}>{meal.calories} cal</Text>
              <Text style={[styles.macroPill, { backgroundColor: colors.cardElevated, color: colors.textMuted }]}>{meal.protein}g P</Text>
              <Text style={[styles.macroPill, { backgroundColor: colors.cardElevated, color: colors.textMuted }]}>{meal.carbs}g C</Text>
              <Text style={[styles.macroPill, { backgroundColor: colors.cardElevated, color: colors.textMuted }]}>{meal.fat}g F</Text>
            </View>
          </View>
        </View>

        <View style={styles.mealCardFooter}>
          <Text style={[styles.priceText, { color: colors.text }]}>₹{meal.price}</Text>
          {!canOrderMeals ? (
            <PressableButton 
              style={[styles.lockedOrderCardBtn, { borderColor: colors.accent }]}
              onPress={() => { triggerHaptic(); navigation.navigate('PlanSelection'); }}
            >
              <Ionicons name="lock-closed" size={14} color={colors.accent} style={{marginRight: 4}} />
              <Text style={[styles.lockedOrderCardBtnText, { color: colors.accent }]}>View Plans</Text>
            </PressableButton>
          ) : (
            <PressableButton 
              style={[styles.orderBtnWrapper, alreadyOrdered && { opacity: 0.4 }]}
              onPress={() => handleOrder(meal)}
              disabled={alreadyOrdered}
            >
              <LinearGradient 
                colors={alreadyOrdered ? [colors.border, colors.border] : colors.gradient as any} 
                style={styles.orderBtn}
              >
                <Text style={styles.orderBtnText}>{alreadyOrdered ? 'Done' : 'Order'}</Text>
              </LinearGradient>
            </PressableButton>
          )}
        </View>
      </TouchableOpacity>

      {/* Cheat Meal Button */}
      <PressableButton 
        style={styles.addExtraBtnCard} 
        onPress={() => { triggerHaptic(); setIsExtraDishModalVisible(true); }}
      >
        <Text style={[styles.addExtraBtnCardText, { color: colors.primary }]}>+ Cheat Meal</Text>
      </PressableButton>
    </AnimatedCard>
    );
  };

  const renderCheatCard = (meal: any, index: number) => (
    <AnimatedCard 
      key={meal.id} 
      delay={index * 80}
      style={[styles.cheatCard, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]}
    >
      <TouchableOpacity 
        onPress={() => { triggerHaptic(); setSelectedMealModal(meal); }}
        activeOpacity={0.9}
        style={{ flex: 1 }}
      >
        <Image source={{ uri: meal.image }} style={styles.cheatImage} />
        <View style={styles.cheatCardBody}>
          <Text style={[styles.cheatMealName, { color: colors.text }]} numberOfLines={1}>{meal.name}</Text>
          <View style={[styles.cheatCaloriePill, { backgroundColor: `${colors.accent}15` }]}>
            <Text style={[styles.cheatCalorieText, { color: colors.accent }]}>{meal.calories} cal</Text>
          </View>
          <View style={styles.cheatFooter}>
            <Text style={[styles.cheatPrice, { color: colors.text }]}>₹{meal.price}</Text>
            <PressableButton 
              style={styles.cheatOrderBtnWrapper}
              onPress={() => { triggerHaptic(); setOrderingCheatMeal(meal); setCheatOrderModalVisible(true); }}
            >
              <LinearGradient colors={colors.gradient} style={styles.orderBtn}>
                <Text style={styles.orderBtnText}>Order</Text>
              </LinearGradient>
            </PressableButton>
          </View>
        </View>
      </TouchableOpacity>

      {/* Add Extra Dish Button */}
      <PressableButton 
        style={styles.addExtraBtnCard} 
        onPress={() => { triggerHaptic(); setIsExtraDishModalVisible(true); }}
      >
        <Text style={[styles.addExtraBtnCardText, { color: colors.primary }]}>+ Add Extra Dish</Text>
      </PressableButton>
    </AnimatedCard>
  );

  return (
    <SplashLoader isLoading={loading}>
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <StatusBar 
          backgroundColor={colors.background} 
          barStyle={isDark ? 'light-content' : 'dark-content'} 
          translucent={false}
        />
        <View style={styles.container}>

      {/* HEADER: Title only, no right icons */}
      <View style={[styles.screenHeader, { paddingTop: headerTop }]}>
        <Text style={[styles.screenTitle, { color: colors.text }]}>Meals <Ionicons name="restaurant-outline" size={24} /></Text>
      </View>

      {/* SEARCH BAR — full TextInput, NOT a navigation icon */}
      <View style={[styles.searchContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Ionicons name="search" size={18} color={colors.textSecondary} style={styles.searchIcon} />
        <TextInput
          style={[styles.searchInput, { color: colors.text }]}
          placeholder="Search meals..."
          placeholderTextColor={colors.textSecondary}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        )}
      </View>

      {/* FREE TRIAL BROWSE BANNER */}
      {!canOrderMeals && (
        <View style={styles.browseBannerContainer}>
          <Text style={styles.browseBannerTitle}><Ionicons name="eye-outline" size={14} /> You're on the free trial — browsing mode only</Text>
          <TouchableOpacity 
            style={styles.browseBannerBtnWrap} 
            onPress={() => { triggerHaptic(); navigation.navigate('PlanSelection'); }}
            activeOpacity={0.8}
          >
            <LinearGradient colors={colors.gradient as any} style={styles.browseBannerGradient}>
              <Text style={styles.browseBannerBtnText}>Subscribe to start ordering your daily meals →</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      )}

      {/* 3-DAY TRIAL USER BANNER */}
      {canOrderMeals && ['trial', 'trial3day'].includes(userPlan || '') && isTrialActive && (
        <View style={[styles.browseBannerContainer, { backgroundColor: 'rgba(4, 130, 95, 0.1)', borderColor: '#04825F' }]}>
          <Text style={[styles.browseBannerTitle, { color: '#04825F' }]}><Ionicons name="time-outline" size={14} /> {trialDaysLeft} {trialDaysLeft === 1 ? 'day' : 'days'} of food trial remaining</Text>
          <TouchableOpacity 
            style={styles.browseBannerBtnWrap} 
            onPress={() => { triggerHaptic(); navigation.navigate('PlanSelection'); }}
            activeOpacity={0.8}
          >
            <LinearGradient colors={colors.gradient as any} style={styles.browseBannerGradient}>
              <Text style={styles.browseBannerBtnText}>Upgrade for 7 days →</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      )}

      {/* VIEW TOGGLE */}
      {(canViewMealCalendar && !hasFoodSubscription) ? (
        <View style={styles.viewToggleContainer}>
          <TouchableOpacity
            style={[styles.viewToggleBtn, viewMode === 'plan' && styles.viewToggleBtnActive]}
            onPress={() => { triggerHaptic(); setViewMode('plan'); }}
          >
            <Text style={[styles.viewToggleText, viewMode === 'plan' && styles.viewToggleTextActive]}>My Plan</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.viewToggleBtn, viewMode === 'all' && styles.viewToggleBtnActive]}
            onPress={() => { triggerHaptic(); setViewMode('all'); setActiveTab('All'); }}
          >
            <Text style={[styles.viewToggleText, viewMode === 'all' && styles.viewToggleTextActive]}>All Meals</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={{ flex: 1, position: 'relative', backgroundColor: colors.background }}>
        {/* DAILY MEAL USAGE COUNTER — shown in plan view */}
      {viewMode === 'plan' && (
        <View style={styles.dailyLimitRow}>
          <Text style={[styles.dailyLimitText, { color: colors.text }]}>
            {dailyMealLimit === 999 ? <><Ionicons name="infinite" size={14} /> Unlimited meals today</> : <><Ionicons name="restaurant-outline" size={14} /> {scheduledOrders.filter(o => format(selectedDate,'yyyy-MM-dd') === o.delivery_date).length} / {dailyMealLimit} meals planned</>}
          </Text>
          {dailyMealLimit === 0 && (
            <TouchableOpacity onPress={() => { triggerHaptic(); navigation.navigate('PlanSelection'); }} style={styles.upgradePill}>
              <Text style={styles.upgradePillText}>Upgrade</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
      {/* 7-DAY CALENDAR (Only shown in 'plan' view) */}
      {viewMode === 'plan' && (
        <View style={styles.calendarContainer}>
          <Text style={{color: colors.textPrimary, fontFamily: 'Metropolis-SemiBold', fontSize: 16, marginBottom: 4, paddingHorizontal: 16}}>
            {isTrial ? 'Your 3-Day Trial Meal Plan' : (userPlan === 'premiumPlus' ? 'Your 7-Day Premium Plus Plan' : 'Your 7-Day Meal Plan')}
          </Text>
          <Text style={{color: colors.textSecondary, fontFamily: 'Metropolis', fontSize: 13, marginBottom: 16, paddingHorizontal: 16}}>
            <Ionicons name="information-circle-outline" size={14} /> Your menu is pre-scheduled by our team
          </Text>
          <FlatList
            data={weekDays}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16 }}
            keyExtractor={(item) => item.toISOString()}
            renderItem={({ item }) => {
              const isSel = isSameDay(item, selectedDate);
              const isToday = isSameDay(item, new Date());
              const dateStr = format(item, 'yyyy-MM-dd');
              const hasLog = loggedDates.includes(dateStr);
              return (
                <TouchableOpacity
                  style={[
                    styles.dayCard, 
                    isToday && styles.dayCardToday,
                    isSel && styles.dayCardSel
                  ]}
                  onPress={() => { triggerHaptic(); setSelectedDate(item); }}
                >
                  <Text style={[styles.dayLetter, (isToday || isSel) ? {color: '#FFF'} : {color: colors.textSecondary}]}>
                    {format(item, 'EEE')}
                  </Text>
                  <Text style={[styles.dayNumber, (isToday || isSel) ? {color: '#FFF'} : {color: colors.textPrimary}]}>
                    {format(item, 'd')}
                  </Text>
                  {isToday && <Text style={styles.todayLabel}>Today</Text>}
                  {hasLog && !isToday && <View style={styles.logDot} />}
                </TouchableOpacity>
              );
            }}
          />
        </View>
      )}
      {/* FILTER TABS */}
      <View style={[styles.tabsContainer, { borderBottomColor: colors.border }]}>
        {isTrialView ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: 16,
              gap: 8,
              paddingVertical: 8,
            }}
          >
            {TRIAL_TABS(colors).map(tab => {
              const isActive = activeTab === tab.id;
              return (
                <TouchableOpacity
                  key={tab.id}
                  onPress={() => { triggerHaptic(); setActiveTab(tab.id as any); }}
                  style={{
                    flexDirection: 'row', alignItems: 'center',
                    gap: rs(6),
                    paddingHorizontal: rs(16), paddingVertical: rs(9),
                    borderRadius: RADIUS.full,
                    backgroundColor: isActive
                      ? tab.color
                      : colors.card,
                    borderWidth: 1.5,
                    borderColor: isActive ? tab.color : colors.border,
                  }}
                >
                  <MaterialIcons
                    name={tab.icon as any}
                    size={ICON.sm}
                    color={isActive ? '#FFF' : colors.textMuted}
                  />
                  <Text style={{
                    fontFamily: 'Metropolis-SemiBold',
                    fontSize: FONT.sm,
                    color: isActive ? '#FFF' : colors.textMuted,
                  }}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16 }}>
            {(['All', 'Breakfast', 'Lunch', 'Dinner', 'Evening Snack', 'Cheat'] as TabType[])
                .filter(tab => tab !== 'Evening Snack' || userPlan === 'premiumPlus')
                .filter(tab => tab !== 'Cheat')
                .filter(tab => tab !== 'All' || !hasFoodSubscription)
                .map(tab => {
                const isSel = activeTab === tab;
                const tColor = getTabColor(tab);
                return (
                  <TouchableOpacity 
                    key={tab} 
                    onPress={() => { triggerHaptic(); setActiveTab(tab); }}
                    style={[styles.tabBtn, isSel && { borderBottomColor: tColor }]}
                  >
                    <Text style={[styles.tabText, { color: isSel ? tColor : colors.textSecondary }, isSel && { fontWeight: 'bold' }]}>
                      {tab}
                    </Text>
                  </TouchableOpacity>
                );
              })}
          </ScrollView>
        )}
      </View>

      {/* MEALS LIST OR DAILY MENU SLOTS */}
      <View style={{ flex: 1 }}>
        <CustomRefreshIndicator refreshing={refreshing} />
        <ScrollView 
          contentContainerStyle={[styles.scrollContent, { paddingBottom: 80 + insets.bottom }]} 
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
        {loading ? (
          <ActivityIndicator color={colors.success} size="large" style={{ marginTop: 40 }} />
        ) : (
          <>
            {isTrialView ? (
              // ── TRIAL SPECIFIC VIEW ──
              <View>
                {activeTab === 'meals' && (
                  <View>
                    <SubscribeNudgeBanner colors={colors} />
                    <TrialMealSection title="Breakfast" icon="wb-sunny" color={colors.accent} meals={meals.filter(m => m.category === 'Breakfast')} colors={colors} renderCard={renderMealCard} />
                    <TrialMealSection title="Lunch" icon="restaurant" color={colors.success} meals={meals.filter(m => m.category === 'Lunch')} colors={colors} renderCard={renderMealCard} />
                    <TrialMealSection title="Dinner" icon="nights-stay" color={colors.primary} meals={meals.filter(m => m.category === 'Dinner')} colors={colors} renderCard={renderMealCard} />
                  </View>
                )}

                {activeTab === 'snacks' && (
                  <View>
                    <TrialMealSection title="Evening Snacks" icon="local-cafe" color={colors.primaryLight} meals={meals.filter(m => m.category === 'Evening Snack')} colors={colors} renderCard={renderMealCard} expandedByDefault={true} />
                  </View>
                )}


              </View>
            ) : (
              // ── STANDARD VIEW ──
              <>
                {viewMode === 'plan' ? (
                  <View>
                    {renderMealSlot('Breakfast', 0)}
                    {renderMealSlot('Lunch', 1)}
                    {renderMealSlot('Dinner', 2)}
                    {userPlan === 'premiumPlus' && renderMealSlot('Evening Snack', 3)}
                  </View>
                ) : (
                    filteredMeals.length > 0 ? (
                      filteredMeals.map((m, i) => renderMealCard(m, i))
                    ) : (
                      <View style={styles.emptyState}>
                        <Ionicons name="restaurant-outline" size={48} color={colors.textSecondary} style={{marginBottom:12}} />
                        <Text style={[styles.emptyTitle, { color: colors.text }]}>No meals found</Text>
                        <Text style={[styles.emptySub, { color: colors.textSecondary }]}>Try a different filter or date.</Text>
                      </View>
                    )
                  )}
              </>)}
          </>)}
      </ScrollView>

      {/* EXPIRED TRIAL OVERLAY */}
      {viewMode === 'plan' && isTrial && !isTrialActive && (
        <View style={[StyleSheet.absoluteFill, { zIndex: 100, justifyContent: 'center', alignItems: 'center' }]}>
          <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={{ backgroundColor: 'rgba(20,16,43,0.9)', padding: 32, borderRadius: 24, alignItems: 'center', marginHorizontal: 24, borderWidth: 1, borderColor: '#2D1F5A' }}>
            <Ionicons name="lock-closed" size={48} color="#FF6010" style={{ marginBottom: 16 }} />
            <Text style={{ color: '#FFF', fontFamily: 'PlayfairDisplay', fontSize: 24, marginBottom: 8 }}>Trial Expired</Text>
            <Text style={{ color: '#B0A8C8', fontFamily: 'Metropolis', fontSize: 14, textAlign: 'center', marginBottom: 24, lineHeight: 20 }}>
              Your 3-day trial has concluded. Subscribe to continue your meal plan and access premium features.
            </Text>
            <TouchableOpacity 
              style={{ backgroundColor: '#04825F', paddingHorizontal: 24, paddingVertical: 14, borderRadius: 16 }}
              onPress={() => { triggerHaptic(); navigation.navigate('PlanSelection'); }}
            >
              <Text style={{ color: '#FFF', fontFamily: 'Metropolis-SemiBold', fontSize: 14 }}>Upgrade Now →</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
      </View>
    </View>

      {/* SNACKBAR */}
      {snackbarMsg !== '' && (
        <View style={[styles.snackbar, { bottom: TAB_BAR_HEIGHT + insets.bottom + 16 }]}>
          <Text style={styles.snackbarText}>{snackbarMsg}</Text>
        </View>
      )}

      {/* NUTRITION PASSPORT MODAL */}
      <Modal 
        isVisible={!!selectedMealModal} 
        style={styles.bottomModal}
        onBackdropPress={() => setSelectedMealModal(null)}
        swipeDirection="down"
        onSwipeComplete={() => setSelectedMealModal(null)}
      >
        <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
          {/* Trial User Banner */}
          {(['trial3day', 'trial7day'].includes(userPlan || '') || isTrialActive) && (
            <View style={styles.trialBanner}>
              <Text style={styles.trialBannerText}><Ionicons name="time-outline" size={12} color="#04825F" /> Trial User: Meals ordered will be delivered on the next business day</Text>
            </View>
          )}

          <View style={styles.modalHeaderRow}>
            <MealImage imageUrl={selectedMealModal?.image} mealName={selectedMealModal?.name || ''} size={100} style={{ marginBottom: 16 }} />
            <TouchableOpacity onPress={() => setSelectedMealModal(null)} style={styles.modalClose}>
              <Ionicons name="close" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>
          
          <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>{selectedMealModal?.name}</Text>
          
          <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]}>Complete Macro Profile</Text>
          <View style={styles.macroTable}>
            <View style={styles.macroCol}>
              <Text style={styles.macroValue}>{selectedMealModal?.calories}</Text>
              <Text style={styles.macroLabel}>Calories</Text>
            </View>
            <View style={styles.macroCol}>
              <Text style={styles.macroValue}>{selectedMealModal?.protein}g</Text>
              <Text style={styles.macroLabel}>Protein</Text>
            </View>
            <View style={styles.macroCol}>
              <Text style={styles.macroValue}>{selectedMealModal?.carbs}g</Text>
              <Text style={styles.macroLabel}>Carbs</Text>
            </View>
            <View style={styles.macroCol}>
              <Text style={styles.macroValue}>{selectedMealModal?.fat}g</Text>
              <Text style={styles.macroLabel}>Fat</Text>
            </View>
          </View>

          <View style={styles.microTable}>
            <View style={styles.microRow}>
              <Text style={[styles.microLabel, { color: colors.textSecondary }]}>Fibre</Text>
              <Text style={[styles.microValue, { color: colors.textPrimary }]}>{selectedMealModal?.fibre}g</Text>
            </View>
            <View style={styles.microRow}>
              <Text style={[styles.microLabel, { color: colors.textSecondary }]}>Vitamins</Text>
              <Text style={[styles.microValue, { color: colors.textPrimary }]}>{selectedMealModal?.vitamins || 'Various'}</Text>
            </View>
          </View>

          {!canOrderMeals ? (
            <TouchableOpacity 
              style={styles.modalLockedBtnWrapper}
              onPress={() => { triggerHaptic(); setSelectedMealModal(null); navigation.navigate('PlanSelection'); }}
              activeOpacity={0.8}
            >
              <LinearGradient colors={['#1E1445', '#14102B']} style={styles.modalLockedBtn}>
                <Ionicons name="lock-closed" size={18} color="#FF6010" style={{marginRight: 8}} />
                <Text style={styles.modalLockedBtnText}>Subscribe to start ordering meals</Text>
              </LinearGradient>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity 
              style={styles.modalOrderBtnWrapper}
              onPress={() => handleOrder(selectedMealModal)}
              activeOpacity={0.8}
            >
              <LinearGradient 
                colors={selectedMealModal?.category === 'Cheat' ? ['#FF6010', '#FF7A30'] : ['#035646', '#04825F']} 
                style={styles.modalOrderBtn}
              >
                <Text style={styles.modalOrderBtnText}>Order This Meal • ₹{selectedMealModal?.price}</Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>
      </Modal>

      {/* MEAL PICKER MODAL */}
      <Modal 
        isVisible={isMealPickerVisible} 
        style={styles.bottomModal}
        onBackdropPress={() => setIsMealPickerVisible(false)}
        swipeDirection="down"
        onSwipeComplete={() => setIsMealPickerVisible(false)}
      >
        <View style={[styles.modalContent, { backgroundColor: colors.surface, flex: 0.8 }]}>
          <View style={styles.modalHeaderRow}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary, marginBottom: 0 }]}>Pick a {pickingCategory}</Text>
            <TouchableOpacity onPress={() => setIsMealPickerVisible(false)} style={styles.modalClose}>
              <Ionicons name="close" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} style={{marginTop: 16}}>
            {meals.filter(m => m.category === pickingCategory).map(m => (
               <TouchableOpacity key={m.id} style={styles.pickerMealRow} onPress={() => handlePickMeal(m)}>
                  <Text style={{fontSize: 24, marginRight: 12}}>{m.emoji}</Text>
                  <View style={{flex: 1}}>
                    <Text style={{fontFamily: 'Metropolis', fontSize: 15, fontWeight: 'bold', color: '#FFF'}}>{m.name}</Text>
                    <Text style={{fontFamily: 'Metropolis', fontSize: 12, color: '#B0A8C8'}}>{m.calories} cal • {m.protein}g P</Text>
                  </View>
                  <Text style={{color: '#FF7A30', fontWeight: 'bold', fontFamily: 'Metropolis'}}>₹{m.price}</Text>
               </TouchableOpacity>
            ))}
            {meals.filter(m => m.category === pickingCategory).length === 0 && (
              <Text style={{color: '#B0A8C8', fontFamily: 'Metropolis', textAlign: 'center', marginTop: 40}}>No meals available for {pickingCategory}</Text>
            )}
          </ScrollView>
        </View>
      </Modal>
      
      <CheatMealOrderModal 
        isVisible={cheatOrderModalVisible}
        onClose={() => setCheatOrderModalVisible(false)}
        meal={orderingCheatMeal}
        onConfirm={handleCheatOrderConfirm}
      />

    </View>
  </SafeAreaView>
</SplashLoader>
    );
}

function TrialMealSection({ title, icon, color, meals, colors, renderCard, expandedByDefault = true }: any) {
  const [expanded, setExpanded] = useState(expandedByDefault);
  if (meals.length === 0) return null;

  return (
    <View style={{ marginBottom: SPACING.lg }}>
      <TouchableOpacity
        onPress={() => setExpanded(e => !e)}
        activeOpacity={0.7}
        style={{
          flexDirection: 'row', alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: SPACING.md, marginBottom: SPACING.sm,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.sm }}>
          <View style={{
            width: rs(32), height: rs(32), borderRadius: rs(10),
            backgroundColor: `${color}20`,
            alignItems: 'center', justifyContent: 'center',
          }}>
            <MaterialIcons name={icon} size={ICON.sm} color={color} />
          </View>
          <Text style={{ fontFamily: 'PlayfairDisplay', fontSize: FONT.xl, color: colors.textPrimary }}>
            {title}
          </Text>
          <View style={{
            backgroundColor: colors.surfaceHigh, borderRadius: RADIUS.full,
            paddingHorizontal: SPACING.sm, paddingVertical: rs(2),
          }}>
            <Text style={{ fontFamily: 'Metropolis-SemiBold', fontSize: FONT.xs, color: colors.textMuted }}>
              {meals.length}
            </Text>
          </View>
        </View>
        <MaterialIcons
          name={expanded ? 'keyboard-arrow-up' : 'keyboard-arrow-down'}
          size={ICON.md} color={colors.textMuted}
        />
      </TouchableOpacity>

      {expanded && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: SPACING.md, gap: SPACING.sm }}
        >
          {meals.map((meal: any, i: number) => renderCard(meal, i))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  screenHeader: { paddingHorizontal: 20, paddingTop: 56, paddingBottom: 16 },
  screenTitle: { fontFamily: 'PlayfairDisplay', fontSize: 24, fontWeight: 'bold' },
  searchContainer: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, borderRadius: 16, paddingHorizontal: 16, height: 50, marginBottom: 20, borderWidth: 1, borderColor: '#2D1F5A' },
  searchIcon: { marginRight: 10 },
  searchInput: { flex: 1, fontFamily: 'Metropolis', fontSize: 15 },
  
  // Trial Banner
  topTrialBanner: { marginHorizontal: 20, marginBottom: 16, borderRadius: 20, paddingVertical: 10, paddingHorizontal: 16, alignItems: 'center', shadowColor: '#FF7A30', shadowOpacity: 0.4, shadowRadius: 8, elevation: 5 },
  topTrialBannerText: { color: '#FFF', fontFamily: 'Metropolis', fontSize: 12, fontWeight: 'bold', textAlign: 'center', lineHeight: 18 },

  // Toggle switch
  viewToggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#14102B',
    borderRadius: 20,
    padding: 4,
    marginHorizontal: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#2D1F5A',
  },
  viewToggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 16,
    alignItems: 'center',
  },
  viewToggleBtnActive: {
    backgroundColor: '#04825F',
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
  calendarContainer: { height: rs(90), marginBottom: 16 },
  dayCard: { width: rs(56), height: rs(80), borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginHorizontal: 6, borderWidth: 1 },
  dayCardToday: { backgroundColor: '#035646', borderColor: '#04825F' },
  dayCardSel: { borderWidth: 2, borderColor: '#04825F' },
  dayLetter: { fontFamily: 'Metropolis', fontSize: 12, marginBottom: 4 },
  dayNumber: { fontFamily: 'Metropolis', fontSize: 18, fontWeight: 'bold' },
  todayLabel: { color: '#FFF', fontSize: 10, fontFamily: 'Metropolis', marginTop: 2, fontWeight: '600' },
  logDot: { width: 6, height: 6, borderRadius: 3, position: 'absolute', bottom: 6 },
  
  tabsContainer: { borderBottomWidth: 1, marginBottom: 20 },
  tabBtn: { paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabText: { fontFamily: 'Metropolis', fontSize: 15 },
  
  scrollContent: { paddingHorizontal: 0, paddingBottom: 100 },
  
  mealCard: { borderRadius: 16, padding: 16, marginBottom: 20, borderWidth: 1, marginHorizontal: 16 },
  cheatGlow: { shadowOpacity: 0.3, shadowRadius: 15, elevation: 6 },
  mealCardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  categoryBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  categoryBadgeText: { color: '#FFF', fontFamily: 'Metropolis', fontSize: 11, fontWeight: 'bold' },
  dietitianRibbon: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1 },
  dietitianRibbonText: { color: '#FFF', fontFamily: 'Metropolis', fontSize: 11, fontWeight: 'bold' },
  
  mealCardBody: { flexDirection: 'row', marginBottom: 16 },
  mealEmoji: { fontSize: 48, marginRight: 16 },
  mealInfo: { flex: 1, justifyContent: 'center' },
  mealName: { fontFamily: 'PlayfairDisplay', fontSize: 18, fontWeight: 'bold', marginBottom: 8 },
  pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  macroPill: { fontFamily: 'Metropolis', fontSize: 11, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, overflow: 'hidden' },
  
  mealCardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, paddingTop: 16 },
  priceText: { fontFamily: 'Metropolis', fontSize: 20, fontWeight: 'bold' },
  orderBtnWrapper: { height: 40, width: 100, borderRadius: 10, overflow: 'hidden' },
  cheatOrderBtnWrapper: { height: 40, width: 100, borderRadius: 10, overflow: 'hidden', shadowOpacity: 0.5, shadowRadius: 5, elevation: 4 },
  orderBtn: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  orderBtnText: { color: '#FFF', fontFamily: 'Metropolis', fontSize: 14, fontWeight: 'bold' },
  
  emptyState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
  emptyEmoji: { fontSize: 48, marginBottom: 16 },
  emptyTitle: { fontFamily: 'PlayfairDisplay', fontSize: 22, fontWeight: 'bold', marginBottom: 8 },
  emptySub: { fontFamily: 'Metropolis', fontSize: 15 },
  
  cheatSection: { marginTop: 20, borderTopWidth: 1, paddingTop: 30 },
  cheatHeaderBg: { padding: 16, borderRadius: 16, marginBottom: 20, marginHorizontal: 16 },
  cheatSectionTitle: { color: '#FFF', fontFamily: 'PlayfairDisplay', fontSize: 20, fontWeight: 'bold' },
  cheatSectionSub: { color: '#FFF', fontFamily: 'Metropolis', fontSize: 13, marginTop: 4, opacity: 0.9 },
  
  cheatGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingHorizontal: 16 },
  cheatGridItem: { width: '48%', marginBottom: 16 },
  
  cheatCard: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  cheatImage: { width: '100%', height: 100, resizeMode: 'cover' },
  cheatCardBody: { padding: 12 },
  cheatMealName: { fontFamily: 'Metropolis', fontSize: 14, fontWeight: '600', marginBottom: 8 },
  cheatCaloriePill: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, marginBottom: 12 },
  cheatCalorieText: { fontFamily: 'Metropolis', fontSize: 11, fontWeight: 'bold' },
  cheatFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cheatPrice: { fontFamily: 'Metropolis', fontSize: 14, fontWeight: 'bold' },

  cheatCtaCard: { borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', padding: 20, marginTop: 20 },
  cheatCtaTitle: { fontFamily: 'PlayfairDisplay', fontSize: 16, fontWeight: 'bold', marginBottom: 8 },
  cheatCtaSub: { fontFamily: 'Metropolis', fontSize: 13, marginBottom: 16 },
  cheatCtaLink: { fontFamily: 'Metropolis', fontSize: 14, fontWeight: 'bold' },
  
  bottomModal: { justifyContent: 'flex-end', margin: 0 },
  modalContent: { borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 24, paddingBottom: 40 },
  trialBanner: { padding: 12, borderRadius: 12, marginBottom: 20, borderWidth: 1 },
  trialBannerText: { fontFamily: 'Metropolis', fontSize: 13, textAlign: 'center', fontWeight: '600' },
  modalHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  modalEmoji: { fontSize: 60 },
  modalClose: { padding: 8, borderRadius: 20 },
  modalTitle: { fontFamily: 'PlayfairDisplay', fontSize: 26, fontWeight: 'bold', marginBottom: 24 },
  modalSubtitle: { fontFamily: 'Metropolis', fontSize: 14, marginBottom: 16, fontWeight: '600' },
  
  macroTable: { flexDirection: 'row', justifyContent: 'space-between', padding: 16, borderRadius: 16, marginBottom: 16 },
  macroCol: { alignItems: 'center' },
  macroValue: { color: '#FFF', fontFamily: 'Metropolis', fontSize: 18, fontWeight: 'bold', marginBottom: 4 },
  macroLabel: { color: '#FFF', opacity: 0.6, fontFamily: 'Metropolis', fontSize: 12 },
  
  microTable: { padding: 16, borderRadius: 16, marginBottom: 30 },
  microRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1 },
  microLabel: { fontFamily: 'Metropolis', fontSize: 14 },
  microValue: { fontFamily: 'Metropolis', fontSize: 14, fontWeight: 'bold' },
  
  modalOrderBtnWrapper: { height: 56, borderRadius: 28, overflow: 'hidden' },
  modalOrderBtn: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  modalOrderBtnText: { color: '#FFF', fontFamily: 'PlayfairDisplay', fontSize: 18, fontWeight: 'bold' },
  
  snackbar: { position: 'absolute', alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 20, elevation: 10, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 5 },
  snackbarText: { color: '#FFF', fontFamily: 'Metropolis', fontSize: 14, fontWeight: 'bold' },

  // Daily Menu Slots
  mealSlotCard: { borderRadius: 16, borderWidth: 1, marginBottom: 16, overflow: 'hidden', flexDirection: 'row' },
  mealSlotCardEmpty: { borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', marginBottom: 16, overflow: 'hidden', flexDirection: 'row' },
  slotColorBar: { width: 8 },
  slotContent: { flex: 1, padding: 16 },
  slotHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  slotUpcomingText: { fontFamily: 'Metropolis', fontSize: 12, fontWeight: '600' },
  slotBody: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  slotMealName: { fontFamily: 'PlayfairDisplay', fontSize: 16, fontWeight: 'bold', flex: 1 },
  slotEmptyBody: { paddingVertical: 20, alignItems: 'center' },
  slotEmptyBtn: { borderWidth: 1, paddingVertical: 10, paddingHorizontal: 24, borderRadius: 20 },
  slotEmptyBtnText: { fontFamily: 'Metropolis', fontSize: 14, fontWeight: '600' },
  slotFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, borderTopWidth: 1, paddingTop: 12 },
  slotChangeText: { fontFamily: 'Metropolis', fontSize: 13, fontWeight: 'bold' },
  slotStatusRow: { flexDirection: 'row', alignItems: 'center' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1 },
  statusBadgeText: { fontFamily: 'Metropolis', fontSize: 10, fontWeight: 'bold' },
  mealImagePlaceholder: { backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12 },
  
  // Picker Bottom Sheet
  pickerMealRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1 },

  // "Already ordered today" states
  mealCardOrdered: { opacity: 0.6, borderStyle: 'dashed' },
  orderedBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1 },
  orderedBadgeText: { color: '#FFF', fontFamily: 'Metropolis', fontSize: 11, fontWeight: 'bold' },

  // Daily meal limit counter
  dailyLimitRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 8 },
  dailyLimitText: { fontFamily: 'Metropolis', fontSize: 13, fontWeight: '600' },
  upgradePill: { backgroundColor: '#04825F', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  upgradePillText: { color: '#FFF', fontFamily: 'Metropolis', fontSize: 12, fontWeight: 'bold' },

  // Browse Mode Styles
  browseBannerContainer: {
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 16,
    backgroundColor: 'rgba(255, 96, 16, 0.1)',
    borderWidth: 1,
    borderColor: '#FF6010',
    borderRadius: 16,
  },
  browseBannerTitle: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: 14,
    color: '#FF6010',
    marginBottom: 12,
  },
  browseBannerBtnWrap: {
    shadowColor: '#FF6010',
    shadowRadius: 8,
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  browseBannerGradient: {
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  browseBannerBtnText: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: 13,
    color: '#FFF',
  },
  lockedOrderCardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1445',
    borderWidth: 1,
    borderColor: '#FF6010',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  lockedOrderCardBtnText: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: 12,
    color: '#FF6010',
  },
  modalLockedBtnWrapper: {
    marginTop: 24,
    shadowColor: '#FF6010',
    shadowRadius: 8,
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  modalLockedBtn: {
    flexDirection: 'row',
    height: 54,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FF6010',
  },
  modalLockedBtnText: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: 15,
    color: '#FFF',
  },
  addExtraBtnSmall: {
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    borderColor: 'rgba(99, 102, 241, 0.4)',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingVertical: rs(8),
    marginHorizontal: SPACING.md,
    marginTop: rs(8),
    alignItems: 'center',
  },
  addExtraBtnSmallText: {
    color: '#6366F1',
    fontFamily: 'Metropolis-SemiBold',
    fontSize: rf(12),
  },
  addExtraBtnCard: {
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
    borderRadius: RADIUS.md,
    paddingVertical: rs(8),
    marginTop: SPACING.sm,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.2)',
  },
  addExtraBtnCardText: {
    color: '#6366F1',
    fontFamily: 'Metropolis-SemiBold',
    fontSize: rf(11),
  },
});
