import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const seedDefault = mutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db.query("providers").take(1);
    if (existing.length > 0) return { inserted: 0 };

    const defaults = [
      { name: "ZeroBite Mart Kemang", lat: -6.2615, lng: 106.8124 },
      { name: "ZeroBite Resto Tebet", lat: -6.2297, lng: 106.857 },
      { name: "ZeroBite Pantry Kuningan", lat: -6.2184, lng: 106.8309 },
    ];

    for (const item of defaults) {
      await ctx.db.insert("providers", { ...item, createdAt: Date.now() });
    }
    return { inserted: defaults.length };
  },
});

export const nearby = query({
  args: {
    lat: v.number(),
    lng: v.number(),
    radiusKm: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const providers = await ctx.db.query("providers").order("desc").take(100);
    const radius = args.radiusKm ?? 10;
    return providers
      .map((provider) => ({
        ...provider,
        distanceKm: distanceKm(args.lat, args.lng, provider.lat, provider.lng),
      }))
      .filter((provider) => provider.distanceKm <= radius)
      .sort((a, b) => a.distanceKm - b.distanceKm);
  },
});

export const list = query({
  args: {},
  handler: async (ctx) => {
    return ctx.db.query("providers").order("desc").take(100);
  },
});

export const create = mutation({
  args: {
    adminId: v.id("users"),
    name: v.string(),
    lat: v.number(),
    lng: v.number(),
  },
  handler: async (ctx, args) => {
    const admin = await ctx.db.get(args.adminId);
    if (!admin || admin.type !== "admin") {
      throw new Error("Admin access required.");
    }
    const providerId = await ctx.db.insert("providers", {
      name: args.name.trim(),
      lat: args.lat,
      lng: args.lng,
      createdAt: Date.now(),
    });
    return { _id: providerId };
  },
});

export const ensureForUser = mutation({
  args: {
    userId: v.id("users"),
    name: v.string(),
    lat: v.number(),
    lng: v.number(),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.userId);
    if (!user || (user.type !== "provider" && user.type !== "admin")) {
      throw new Error("Provider access required.");
    }

    const existing = await ctx.db
      .query("providers")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        name: args.name.trim(),
        lat: args.lat,
        lng: args.lng,
      });
      return { _id: existing._id };
    }

    const providerId = await ctx.db.insert("providers", {
      userId: args.userId,
      name: args.name.trim(),
      lat: args.lat,
      lng: args.lng,
      createdAt: Date.now(),
    });
    return { _id: providerId };
  },
});

export const update = mutation({
  args: {
    adminId: v.id("users"),
    providerId: v.id("providers"),
    name: v.optional(v.string()),
    lat: v.optional(v.number()),
    lng: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const admin = await ctx.db.get(args.adminId);
    if (!admin || admin.type !== "admin") {
      throw new Error("Admin access required.");
    }
    const updates: { name?: string; lat?: number; lng?: number } = {};
    if (args.name !== undefined) updates.name = args.name.trim();
    if (args.lat !== undefined) updates.lat = args.lat;
    if (args.lng !== undefined) updates.lng = args.lng;
    await ctx.db.patch(args.providerId, updates);
    return { ok: true };
  },
});

export const remove = mutation({
  args: {
    adminId: v.id("users"),
    providerId: v.id("providers"),
  },
  handler: async (ctx, args) => {
    const admin = await ctx.db.get(args.adminId);
    if (!admin || admin.type !== "admin") {
      throw new Error("Admin access required.");
    }
    await ctx.db.delete(args.providerId);
    return { ok: true };
  },
});
