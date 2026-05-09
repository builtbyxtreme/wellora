export function canUseAuraScore(plan: string, planExpiresAt: string | null): boolean {
  // All users who have any plan (active or trial) can use Aura Score
  // It stops when plan expires

  if (plan === 'none') return false;

  if (planExpiresAt) {
    return new Date(planExpiresAt) > new Date();
  }

  return ['trial7day','trial3day','basic','premium','premiumPlus'].includes(plan);
}

export function getAuraDurationLabel(plan: string): string {
  switch (plan) {
    case 'trial7day':   return 'Active for 7 days';
    case 'trial3day':   return 'Active for 3 days';
    case 'basic':       return 'Active (Basic Plan)';
    case 'premium':     return 'Active (Premium Plan)';
    case 'premiumPlus': return 'Always Active';
    default:            return 'Not available';
  }
}
