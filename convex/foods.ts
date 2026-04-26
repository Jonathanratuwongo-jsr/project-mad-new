import { mutation, query } from './_generated/server';
import { Doc } from './_generated/dataModel';
import { v } from 'convex/values';

function inferCuisineFromSourceKey(sourceKey: string): 'indonesian' | 'western' {
  return sourceKey.includes('western') ? 'western' : 'indonesian';
}

export const addFood = mutation({
  args: {
    name: v.string(),
    restaurantName: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    lat: v.number(),
    lng: v.number(),
    cuisine: v.optional(v.union(v.literal('indonesian'), v.literal('western'))),
    description: v.optional(v.string()),
    category: v.optional(v.string()),
    allergens: v.optional(v.string()),
    originalPrice: v.optional(v.number()),
    discount: v.number(),
    isFreeFood: v.boolean(),
    adminId: v.id('users'),
  },
  handler: async (ctx: any, args: any) => {
    const admin = await ctx.db.get(args.adminId);
    if (!admin || admin.type !== 'admin') {
      throw new Error('Admin access required.');
    }

    const discount = Math.max(0, Math.min(100, args.discount));
    const restaurantName = args.restaurantName?.trim();
    const imageUrl = args.imageUrl?.trim();

    const foodId = await ctx.db.insert('foods', {
      name: args.name.trim(),
      restaurantName: restaurantName && restaurantName.length > 0 ? restaurantName : undefined,
      imageUrl: imageUrl && imageUrl.length > 0 ? imageUrl : undefined,
      lat: args.lat,
      lng: args.lng,
      cuisine: args.cuisine,
      description: args.description?.trim(),
      category: args.category?.trim(),
      allergens: args.allergens?.trim(),
      originalPrice: args.originalPrice,
      discount,
      isFreeFood: args.isFreeFood,
      isEditedByAdmin: true,
      sourceKey: undefined,
      createdBy: args.adminId,
      createdAt: Date.now(),
    });

    return { _id: foodId };
  },
});

export const addFoodAsProvider = mutation({
  args: {
    providerUserId: v.id('users'),
    providerId: v.id('providers'),
    name: v.string(),
    restaurantName: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    lat: v.number(),
    lng: v.number(),
    cuisine: v.optional(v.union(v.literal('indonesian'), v.literal('western'))),
    description: v.optional(v.string()),
    category: v.optional(v.string()),
    allergens: v.optional(v.string()),
    originalPrice: v.optional(v.number()),
    discount: v.number(),
    isFreeFood: v.boolean(),
  },
  handler: async (ctx: any, args: any) => {
    const providerUser = await ctx.db.get(args.providerUserId);
    if (!providerUser || providerUser.type !== 'provider') {
      throw new Error('Provider access required.');
    }

    const provider = await ctx.db.get(args.providerId);
    if (!provider) {
      throw new Error('Provider not found.');
    }
    if (provider.userId !== args.providerUserId) {
      throw new Error('Provider mismatch.');
    }

    const discount = Math.max(0, Math.min(100, args.discount));
    const restaurantName = args.restaurantName?.trim();
    const imageUrl = args.imageUrl?.trim();

    const foodId = await ctx.db.insert('foods', {
      name: args.name.trim(),
      restaurantName: restaurantName && restaurantName.length > 0 ? restaurantName : provider.name,
      providerId: args.providerId,
      imageUrl: imageUrl && imageUrl.length > 0 ? imageUrl : undefined,
      lat: args.lat,
      lng: args.lng,
      cuisine: args.cuisine,
      description: args.description?.trim(),
      category: args.category?.trim(),
      allergens: args.allergens?.trim(),
      originalPrice: args.originalPrice,
      discount,
      isFreeFood: args.isFreeFood,
      isEditedByAdmin: false,
      sourceKey: undefined,
      createdBy: args.providerUserId,
      createdAt: Date.now(),
    });

    return { _id: foodId };
  },
});

