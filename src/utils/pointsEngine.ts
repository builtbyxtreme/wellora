import { supabase } from '../lib/supabase';
import { SubscriptionPlan } from '../types/points';

export { SubscriptionPlan };

export const PLAN_MULTIPLIERS: Record<SubscriptionPlan, number> = {
  none:         1.0,
  trial7day:    1.0,
  trial3day:    1.0,
  basic:        1.1,
  premium:      1.3,
  premiumPlus:  1.6,
};

export const BASE_POINTS: Record<string, number> = {
  meal_delivered:       10,
  meal_manual:           5,
  step_goal_hit:        15,
  diet_maintained_day:  20,
  streak_3day:          30,
  streak_7day:          60,
  streak_14day:        100,
  aura_above_80:        25,
  aura_perfect_100:     50,
  referral:            100,
  consult_booked:       10,
  cheat_meal_self:       2,
  onboarding_done:      25,
  first_meal_ever:      15,
  goal_attained:        80,
};

export function calculatePoints(
  action: keyof typeof BASE_POINTS,
  plan: SubscriptionPlan
): number {
  const base = BASE_POINTS[action as string] ?? 0;
  const multiplier = PLAN_MULTIPLIERS[plan] ?? 1.0;
  return Math.round(base * multiplier);
}

// Call this whenever an action happens:
export async function awardPoints(
  userId: string,
  action: string,
  plan: SubscriptionPlan,
  supabase: any
): Promise<number> {
  const points = calculatePoints(action as keyof typeof BASE_POINTS, plan);
  if (points <= 0) return 0;

  try {
    await supabase.from('wellora_points').insert({
      user_id: userId,
      points,
      action,
      description: getActionDescription(action, points),
    });

    return points;
  } catch (e) {
    console.log('Error awarding points:', e);
    return 0;
  }
}

export function getActionDescription(action: string, points: number): string {
  const descriptions: Record<string, string> = {
    meal_delivered:      `Meal delivered and tracked (+${points} pts)`,
    meal_manual:         `Meal logged manually (+${points} pts)`,
    step_goal_hit:       `Daily step goal achieved (+${points} pts)`,
    diet_maintained_day: `Diet plan followed today (+${points} pts)`,
    streak_3day:         `3-day streak bonus! (+${points} pts)`,
    streak_7day:         `7-day streak bonus! (+${points} pts)`,
    streak_14day:        `14-day streak bonus! (+${points} pts)`,
    aura_above_80:       `Aura Score above 80 (+${points} pts)`,
    aura_perfect_100:    `Perfect Aura Score! (+${points} pts)`,
    referral:            `Friend referral reward (+${points} pts)`,
    consult_booked:      `Nutritionist consultation booked (+${points} pts)`,
    cheat_meal_self:     `Cheat meal logged (+${points} pts)`,
    onboarding_done:     `Onboarding completed (+${points} pts)`,
    first_meal_ever:     `First meal logged (+${points} pts)`,
    goal_attained:       `Health goal achieved! (+${points} pts)`,
    redemption:          `Points redeemed (-${points} pts)`,
  };
  return descriptions[action] ?? `Points awarded (+${points} pts)`;
}
