/**
 * Subscription Plan Limits
 *
 * Defines the max_chambers and max_assistants for each plan type.
 * These are the defaults applied when a Super Admin sets a plan.
 * Individual tenants can be overridden via customChambers / customAssistants
 * in the manual subscription route.
 *
 * Plans:
 *   trial        — Free trial period (1 chamber, 1 assistant)
 *   solo_basic   — ৳2,999/month  (1 chamber, 1 assistant)
 *   solo_pro     — ৳4,499/month  (3 chambers, 3 assistants)
 *   solo_premium — ৳6,999/month  (10 chambers, 10 assistants)
 */

export interface PlanLimits {
  max_chambers: number;
  max_assistants: number;
}

/** Sentinel value representing "unlimited" — PostgreSQL INTEGER max (2^31 - 1) */
export const UNLIMITED = 2_147_483_647;

export const PLAN_LIMITS: Record<string, PlanLimits> = {
  trial: { max_chambers: 1, max_assistants: 1 },
  solo_basic: { max_chambers: 1, max_assistants: 1 },
  solo_pro: { max_chambers: 3, max_assistants: 3 },
  solo_premium: { max_chambers: 10, max_assistants: 10 },
};

/**
 * Get the limits for a given plan type.
 * Falls back to trial limits if the plan type is unknown.
 */
export function getLimitsForPlan(planType: string): PlanLimits {
  return PLAN_LIMITS[planType] ?? PLAN_LIMITS['trial'];
}

/**
 * Returns true if a given count is within the allowed limit.
 * When max === UNLIMITED (PostgreSQL INT max), always returns true.
 */
export function isWithinLimit(current: number, max: number): boolean {
  return max >= UNLIMITED || current < max;
}
