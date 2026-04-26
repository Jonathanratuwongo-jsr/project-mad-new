import { mutation, query } from './_generated/server';
import { v } from 'convex/values';

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export const claimFood = mutation({
  args: {
    userId: v.id('users'),
    foodId: v.id('foods'),
  },
  handler: async (ctx: any, args: any) => {
    const user = await ctx.db.get(args.userId);
    if (!user) {
      throw new Error('User not found.');
    }

    if (user.type !== 'organization') {
      throw new Error('Only organizations can claim FREE FOOD.');
    }

    const food = await ctx.db.get(args.foodId);
    if (!food) {
      throw new Error('Food not found.');
    }

    if (!food.isFreeFood) {
      throw new Error('Only FREE FOOD can be claimed.');
    }

    const dayKey = todayKey();
    const todayClaims = await ctx.db
      .query('claims')
      .withIndex('by_user_day', (q: any) => q.eq('userId', args.userId).eq('dayKey', dayKey))
      .collect();

    if (todayClaims.length >= 2) {
      throw new Error('Daily claim limit reached: max 2 claims per day.');
    }

    const alreadyClaimed = todayClaims.some((claim: any) => claim.foodId === args.foodId);
    if (alreadyClaimed) {
      throw new Error('This food has already been claimed today.');
    }

    const qrCode = `ZB-CLAIM-${args.userId.slice(-4).toUpperCase()}-${args.foodId.slice(-4).toUpperCase()}-${Date.now().toString().slice(-5)}`;

    await ctx.db.insert('claims', {
      userId: args.userId,
      foodId: args.foodId,
      dayKey,
      status: 'created',
      qrCode,
      createdAt: Date.now(),
    });

    return { message: 'FREE FOOD claimed successfully.', qrCode };
  },
});

export const getHistory = query({
  args: {
    userId: v.id('users'),
  },
  handler: async (ctx: any, args: any) => {
    const claims = await ctx.db
      .query('claims')
      .withIndex('by_user_and_createdAt', (q: any) => q.eq('userId', args.userId))
      .order('desc')
      .take(100);

    const enriched = [];
    for (const claim of claims) {
      const food = await ctx.db.get(claim.foodId);
      enriched.push({
        ...claim,
        foodName: food?.name ?? 'Unknown Food',
      });
    }
    return enriched;
  },
});

export const verifyClaimByQr = mutation({
  args: {
    qrCode: v.string(),
  },
  handler: async (ctx: any, args: any) => {
    const claim = await ctx.db
      .query('claims')
      .withIndex('by_qrCode', (q: any) => q.eq('qrCode', args.qrCode))
      .unique();

    if (!claim) {
      return { ok: false, message: 'Kode QR tidak ditemukan.' };
    }

    await ctx.db.patch(claim._id, { status: 'verified' });
    return { ok: true, claimId: claim._id };
  },
});