export const seedFeaturedFoods = mutation({
  args: {
    items: v.array(v.object({
      sourceKey: v.string(),
      name: v.string(),
      restaurantName: v.optional(v.string()),
      imageUrl: v.optional(v.string()),
      lat: v.number(),
      lng: v.number(),
      cuisine: v.optional(v.union(v.literal('indonesian'), v.literal('western'))),
      originalPrice: v.number(),
      discount: v.number(),
      isFreeFood: v.boolean(),
    })),
  },
  handler: async (ctx: any, args: any) => {
    const admin = await ctx.db.query('users').withIndex('by_email', (q: any) => q.eq('email', 'system@zerobite.local')).unique();

    const systemUserId = admin
      ? admin._id
      : await ctx.db.insert('users', {
          email: 'system@zerobite.local',
          passwordHash: 'seeded',
          passwordSalt: 'seeded',
          type: 'admin',
          createdAt: Date.now(),
        });

    let inserted = 0;

    for (const item of args.items) {
      const existing = await ctx.db
        .query('foods')
        .withIndex('by_sourceKey', (q: any) => q.eq('sourceKey', item.sourceKey))
        .unique();

      if (existing) {
        // Do not override existing records; admins can customize them.
        continue;
      }

      await ctx.db.insert('foods', {
        sourceKey: item.sourceKey,
        name: item.name,
        restaurantName: item.restaurantName?.trim() || undefined,
        imageUrl: item.imageUrl?.trim() || undefined,
        lat: item.lat,
        lng: item.lng,
        cuisine: item.cuisine ?? inferCuisineFromSourceKey(item.sourceKey),
        originalPrice: item.originalPrice,
        discount: Math.max(0, Math.min(100, item.discount)),
        isFreeFood: item.isFreeFood,
        isEditedByAdmin: false,
        createdBy: systemUserId,
        createdAt: Date.now(),
      });
      inserted += 1;
    }

    return { inserted };
  },
});

export const updateFood = mutation({
  args: {
    foodId: v.id('foods'),
    adminId: v.optional(v.id('users')),
    name: v.optional(v.string()),
    restaurantName: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    lat: v.optional(v.number()),
    lng: v.optional(v.number()),
    cuisine: v.optional(v.union(v.literal('indonesian'), v.literal('western'))),
    description: v.optional(v.string()),
    category: v.optional(v.string()),
    allergens: v.optional(v.string()),
    originalPrice: v.optional(v.number()),
    discount: v.optional(v.number()),
    isFreeFood: v.optional(v.boolean()),
  },
  handler: async (ctx: any, args: any) => {
    if (!args.adminId) {
      throw new Error('Admin access required.');
    }

    const admin = await ctx.db.get(args.adminId);
    if (!admin || admin.type !== 'admin') {
      throw new Error('Admin access required.');
    }

    const updates: Record<string, unknown> = {};

    if (args.name !== undefined) {
      const value = args.name.trim();
      if (!value) throw new Error('Food name is required.');
      updates.name = value;
    }

    if (args.restaurantName !== undefined) {
      const value = args.restaurantName.trim();
      updates.restaurantName = value.length > 0 ? value : undefined;
    }

    if (args.imageUrl !== undefined) {
      const value = args.imageUrl.trim();
      updates.imageUrl = value.length > 0 ? value : undefined;
    }

    if (args.lat !== undefined) {
      updates.lat = args.lat;
    }

    if (args.lng !== undefined) {
      updates.lng = args.lng;
    }

    if (args.cuisine !== undefined) {
      updates.cuisine = args.cuisine;
    }

    if (args.description !== undefined) {
      updates.description = args.description.trim();
    }

    if (args.category !== undefined) {
      updates.category = args.category.trim();
    }

    if (args.allergens !== undefined) {
      updates.allergens = args.allergens.trim();
    }

    if (args.originalPrice !== undefined) {
      updates.originalPrice = args.originalPrice;
    }

    if (args.discount !== undefined) {
      updates.discount = Math.max(0, Math.min(100, args.discount));
    }

    if (args.isFreeFood !== undefined) {
      updates.isFreeFood = args.isFreeFood;
    }

    updates.isEditedByAdmin = true;

    await ctx.db.patch(args.foodId, updates);
    return { ok: true };
  },
});

export const deleteFood = mutation({
  args: {
    foodId: v.id('foods'),
    adminId: v.optional(v.id('users')),
  },
  handler: async (ctx: any, args: any) => {
    if (!args.adminId) {
      throw new Error('Admin access required.');
    }

    const admin = await ctx.db.get(args.adminId);
    if (!admin || admin.type !== 'admin') {
      throw new Error('Admin access required.');
    }

    await ctx.db.patch(args.foodId, {
      deletedAt: Date.now(),
      isEditedByAdmin: true,
    });
    return { ok: true };
  },
});

export const getFoods = query({
  args: {
    userType: v.union(v.literal('individual'), v.literal('organization'), v.literal('provider'), v.literal('admin')),
  },
  handler: async (ctx: any, args: any) => {
    const foods: Doc<'foods'>[] = await ctx.db.query('foods').collect();
    const visibleFoods = foods.filter((food) => !food.deletedAt);

    if (args.userType === 'individual') {
      return visibleFoods.filter((food) => !food.isFreeFood);
    }

    return visibleFoods.sort((a, b) => b.createdAt - a.createdAt);
  },
});

