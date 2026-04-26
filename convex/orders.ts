import { mutation, query } from './_generated/server';
import { v } from 'convex/values';

function makeClaimCode(foodId: string) {
  const token = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `ZB-${foodId.slice(-4).toUpperCase()}-${token}`;
}

export const create = mutation({
  args: {
    userId: v.id('users'),
    foodId: v.id('foods'),
    foodName: v.string(),
    priceLabel: v.string(),
    initialStatus: v.union(v.literal('pending'), v.literal('approved')),
    claimCode: v.optional(v.string()),
  },
  handler: async (ctx: any, args: any) => {
    const existing = await ctx.db
      .query('orders')
      .withIndex('by_user_food_status', (q: any) => q.eq('userId', args.userId).eq('foodId', args.foodId).eq('status', 'pending'))
      .unique();
    if (existing) return existing;

    const orderId = await ctx.db.insert('orders', {
      userId: args.userId,
      foodId: args.foodId,
      foodName: args.foodName,
      priceLabel: args.priceLabel,
      status: args.initialStatus,
      claimCode: args.claimCode ?? makeClaimCode(args.foodId),
      createdAt: Date.now(),
    });

    return await ctx.db.get(orderId);
  },
});

export const listByUser = query({
  args: {
    userId: v.id('users'),
  },
  handler: async (ctx: any, args: any) => {
    return await ctx.db
      .query('orders')
      .withIndex('by_user_and_createdAt', (q: any) => q.eq('userId', args.userId))
      .order('desc')
      .take(100);
  },
});

export const activeByFood = query({
  args: {
    userId: v.id('users'),
    foodId: v.id('foods'),
  },
  handler: async (ctx: any, args: any) => {
    const approved = await ctx.db
      .query('orders')
      .withIndex('by_user_food_status', (q: any) => q.eq('userId', args.userId).eq('foodId', args.foodId).eq('status', 'approved'))
      .unique();
    if (approved) return approved;

    return await ctx.db
      .query('orders')
      .withIndex('by_user_food_status', (q: any) => q.eq('userId', args.userId).eq('foodId', args.foodId).eq('status', 'pending'))
      .unique();
  },
});

export const updateStatus = mutation({
  args: {
    orderId: v.id('orders'),
    status: v.union(v.literal('pending'), v.literal('approved'), v.literal('completed')),
  },
  handler: async (ctx: any, args: any) => {
    await ctx.db.patch(args.orderId, { status: args.status });
    return { ok: true };
  },
});

export const verifyByCode = mutation({
  args: {
    claimCode: v.string(),
    scannerUserId: v.id('users'),
  },
  handler: async (ctx: any, args: any) => {
    const scanner = await ctx.db.get(args.scannerUserId);
    if (!scanner || (scanner.type !== 'admin' && scanner.type !== 'provider')) {
      throw new Error('Hanya provider/admin yang bisa memverifikasi scan.');
    }

    const order = await ctx.db
      .query('orders')
      .withIndex('by_claimCode', (q: any) => q.eq('claimCode', args.claimCode))
      .unique();
    if (!order) {
      throw new Error('Kode QR tidak valid.');
    }
    await ctx.db.patch(order._id, { status: 'approved' });
    return { ok: true, orderId: order._id };
  },
});

export const claimByCode = mutation({
  args: {
    claimCode: v.string(),
    userId: v.id('users'),
  },
  handler: async (ctx: any, args: any) => {
    const order = await ctx.db
      .query('orders')
      .withIndex('by_claimCode', (q: any) => q.eq('claimCode', args.claimCode))
      .unique();
    if (!order) {
      throw new Error('Kode QR tidak valid.');
    }
    if (order.userId !== args.userId) {
      throw new Error('Order ini bukan milik akun Anda.');
    }
    if (order.status !== 'approved') {
      throw new Error('Order belum diverifikasi provider.');
    }
    await ctx.db.patch(order._id, { status: 'completed' });
    return { ok: true, orderId: order._id };
  },
});

export const migrateReadyToApproved = mutation({
  args: {},
  handler: async (ctx: any) => {
    const all = await ctx.db.query('orders').take(5000);
    let updated = 0;
    for (const order of all) {
      if (order.status === 'ready') {
        await ctx.db.patch(order._id, { status: 'approved' });
        updated += 1;
      }
    }
    return { updated };
  },
});
