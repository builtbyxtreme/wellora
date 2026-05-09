import { supabase } from '../lib/supabase';
import { useAppStore } from '../state/appStore';
import { SubscriptionPlan } from '../types/points';
import { awardPoints } from './pointsEngine';

/**
 * calculateAndSaveAuraScore
 * Uses the diet gate to determine if an Aura Score should be calculated.
 */
export async function calculateAndSaveAuraScore(userId: string) {
  const store = useAppStore.getState();
  const dietPlan = store.dietPlan;
  
  if (!dietPlan) return;

  // Placeholder logic for the gate - real implementation should read daily macros
  // For the sake of the rule engine structure, we'll assume the gate passes if meals are logged.
  const scoreToday = store.auraState?.scoreToday || 0;
  
  if (scoreToday > 0) {
    // Save to backend if needed
    // await supabase.from('users_profile').update({ aura_score: scoreToday }).eq('id', userId);
  }
}

/**
 * onNutritionUpdated
 * Called after EVERY nutrition log update.
 */
export async function onNutritionUpdated(userId: string, plan: SubscriptionPlan) {
  await calculateAndSaveAuraScore(userId);
  await checkAndAwardStreakPoints(userId, plan);
  await checkAndAwardAuraThresholdPoints(userId, plan);
}

// onStepsUpdated removed — pedometer integration disabled

/**
 * onWaterLogged
 * Called after water log.
 */
export async function onWaterLogged(userId: string, plan: SubscriptionPlan) {
  await calculateAndSaveAuraScore(userId);
}

/**
 * onDayEnd
 * Called at end of day / midnight reset.
 */
export async function onDayEnd(userId: string, plan: SubscriptionPlan) {
  const store = useAppStore.getState() as any;
  const todayScore = store.auraState?.scoreToday || 0;

  // Check if diet was maintained (score > 0 means gate passed):
  if (todayScore > 0) {
    const p = await awardPoints(userId, 'diet_maintained_day', plan, supabase);
    if (p > 0) store.addRewardPoints(p);
    await updateStreak(userId, plan);
  }

  // Reset daily counters:
  if (store.setDailyCounters) {
    store.setDailyCounters({ stepGoalAwardedToday: false, auraThreshold80AwardedToday: false, auraPerfectAwardedToday: false });
  } else {
    store.stepGoalAwardedToday = false;
    store.auraThreshold80AwardedToday = false;
    store.auraPerfectAwardedToday = false;
  }

  checkAndResetTokens();
}

export async function updateStreak(userId: string, plan: SubscriptionPlan) {
  const store = useAppStore.getState() as any;
  if (store.calculateStreak) {
    store.calculateStreak(); // increments streak
  }
}

export function checkAndResetTokens() {
  const store = useAppStore.getState() as any;
  if (store.resetDailyChatTokens) {
    store.resetDailyChatTokens();
  }
}

/**
 * checkAndAwardStreakPoints
 */
async function checkAndAwardStreakPoints(userId: string, plan: SubscriptionPlan) {
  const store = useAppStore.getState() as any;
  const streak = store.streakDays || 0;
  
  // Use a Set or Array from store
  const awarded = store.streakBonusesAwarded || new Set();

  if (streak === 3 && !awarded.has('streak_3day')) {
    const p = await awardPoints(userId, 'streak_3day', plan, supabase);
    if (p > 0) store.addRewardPoints(p);
    awarded.add('streak_3day');
  }
  if (streak === 7 && !awarded.has('streak_7day')) {
    const p = await awardPoints(userId, 'streak_7day', plan, supabase);
    if (p > 0) store.addRewardPoints(p);
    awarded.add('streak_7day');
  }
  if (streak === 14 && !awarded.has('streak_14day')) {
    const p = await awardPoints(userId, 'streak_14day', plan, supabase);
    if (p > 0) store.addRewardPoints(p);
    awarded.add('streak_14day');
  }
  
  if (store.setStreakBonusesAwarded) {
    store.setStreakBonusesAwarded(awarded);
  } else {
    store.streakBonusesAwarded = awarded;
  }
}

/**
 * checkAndAwardAuraThresholdPoints
 */
async function checkAndAwardAuraThresholdPoints(userId: string, plan: SubscriptionPlan) {
  const store = useAppStore.getState() as any;
  const score = store.auraState?.scoreToday || 0;

  if (score >= 80 && !store.auraThreshold80AwardedToday) {
    const p = await awardPoints(userId, 'aura_above_80', plan, supabase);
    if (p > 0) store.addRewardPoints(p);
    if (store.setAuraThreshold80AwardedToday) {
      store.setAuraThreshold80AwardedToday(true);
    } else {
      store.auraThreshold80AwardedToday = true;
    }
  }
  if (score === 100 && !store.auraPerfectAwardedToday) {
    const p = await awardPoints(userId, 'aura_perfect_100', plan, supabase);
    if (p > 0) store.addRewardPoints(p);
    if (store.setAuraPerfectAwardedToday) {
      store.setAuraPerfectAwardedToday(true);
    } else {
      store.auraPerfectAwardedToday = true;
    }
  }
}
