import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export default defineSchema({
  users: defineTable({
    name: v.optional(v.string()),
    email: v.string(),
    passwordHash: v.string(),
    passwordSalt: v.string(),
    type: v.union(v.literal('individual'), v.literal('organization'), v.literal('provider'), v.literal('admin')),
    income: v.optional(v.number()),
    dependents: v.optional(v.number()),
    employmentStatus: v.optional(v.string()),
    address: v.optional(v.string()),
    location: v.optional(v.object({ lat: v.number(), lng: v.number() })),
    claimHistoryCount: v.optional(v.number()),
    eligibilityStatus: v.optional(v.union(v.literal('Eligible'), v.literal('Limited Access'), v.literal('Not Eligible'))),
    createdAt: v.number(),
  }).index('by_email', ['email']),

  providers: defineTable({
    name: v.string(),
    userId: v.optional(v.id('users')),
    lat: v.number(),
    lng: v.number(),
    createdAt: v.number(),
  })
    .index('by_createdAt', ['createdAt'])
    .index('by_userId', ['userId']),

  foods: defineTable({
    name: v.string(),
    restaurantName: v.optional(v.string()),
    providerId: v.optional(v.id('providers')),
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
    isEditedByAdmin: v.optional(v.boolean()),
    deletedAt: v.optional(v.number()),
    sourceKey: v.optional(v.string()),
    createdBy: v.id('users'),
    createdAt: v.number(),
  })
    .index('by_createdAt', ['createdAt'])
    .index('by_sourceKey', ['sourceKey']),

  claims: defineTable({
    userId: v.id('users'),
    foodId: v.id('foods'),
    dayKey: v.string(),
    status: v.optional(v.union(v.literal('created'), v.literal('claimed'), v.literal('verified'))),
    qrCode: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index('by_user_day', ['userId', 'dayKey'])
    .index('by_food_day', ['foodId', 'dayKey'])
    .index('by_user_and_createdAt', ['userId', 'createdAt'])
    .index('by_qrCode', ['qrCode']),

  orders: defineTable({
    userId: v.id('users'),
    foodId: v.id('foods'),
    foodName: v.string(),
    priceLabel: v.string(),
    status: v.union(v.literal('pending'), v.literal('ready'), v.literal('approved'), v.literal('completed')),
    claimCode: v.string(),
    createdAt: v.number(),
  })
    .index('by_user_and_createdAt', ['userId', 'createdAt'])
    .index('by_user_food_status', ['userId', 'foodId', 'status'])
    .index('by_claimCode', ['claimCode']),

  claimSchedules: defineTable({
    userId: v.id('users'),
    foodId: v.id('foods'),
    scheduledTime: v.number(), // unix timestamp
    status: v.union(
      v.literal('pending'),
      v.literal('notified'),
      v.literal('claimed'),
      v.literal('missed'),
      v.literal('cancelled'),
    ),
    reason: v.string(), // "matches_preference", "optimal_timing", "low_stock"
    createdAt: v.number(),
  })
    .index('by_user', ['userId'])
    .index('by_user_status', ['userId', 'status'])
    .index('by_scheduled_time', ['scheduledTime']),

  userPreferences: defineTable({
    userId: v.id('users'),
    preferredCuisine: v.optional(v.union(v.literal('indonesian'), v.literal('western'), v.literal('all'))),
    preferredDiscount: v.number(), // minimum discount threshold
    notificationEnabled: v.boolean(),
    updatedAt: v.number(),
  }).index('by_user', ['userId']),
});
