import { action } from "./_generated/server";
import { v } from "convex/values";

type EligibilityStatus = "Eligible" | "Limited Access" | "Not Eligible";

function calculateEligibility(input: {
  income: number;
  dependents: number;
  employmentStatus: string;
  claimHistory: number;
}): { score: number; status: EligibilityStatus; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];

  if (input.income < 3000000) {
    score += 35;
    reasons.push("Low income threshold met.");
  } else if (input.income < 5000000) {
    score += 20;
    reasons.push("Middle-low income tier.");
  }

  if (input.dependents > 2) {
    score += 30;
    reasons.push("Dependents are above 2.");
  } else if (input.dependents > 0) {
    score += 15;
  }

  const normalizedEmployment = input.employmentStatus.toLowerCase();
  if (normalizedEmployment.includes("unemployed")) {
    score += 25;
    reasons.push("Unemployed status increases support priority.");
  } else if (normalizedEmployment.includes("part")) {
    score += 15;
  } else if (normalizedEmployment.includes("informal")) {
    score += 10;
  }

  if (input.claimHistory > 30) {
    score -= 25;
    reasons.push("High historical claims reduce priority.");
  } else if (input.claimHistory > 10) {
    score -= 10;
  }

  if (score >= 60) return { score, status: "Eligible", reasons };
  if (score >= 35) return { score, status: "Limited Access", reasons };
  return { score, status: "Not Eligible", reasons };
}

export const check = action({
  args: {
    income: v.number(),
    dependents: v.number(),
    employmentStatus: v.string(),
    address: v.string(),
    claimHistory: v.optional(v.number()),
  },
  handler: async (_ctx, args) => {
    const result = calculateEligibility({
      income: args.income,
      dependents: args.dependents,
      employmentStatus: args.employmentStatus,
      claimHistory: args.claimHistory ?? 0,
    });

    return {
      ...result,
      addressChecked: args.address,
    };
  },
});
