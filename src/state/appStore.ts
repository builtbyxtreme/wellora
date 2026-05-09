import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { addDays, isAfter, parseISO, format, startOfMonth, endOfMonth } from 'date-fns';
import { supabase } from '../lib/supabase';
import { awardPoints } from '../utils/pointsEngine';
import { SubscriptionPlan } from '../types/points';

// ─── Trial Helpers ──────────────────────────────────────────────────────────

export function isTrialValid(trialEndDate: string): boolean {
  return new Date(trialEndDate) > new Date();
}

export function getTrialDaysLeft(trialEndDate: string): number {
  const diff = new Date(trialEndDate).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

// ─── Types ──────────────────────────────────────────────────────────────────

export type UserPlan = 'trial3day' | 'trial7day' | 'basic' | 'premium' | 'premiumPlus' | null;
export type SubscriptionCycle = 'weekly' | 'monthly';

/** Tracks which meal categories have been ordered on a given date.
 *  e.g. { '2026-04-24': ['Breakfast', 'Lunch'] } */
export type DailyMealLog = Record<string, string[]>;

export type RecommendedMeal = {
  id: string;
  name: string;
  tags: string[];
  calories: number;
  protein: number;
  rating: number;
  nutritionistCount: number;
  price: number;
  image?: string | null;
};

export interface DietPlan {
  goalType: 'lose' | 'gain' | 'bulk' | 'maintain';
  targetCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  targetWeightKg: number;
  weeklyRateKg: number;
  weeksToGoal: number;
  estimatedGoalDate: string;
  stepGoal: number;
  waterGlasses: number;
  tdee: number;
}

export interface AuraState {
  scoreToday: number;           // 0–100
  weeklyAvg: number;
  monthlyAvg: number;
  streakDays: number;
  longestStreak: number;
  levelName: string;            // Seedling / Growing / Energized / Thriving / Radiant
  lastCalculated: string;       // ISO date
  noteToday: string;            // Shown when gate blocks calculation
}

export function getAuraLevel(score: number): { name: string; color: string; emoji: string } {
  if (score >= 86) return { name: 'Radiant',   color: '#A78BFA', emoji: '✨' };
  if (score >= 71) return { name: 'Thriving',  color: '#FF6010', emoji: '🔥' };
  if (score >= 51) return { name: 'Energized', color: '#22D3EE', emoji: '⚡' };
  if (score >= 31) return { name: 'Growing',   color: '#04825F', emoji: '🌿' };
  return { name: 'Seedling', color: '#7B6FA8', emoji: '🌱' };
}

// ─── Aura Score Calculation (Final Spec) ──────────────────────────────────────────
//
// Component         Weight   Max
// Diet Adherence     40%      40 pts  — calorie 50%, protein 30%, carbs 20%
// Step Goal          20%      20 pts  — proportional to step target
// Meal Logging       20%      20 pts  — meals logged / meals required
// Hydration          10%      10 pts  — glasses logged / 8 target
// Consistency Streak 10%      10 pts  — stepped: 1d=2, 3d=5, 7d=8, 14d+=10

interface DailyAuraInput {
  // Diet Adherence (40 pts)
  targetCalories: number;
  actualCalories: number;
  targetProtein: number;
  actualProtein: number;
  targetCarbs: number;
  actualCarbs: number;
  targetFat: number;
  actualFat: number;

  // Steps (removed temporarily)

  // Meal Logging (20 pts)
  mealsRequired: number;   // 3 for most plans, 4 for Premium Plus
  mealsLogged: number;

  // Hydration (10 pts)
  hydrationGoalGlasses: number;  // default 8
  hydrationLogged: number;

  // Streak (10 pts)
  currentStreakDays: number;
}

function calculateDailyAuraScore(input: DailyAuraInput): number {
  // 1. DIET ADHERENCE (40 pts)
  // Within ±10% of target = full points, scales down beyond that
  const calorieRatio = input.actualCalories / Math.max(input.targetCalories, 1);
  const calorieScore = calorieRatio >= 0.9 && calorieRatio <= 1.1 ? 1 :
    calorieRatio >= 0.8 && calorieRatio <= 1.2 ? 0.7 :
    calorieRatio >= 0.7 && calorieRatio <= 1.3 ? 0.4 : 0.1;

  const proteinRatio = Math.min(input.actualProtein / Math.max(input.targetProtein, 1), 1);
  const carbRatio = input.actualCarbs / Math.max(input.targetCarbs, 1);
  const carbScore = carbRatio >= 0.85 && carbRatio <= 1.15 ? 1 :
    carbRatio >= 0.7 && carbRatio <= 1.3 ? 0.6 : 0.2;

  const dietScore = ((calorieScore * 0.5) + (proteinRatio * 0.3) + (carbScore * 0.2)) * 40;

  // 2. STEPS (removed temporarily, set to 0)
  const stepScore = 0;

  // 3. MEAL LOGGING (20 pts)
  const mealScore = Math.min(input.mealsLogged / Math.max(input.mealsRequired, 1), 1) * 20;

  // 4. HYDRATION (10 pts)
  const hydrationScore = Math.min(input.hydrationLogged / Math.max(input.hydrationGoalGlasses, 1), 1) * 10;

  // 5. STREAK BONUS (10 pts)
  // 1 day = 2pts, 3 days = 5pts, 7 days = 8pts, 14+ days = 10pts
  const streakScore =
    input.currentStreakDays >= 14 ? 10 :
    input.currentStreakDays >= 7  ? 8  :
    input.currentStreakDays >= 3  ? 5  :
    input.currentStreakDays >= 1  ? 2  : 0;

  const total = dietScore + stepScore + mealScore + hydrationScore + streakScore;
  return Math.min(Math.round(total), 100);
}

// Weekly Aura Score  = average of last 7  daily scores (computed server-side or in AuraScoreHistoryScreen)
// Monthly Aura Score = average of last 30 daily scores

// ─── Helpers ─────────────────────────────────────────────────────────────────

const getPlanChatTokenLimit = (plan: UserPlan): number => {
  switch (plan) {
    case 'trial3day':  return 20;
    case 'trial7day':  return 20;
    case 'basic':      return 50;
    case 'premium':    return 150;
    case 'premiumPlus': return 999999;
    default:           return 0;
  }
};

const getPlanReelLimit = (plan: UserPlan): number => {
  switch (plan) {
    case 'trial3day':  return 1;
    case 'trial7day':  return 1;
    case 'basic':      return 1;
    case 'premium':    return 3;
    case 'premiumPlus': return 999;
    default:           return 0;
  }
};

// ─── State Interface ──────────────────────────────────────────────────────────

export interface AppState {
  // ── Core ──────────────────────────────────────────────────────────────────
  isDarkMode: boolean;
  isLoggedIn: boolean;
  userId: string;
  userName: string;
  userEmail: string;
  userAvatar: string | null;

  // ── Subscription ──────────────────────────────────────────────────────────
  userPlan: UserPlan;
  subscriptionCycle: SubscriptionCycle;
  trialStartDate: string | null;
  trialEndDate: string | null;
  planStartDate: string | null;
  isTrialActive: boolean;
  trialDaysRemaining: number;
  trialExpiresAt: string;
  planExpiresAt: string | null;

  // ── Wellness ──────────────────────────────────────────────────────────────
  goalType: string;
  stepGoal: number;

  weightChangePerWeek: number;
  auraScore: number;
  auraState: AuraState;
  dietPlan: DietPlan | null;
  streakDays: number;
  rewardPoints: number;

  // ── Meals ─────────────────────────────────────────────────────────────────
  mealsLoggedToday: number;
  mealOrderCounts: Record<string, number>;
  suggestedMeals: RecommendedMeal[];
  dailyMealLog: DailyMealLog;

  // ── Cheat Meals ───────────────────────────────────────────────────────────
  cheatMealsOrderedToday: number;
  lastCheatMealDate: string;

  // ── Today's Macro Totals (reset daily) ────────────────────────────────────
  todayCalories: number;
  todayProtein: number;
  todayCarbs: number;
  todayFat: number;
  todayFibre: number;
  todayMacroDate: string; // 'yyyy-MM-dd' — used to detect & reset on new day

  // ── Nutrition Goals (from user profile / onboarding) ─────────────────────
  calorieGoal: number;   // daily calorie target
  proteinGoal: number;   // daily protein target (g)
  carbsGoal:   number;   // daily carbs target (g)
  fatGoal:     number;   // daily fat target (g)

  // ── Hydration ─────────────────────────────────────────────────────────────
  hydrationGlasses: number;   // glasses logged today (target: 8)
  hydrationDate: string;      // 'yyyy-MM-dd' to reset daily

  // ── Chat ──────────────────────────────────────────────────────────────────
  chatTokensUsed: number;
  chatTokensResetDate: string;

  // ── Community ─────────────────────────────────────────────────────────────
  reelsPostedToday: number;
  lastReelDate: string;
  mockEvents: Array<{ id: string; title: string; description: string; date: string; location: string }>;
  mockAnnouncements: Array<{ id: string; title: string; body: string; isUrgent: boolean }>;

  // ── Nutrition Cache ───────────────────────────────────────────────────────
  nutritionLogs: any[];
  nutritionLogsDate: string; // 'yyyy-MM-dd'
  nutritionLastFetch: number; // timestamp

  // ── Derived ───────────────────────────────────────────────────────────────
  chatTokenLimit: number;

  // ── Actions ───────────────────────────────────────────────────────────────
  toggleTheme: () => void;
  setNutritionLogs: (logs: any[], date: string) => void;
  clearNutritionCache: () => void;
  setUser: (id: string, name: string, email: string, avatar?: string | null) => void;
  updateUserAvatar: (avatarUrl: string | null) => void;
  updateUserName: (name: string) => void;
  setUserPlan: (plan: UserPlan, cycle: SubscriptionCycle) => void;
  setSubscription: (data: { plan: UserPlan; cycle: SubscriptionCycle; expiresAt: string }) => void;
  activateTrial3Day: () => void;
  activateTrial7Day: () => void;
  checkTrialExpiry: () => void;
  calculateStreak: () => Promise<void>;
  calculateAndSaveAuraScore: () => Promise<void>;

  recordMealOrder: (mealName: string, category?: string) => void;
  canOrderMealCategory: (category: string) => boolean;
  getDailyMealLimit: () => number;
  recordCheatMealOrder: () => void;
  getCheatMealsOrderedToday: () => number;
  logCheatMealForSelf: (meal: { id?: string; name: string; calories: number; protein: number; carbs: number; fat: number; fibre?: number }) => Promise<void>;
  orderCheatMealForOther: () => void;
  canSendMessage: () => boolean;
  consumeToken: () => void;
  checkAndResetTokens: () => void;
  checkReelLimit: () => boolean;
  recordReelPost: () => void;
  hasFeatureAccess: (feature: string) => boolean;
  logout: () => void;
  addNutritionFromDeliveredMeal: (meal: any) => void;
  syncDeliveredMealsToNutrition: () => Promise<void>;
  addNutritionManually: (entry: { calories: number; protein: number; carbs: number; fat: number; fibre?: number }) => void;
  logHydration: (glasses: number) => void;
  addRewardPoints: (pts: number) => void;
  deductPoints: (pts: number) => void;
  setNutritionGoals: (goals: { calorieGoal: number; proteinGoal: number; carbsGoal: number; fatGoal: number; stepGoal?: number; hydrationGoalGlasses?: number }) => void;
  setDietPlan: (plan: DietPlan) => void;
  setGoalType: (goal: string) => void;
}

// ─── Initial Reset-able User State ────────────────────────────────────────────

const initialUserState = {
  isLoggedIn:          false,
  userId:              '',
  userName:            '',
  userEmail:           '',
  userAvatar:          null as string | null,
  userPlan:            null as UserPlan,
  subscriptionCycle:   'monthly' as SubscriptionCycle,
  trialStartDate:      null as string | null,
  trialEndDate:        null as string | null,
  planStartDate:       null as string | null,
  planExpiresAt:       null as string | null,
  isTrialActive:       false,
  trialDaysRemaining:  0,
  trialExpiresAt:      '',
  goalType:            '',
  stepGoal:            8000,

  mealsLoggedToday:    0,
  weightChangePerWeek: -0.5,
  auraScore:           0,
  auraState: {
    scoreToday: 0,
    weeklyAvg: 0,
    monthlyAvg: 0,
    streakDays: 0,
    longestStreak: 0,
    levelName: 'Seedling',
    lastCalculated: '',
    noteToday: '',
  } as AuraState,
  dietPlan:            null as DietPlan | null,
  streakDays:          0,
  rewardPoints:        0,
  mealOrderCounts:     {} as Record<string, number>,
  suggestedMeals:      [] as RecommendedMeal[],
  dailyMealLog:        {} as DailyMealLog,
  chatTokensUsed:         0,
  chatTokensResetDate:    '',
  reelsPostedToday:       0,
  lastReelDate:           '',
  cheatMealsOrderedToday: 0,
  lastCheatMealDate:      '',
  todayCalories:          0,
  todayProtein:           0,
  todayCarbs:             0,
  todayFat:               0,
  todayFibre:             0,
  todayMacroDate:         '',
  calorieGoal:            2000,
  proteinGoal:            50,
  carbsGoal:              250,
  fatGoal:                70,
  hydrationGlasses:       0,
  hydrationDate:          '',
  chatTokenLimit:         0,
  nutritionLogs:          [],
  nutritionLogsDate:      '',
  nutritionLastFetch:     0,
};

// ─── Store ────────────────────────────────────────────────────────────────────

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      isDarkMode:        true,
      mockEvents:        [],
      mockAnnouncements: [],
      ...initialUserState,

      // ── Theme ───────────────────────────────────────────────────────────
      toggleTheme: () => set((state) => ({ isDarkMode: !state.isDarkMode })),

      // ── Nutrition Cache ─────────────────────────────────────────────────
      setNutritionLogs: (logs, date) => set({ 
        nutritionLogs: logs, 
        nutritionLogsDate: date,
        nutritionLastFetch: Date.now()
      }),
      clearNutritionCache: () => set({ 
        nutritionLogs: [], 
        nutritionLogsDate: '',
        nutritionLastFetch: 0 
      }),

      // ── User ────────────────────────────────────────────────────────────
      setUser: (id, name, email, avatar = null) => set({
        userId:    id,
        userName:  name,
        userEmail: email,
        userAvatar: avatar,
        isLoggedIn: true,
      }),
      updateUserAvatar: (avatarUrl) => set({ userAvatar: avatarUrl }),
      updateUserName: (name) => set({ userName: name }),

      // ── Plan ────────────────────────────────────────────────────────────
      setUserPlan: (plan, cycle) => set({
        userPlan:         plan,
        subscriptionCycle: cycle,
        chatTokenLimit:   getPlanChatTokenLimit(plan),
        planStartDate:    new Date().toISOString(),
      }),

      setSubscription: (data) => {
        set(state => ({
          userPlan: data.plan,
          subscriptionCycle: data.cycle,
          planExpiresAt: data.expiresAt,
          // Reset token count for new plan locally
          chatTokensUsed: 0,
          chatTokensResetDate: new Date().toISOString(),
        }));
      },

      // ── Trial ────────────────────────────────────────────────────────────
      activateTrial3Day: () => {
        const today   = new Date();
        const endDate = addDays(today, 3);
        set({
          userPlan:       'trial3day',
          trialStartDate: today.toISOString(),
          trialEndDate:   endDate.toISOString(),
          trialExpiresAt: endDate.toISOString(),
          isTrialActive:  true,
          trialDaysRemaining: 3,
          chatTokenLimit: getPlanChatTokenLimit('trial3day'),
        });
      },

      activateTrial7Day: () => {
        const today   = new Date();
        const endDate = addDays(today, 7);
        set({
          userPlan:       'trial7day',
          trialStartDate: today.toISOString(),
          trialEndDate:   endDate.toISOString(),
          trialExpiresAt: endDate.toISOString(),
          isTrialActive:  true,
          trialDaysRemaining: 7,
          chatTokenLimit: getPlanChatTokenLimit('trial7day'),
        });
      },

      checkTrialExpiry: () => {
        const { trialEndDate, isTrialActive } = get();
        if (!isTrialActive || !trialEndDate) return;
        const valid = isTrialValid(trialEndDate);
        if (!valid) {
          set({ isTrialActive: false, trialDaysRemaining: 0 });
        } else {
          set({ trialDaysRemaining: getTrialDaysLeft(trialEndDate) });
        }
      },

      // ── Streak ───────────────────────────────────────────────────────────
      calculateStreak: async () => {
        const { userId, subscriptionCycle, planStartDate } = get();
        if (!userId) return;
        try {
          // Determine billing window
          const now = new Date();
          let windowStart: Date;
          if (subscriptionCycle === 'weekly') {
            windowStart = addDays(now, -7);
          } else {
            windowStart = startOfMonth(now);
          }

          const { data: logs } = await supabase
            .from('meal_logs')
            .select('created_at')
            .eq('user_id', userId)
            .gte('created_at', windowStart.toISOString())
            .lte('created_at', endOfMonth(now).toISOString());

          if (!logs) return;

          const activeDates = new Set(
            logs.map(log => format(new Date(log.created_at), 'yyyy-MM-dd'))
          );

          // Consecutive streak walking backwards from today
          let currentStreak = 0;
          let checkDate = new Date();

          if (!activeDates.has(format(checkDate, 'yyyy-MM-dd'))) {
            checkDate = addDays(checkDate, -1);
          }
          while (activeDates.has(format(checkDate, 'yyyy-MM-dd'))) {
            currentStreak++;
            checkDate = addDays(checkDate, -1);
          }

          const prevStreak = get().streakDays;
          const totalDaysLogged = activeDates.size;
          set({ streakDays: totalDaysLogged });

          await supabase
            .from('users_profile')
            .update({ streak_days: totalDaysLogged })
            .eq('id', userId);

          if (totalDaysLogged === 3 && prevStreak < 3) awardPoints(userId, 'streak_3day', get().userPlan as SubscriptionPlan || 'none', supabase).then(p => p > 0 && get().addRewardPoints(p));
          if (totalDaysLogged === 7 && prevStreak < 7) awardPoints(userId, 'streak_7day', get().userPlan as SubscriptionPlan || 'none', supabase).then(p => p > 0 && get().addRewardPoints(p));
          if (totalDaysLogged === 14 && prevStreak < 14) awardPoints(userId, 'streak_14day', get().userPlan as SubscriptionPlan || 'none', supabase).then(p => p > 0 && get().addRewardPoints(p));

          // Recalculate Aura Score after streak update
          get().calculateAndSaveAuraScore();
        } catch (error) {
          console.error('Failed to calculate streak', error);
        }
      },

      // ── Aura Score ───────────────────────────────────────────────────────
      calculateAndSaveAuraScore: async () => {
        const state = get();
        const { userId, dietPlan, todayMacroDate, todayCalories, todayProtein, todayCarbs, todayFat, stepGoal, userPlan, mealsLoggedToday, hydrationDate, hydrationGlasses, streakDays } = state;
        
        const todayStr = format(new Date(), 'yyyy-MM-dd');
        const glasses = hydrationDate === todayStr ? hydrationGlasses : 0;
        const actualCalories = todayMacroDate === todayStr ? todayCalories : 0;

        // ── GATE: only score when the user has meaningfully followed their plan ──
        // Requires ≥60% of target calories logged AND at least 1 meal recorded.
        const targetCalories = dietPlan?.targetCalories || state.calorieGoal || 2000;
        const calorieRatio = actualCalories / targetCalories;
        const meetsMinimum = calorieRatio >= 0.6 && mealsLoggedToday >= 1;

        if (!meetsMinimum) {
          set((s) => ({
            auraScore: 0,
            auraState: {
              ...s.auraState,
              scoreToday: 0,
              noteToday: 'Log your meals to earn your Aura Score today',
            },
          }));
          return;
        }

        const score = calculateDailyAuraScore({
          targetCalories,
          actualCalories,
          targetProtein:        dietPlan?.proteinG || state.proteinGoal || 50,
          actualProtein:        todayMacroDate === todayStr ? todayProtein : 0,
          targetCarbs:          dietPlan?.carbsG || state.carbsGoal || 250,
          actualCarbs:          todayMacroDate === todayStr ? todayCarbs : 0,
          targetFat:            dietPlan?.fatG || state.fatGoal || 70,
          actualFat:            todayMacroDate === todayStr ? todayFat : 0,

          mealsRequired:        userPlan === 'premiumPlus' ? 4 : 3,
          mealsLogged:          mealsLoggedToday,
          hydrationGoalGlasses: dietPlan?.waterGlasses || 8,
          hydrationLogged:      glasses,
          currentStreakDays:    streakDays,
        });

        const oldScore = state.auraState?.scoreToday || 0;

        // Update state
        set((s) => ({
          auraScore: score,
          auraState: {
            ...s.auraState,
            scoreToday: score,
            levelName: getAuraLevel(score).name,
            lastCalculated: new Date().toISOString(),
            noteToday: '',  // clear nudge once gate passes
          }
        }));

        if (score > 80 && oldScore <= 80 && userId) awardPoints(userId, 'aura_above_80', state.userPlan as SubscriptionPlan || 'none', supabase).then(p => p > 0 && get().addRewardPoints(p));
        if (score === 100 && oldScore < 100 && userId) awardPoints(userId, 'aura_perfect_100', state.userPlan as SubscriptionPlan || 'none', supabase).then(p => p > 0 && get().addRewardPoints(p));

        // Supabase RPC
        if (!userId) return;
        try {
          await supabase.rpc('upsert_aura_score', {
            p_user_id: userId,
            p_date: todayStr,
            p_score: score,
          });
        } catch (err) {
          console.log('Failed to save aura score', err);
        }
      },



      // ── Meals ────────────────────────────────────────────────────────────
      recordMealOrder: (mealName, category) => {
        const state = get();
        const newCounts = { ...state.mealOrderCounts };
        newCounts[mealName] = (newCounts[mealName] || 0) + 1;

        // Top-5 most-ordered suggestions
        const suggestedMeals: RecommendedMeal[] = Object.entries(newCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(entry => ({
            id: entry[0],
            name: entry[0],
            image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500&q=80',
            tags: ['Favorite'],
            calories: 450,
            protein: 30,
            rating: 4.8,
            nutritionistCount: 150,
            price: 299
          }));

        // Track per-category daily log
        let newDailyMealLog   = { ...state.dailyMealLog };
        let newMealsLoggedToday = state.mealsLoggedToday;

        if (category) {
          const todayStr        = format(new Date(), 'yyyy-MM-dd');
          const todayCategories = newDailyMealLog[todayStr] || [];
          if (!todayCategories.includes(category)) {
            newDailyMealLog[todayStr] = [...todayCategories, category];
            newMealsLoggedToday = newDailyMealLog[todayStr].length;
          }
        }

        set({
          mealOrderCounts:  newCounts,
          suggestedMeals,
          dailyMealLog:     newDailyMealLog,
          mealsLoggedToday: newMealsLoggedToday,
        });

        get().calculateAndSaveAuraScore();
      },

      canOrderMealCategory: (category) => {
        const state = get();
        const limit           = state.getDailyMealLimit();
        const todayStr        = format(new Date(), 'yyyy-MM-dd');
        const todayCategories = state.dailyMealLog[todayStr] || [];

        // Cheat meals are always allowed
        if (category === 'Cheat') return true;

        // Hard cap on daily meals
        if (todayCategories.length >= limit) return false;

        // Prevent duplicate category (non-unlimited plans)
        if (limit < 999 && todayCategories.includes(category)) return false;

        return true;
      },

      getDailyMealLimit: () => {
        const { userPlan } = get();
        if (userPlan === 'premiumPlus') return 999;
        if (['premium', 'basic', 'trial3day'].includes(userPlan || '')) return 3;
        return 0;
      },

      // ── Chat ─────────────────────────────────────────────────────────────

      // Returns true if user is allowed to send a message
      canSendMessage: () => {
        const { userPlan, chatTokensUsed, chatTokenLimit } = get();
        if (userPlan === 'premiumPlus') return true;
        return chatTokensUsed < chatTokenLimit;
      },

      // Consume exactly 1 token per user message + persist to Supabase
      consumeToken: () => {
        const { userPlan, chatTokensUsed, userId } = get();
        if (userPlan === 'premiumPlus') return; // unlimited — never consume
        const newCount = chatTokensUsed + 1;
        set({ chatTokensUsed: newCount });
        // Persist to Supabase asynchronously
        if (userId) {
          supabase
            .from('users_profile')
            .update({ chat_tokens_used_today: newCount })
            .eq('user_id', userId)
            .then();
        }
      },

      // Call on every app open / foreground:
      // - trial3day → session-based (always reset on call)
      // - basic/premium → daily reset at midnight
      // - premiumPlus → no-op
      checkAndResetTokens: () => {
        const { userPlan, chatTokensResetDate, userId } = get();
        if (userPlan === 'premiumPlus') return;

        const today = new Date().toISOString().split('T')[0];

        // Session-based reset for 3-day trial (every app open)
        if (userPlan === 'trial3day') {
          set({ chatTokensUsed: 0, chatTokensResetDate: today });
          return;
        }

        // Daily midnight reset for basic / premium
        if (chatTokensResetDate !== today) {
          set({ chatTokensUsed: 0, chatTokensResetDate: today });
          if (userId) {
            supabase
              .from('users_profile')
              .update({ chat_tokens_used_today: 0, token_reset_date: today })
              .eq('user_id', userId)
              .then();
          }
        }
      },

      // ── Reels ────────────────────────────────────────────────────────────
      checkReelLimit: () => {
        const state   = get();
        const limit   = getPlanReelLimit(state.userPlan);
        const todayStr = format(new Date(), 'yyyy-MM-dd');
        const posted  = state.lastReelDate !== todayStr ? 0 : state.reelsPostedToday;
        return posted < limit;
      },

      recordReelPost: () => {
        const state    = get();
        const todayStr = format(new Date(), 'yyyy-MM-dd');
        if (state.lastReelDate !== todayStr) {
          set({ reelsPostedToday: 1, lastReelDate: todayStr });
        } else {
          set({ reelsPostedToday: state.reelsPostedToday + 1 });
        }
      },

      // ── Actions ─────────────────────────────────────────────────────────

      addNutritionFromDeliveredMeal: (meal: any) => {
        const todayStr = format(new Date(), 'yyyy-MM-dd');
        const state = get();
        const isNewDay = state.todayMacroDate !== todayStr;
        set({
          todayMacroDate: todayStr,
          todayCalories: (isNewDay ? 0 : state.todayCalories) + (meal.calories || 0),
          todayProtein:  (isNewDay ? 0 : state.todayProtein)  + (meal.protein  || 0),
          todayCarbs:    (isNewDay ? 0 : state.todayCarbs)    + (meal.carbs    || 0),
          todayFat:      (isNewDay ? 0 : state.todayFat)      + (meal.fat      || 0),
          todayFibre:    (isNewDay ? 0 : state.todayFibre)    + (meal.fibre    || 0),
        });

        const newState = get();
        if (newState.userId) awardPoints(newState.userId, 'meal_delivered', (newState.userPlan as SubscriptionPlan) || 'none', supabase).then(p => p > 0 && get().addRewardPoints(p));
      },

      // Available to ALL plans (including trial7day) — called after manual_nutrition_logs INSERT
      addNutritionManually: (entry) => {
        const todayStr = format(new Date(), 'yyyy-MM-dd');
        const state = get();
        const isNewDay = state.todayMacroDate !== todayStr;
        set({
          todayMacroDate: todayStr,
          todayCalories: (isNewDay ? 0 : state.todayCalories) + (entry.calories || 0),
          todayProtein:  (isNewDay ? 0 : state.todayProtein)  + (entry.protein  || 0),
          todayCarbs:    (isNewDay ? 0 : state.todayCarbs)    + (entry.carbs    || 0),
          todayFat:      (isNewDay ? 0 : state.todayFat)      + (entry.fat      || 0),
          todayFibre:    (isNewDay ? 0 : state.todayFibre)    + (entry.fibre    || 0),
        });

        const newState = get();
        if (newState.userId) awardPoints(newState.userId, 'meal_manual', (newState.userPlan as SubscriptionPlan) || 'none', supabase).then(p => p > 0 && get().addRewardPoints(p));
      },

      syncDeliveredMealsToNutrition: async () => {
        const state = get();
        const userId = state.userId;
        const plan = state.userPlan;
        if (!userId) return;
        
        const today = new Date().toISOString().split('T')[0];
        
        // Only for subscribed users
        if (!['basic','premium','premiumPlus','trial3day'].includes(plan || '')) return;
        
        // Fetch today's delivered meals from Supabase
        const { data: deliveredMeals } = await supabase
          .from('orders')
          .select('*, meals(*)')
          .eq('user_id', userId)
          .eq('delivery_date', today)
          .eq('status', 'delivered')
          .eq('already_synced_nutrition', false);  // prevent double-counting
        
        if (!deliveredMeals?.length) return;
        
        for (const order of deliveredMeals) {
          // Add to nutrition store
          get().addNutritionFromDeliveredMeal(order.meals);
          
          // Mark as synced so it doesn't double-count
          await supabase
            .from('orders')
            .update({ already_synced_nutrition: true })
            .eq('id', order.id);
          
          // Also log to meal_logs for history
          await supabase.from('meal_logs').upsert({
            user_id: userId,
            meal_id: order.meal_id,
            date: today,
            name: order.meals.name,
            calories: order.meals.calories,
            protein: order.meals.protein,
            carbs: order.meals.carbs,
            fat: order.meals.fat,
            type: 'delivered',
          }, { onConflict: 'user_id,meal_id,date' });
        }
      },

      // ── Cheat Meals ──────────────────────────────────────────────────────
      recordCheatMealOrder: () => {
        const state    = get();
        const todayStr = format(new Date(), 'yyyy-MM-dd');
        if (state.lastCheatMealDate !== todayStr) {
          set({ cheatMealsOrderedToday: 1, lastCheatMealDate: todayStr });
        } else {
          set({ cheatMealsOrderedToday: state.cheatMealsOrderedToday + 1 });
        }

        if (state.userId) awardPoints(state.userId, 'cheat_meal_self', (state.userPlan as SubscriptionPlan) || 'none', supabase).then(p => p > 0 && get().addRewardPoints(p));
      },

      getCheatMealsOrderedToday: () => {
        const state    = get();
        const todayStr = format(new Date(), 'yyyy-MM-dd');
        // Reset counter if it's a new day
        if (state.lastCheatMealDate !== todayStr) return 0;
        return state.cheatMealsOrderedToday;
      },

      // ── Cheat Meal — Self (logs macros + counts toward nutrition) ─────────
      logCheatMealForSelf: async (meal) => {
        const state    = get();
        const todayStr = format(new Date(), 'yyyy-MM-dd');

        // Determine if macro accumulators should reset (new day)
        const isNewDay = state.todayMacroDate !== todayStr;

        const newCalories = isNewDay ? meal.calories : state.todayCalories + meal.calories;
        const newProtein  = isNewDay ? meal.protein  : state.todayProtein  + meal.protein;
        const newCarbs    = isNewDay ? meal.carbs    : state.todayCarbs    + meal.carbs;
        const newFat      = isNewDay ? meal.fat      : state.todayFat      + meal.fat;

        // Bump mealsLoggedToday (cheat meal counts as a meal for auraScore)
        const newMealsLogged = state.mealsLoggedToday + 1;

        // Bump cheat counter (same date-reset logic as recordCheatMealOrder)
        const isNewCheatDay = state.lastCheatMealDate !== todayStr;
        const newCheatCount = isNewCheatDay ? 1 : state.cheatMealsOrderedToday + 1;

        set({
          todayCalories:          newCalories,
          todayProtein:           newProtein,
          todayCarbs:             newCarbs,
          todayFat:               newFat,
          todayMacroDate:         todayStr,
          mealsLoggedToday:       newMealsLogged,
          cheatMealsOrderedToday: newCheatCount,
          lastCheatMealDate:      todayStr,
        });

        // Trigger auraScore recalculation with updated mealsLoggedToday
        get().calculateAndSaveAuraScore();

        // Persist to Supabase nutrition tracker (meal_logs)
        if (state.userId) {
          try {
            await supabase.from('meal_logs').insert({
              user_id: state.userId,
              meal_id: meal.id,
              date: todayStr,
              name: meal.name || 'Cheat Meal',
              calories: meal.calories,
              protein: meal.protein,
              carbs: meal.carbs,
              fat: meal.fat,
              fibre: meal.fibre || 0,
              type: 'cheat',
            });
            // Also award points
            awardPoints(state.userId, 'cheat_meal_self', (state.userPlan as SubscriptionPlan) || 'none', supabase).then(p => p > 0 && get().addRewardPoints(p));
          } catch (err) {
            console.error('Failed to persist cheat meal log', err);
          }
        }
      },
      // ── Cheat Meal — Other (gift/send only; no nutrition impact) ──────────
      orderCheatMealForOther: () => {
        const state    = get();
        const todayStr = format(new Date(), 'yyyy-MM-dd');
        const isNewDay = state.lastCheatMealDate !== todayStr;
        set({
          cheatMealsOrderedToday: isNewDay ? 1 : state.cheatMealsOrderedToday + 1,
          lastCheatMealDate:      todayStr,
        });
        // No mealsLoggedToday or macro change — this meal is for someone else
      },

      // ── Feature Gates ────────────────────────────────────────────────────
      hasFeatureAccess: (feature) => {
        const { userPlan, isTrialActive, subscriptionCycle } = get();

        // Time-limited features: available during active trial OR on any paid plan
        const trialOrPaidFeatures = ['auraScore', 'stepTracking', 'nutritionTracker', 'progressScreen', 'streak'];
        if (trialOrPaidFeatures.includes(feature)) {
          return isTrialActive || ['basic', 'premium', 'premiumPlus'].includes(userPlan || '');
        }

        // Monthly-only progress view
        if (feature === 'monthlyProgress') {
          return subscriptionCycle === 'monthly' && ['basic', 'premium', 'premiumPlus'].includes(userPlan || '');
        }

        if (!userPlan) return false;

        // Plan-tiered premium features
        const featuresByPlan: Record<NonNullable<UserPlan>, string[]> = {
          trial7day:  [],
          trial3day:  ['mealOrdering'],
          basic:      ['mealOrdering', 'nutritionistBooking'],
          premium:    ['mealOrdering', 'nutritionistBooking', 'nutritionistPanel'],
          premiumPlus:['mealOrdering', 'nutritionistBooking', 'nutritionistPanel',
                       'fitbitSync', 'whatsappCommunity', 'unlimitedReels'],
        };

        return featuresByPlan[userPlan]?.includes(feature) ?? false;
      },

      // ── Auth ─────────────────────────────────────────────────────────────
      logout: () => set({ ...initialUserState }),

      addRewardPoints: (pts) => {
        const { rewardPoints } = get();
        set({ rewardPoints: (rewardPoints ?? 0) + pts });
      },

      // Convenience alias — deducts pts from the running total
      deductPoints: (pts) => {
        const { rewardPoints } = get();
        set({ rewardPoints: Math.max(0, (rewardPoints ?? 0) - pts) });
      },

      // ── Hydration ──────────────────────────────────────────────────────
      // Sets absolute glass count for today (call with 1..8+).
      // Resets automatically on a new calendar day.
      logHydration: (glasses) => {
        const todayStr = format(new Date(), 'yyyy-MM-dd');
        const { hydrationDate } = get();
        const newCount = hydrationDate === todayStr ? glasses : glasses; // always overwrite with latest
        set({ hydrationGlasses: newCount, hydrationDate: todayStr });
        get().calculateAndSaveAuraScore();
      },

      // ── Dynamic Goals ────────────────────────────────────────────────────
      setNutritionGoals: (goals) => {
        set((state) => ({
          ...state,
          ...goals,
        }));
        get().calculateAndSaveAuraScore();
      },

      setDietPlan: (plan) => {
        set({ dietPlan: plan });
        get().calculateAndSaveAuraScore();
      },

      setGoalType: (goal) => set({ goalType: goal }),
    }),
    {
      name: 'fca-app-storage',
      storage: createJSONStorage(() => AsyncStorage),
      // Only persist fields that must survive app restarts
      partialize: (state) => ({
        isDarkMode:          state.isDarkMode,
        userPlan:            state.userPlan,
        subscriptionCycle:   state.subscriptionCycle,
        trialStartDate:      state.trialStartDate,
        trialEndDate:        state.trialEndDate,
        trialExpiresAt:      state.trialExpiresAt,
        trialDaysRemaining:  state.trialDaysRemaining,
        isTrialActive:       state.isTrialActive,
        planStartDate:       state.planStartDate,
        dailyMealLog:        state.dailyMealLog,
        mealOrderCounts:     state.mealOrderCounts,
        chatTokensUsed:      state.chatTokensUsed,
        chatTokensResetDate: state.chatTokensResetDate,
        reelsPostedToday:       state.reelsPostedToday,
        lastReelDate:           state.lastReelDate,
        cheatMealsOrderedToday: state.cheatMealsOrderedToday,
        lastCheatMealDate:      state.lastCheatMealDate,
        todayCalories:          state.todayCalories,
        todayProtein:           state.todayProtein,
        todayCarbs:             state.todayCarbs,
        todayFat:               state.todayFat,
        todayFibre:             state.todayFibre,
        todayMacroDate:         state.todayMacroDate,
        calorieGoal:            state.calorieGoal,
        proteinGoal:            state.proteinGoal,
        carbsGoal:              state.carbsGoal,
        fatGoal:                state.fatGoal,
        hydrationGlasses:       state.hydrationGlasses,
        hydrationDate:          state.hydrationDate,
        streakDays:             state.streakDays,
        auraScore:           state.auraScore,
        auraState:           state.auraState,
        dietPlan:            state.dietPlan,
        stepGoal:            state.stepGoal,
        goalType:            state.goalType,
        rewardPoints:        state.rewardPoints,
      }),
    }
  )
);
