import { mutation, query } from './_generated/server';
import { v } from 'convex/values';

const CLAIM_TIME_ZONE = 'Asia/Makassar';
const DEFAULT_FREE_FOOD_TIME = { hour: 21, minute: 0 };

function getTimeZoneParts(date: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => {
    const value = parts.find((part) => part.type === type)?.value;
    if (!value) throw new Error(`Missing time zone part: ${type}`);
    return Number(value);
  };

  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
    second: get('second'),
  };
}

function getTimestampForTimeZoneDate(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
) {
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const guessParts = getTimeZoneParts(new Date(utcGuess), timeZone);
  const guessAsUtc = Date.UTC(
    guessParts.year,
    guessParts.month - 1,
    guessParts.day,
    guessParts.hour,
    guessParts.minute,
    guessParts.second,
    0,
  );

  return utcGuess - (guessAsUtc - utcGuess);
}

function getNextScheduledTimestamp(hour: number, minute: number) {
  const now = new Date();
  const nowParts = getTimeZoneParts(now, CLAIM_TIME_ZONE);
  const candidate = getTimestampForTimeZoneDate(
    nowParts.year,
    nowParts.month,
    nowParts.day,
    hour,
    minute,
    CLAIM_TIME_ZONE,
  );

  return candidate <= now.getTime() ? candidate + 24 * 60 * 60 * 1000 : candidate;
}

export const getUserPreferences = query({
  args: { userId: v.id('users') },
  handler: async (ctx, args) => {
    const prefs = await ctx.db
      .query('userPreferences')
      .withIndex('by_user', (q) => q.eq('userId', args.userId))
      .unique();

    if (prefs) {
      return prefs;
    }

    return {
      userId: args.userId,
      preferredCuisine: 'all',
      preferredDiscount: 0,
      notificationEnabled: true,
      updatedAt: Date.now(),
    };
  },
});

export const updateUserPreferences = mutation({
  args: {
    userId: v.id('users'),
    preferredCuisine: v.optional(v.union(v.literal('indonesian'), v.literal('western'), v.literal('all'))),
    preferredDiscount: v.optional(v.number()),
    notificationEnabled: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const prefs = await ctx.db
      .query('userPreferences')
      .withIndex('by_user', (q) => q.eq('userId', args.userId))
      .unique();

    if (!prefs) {
      const newId = await ctx.db.insert('userPreferences', {
        userId: args.userId,
        preferredCuisine: args.preferredCuisine ?? 'all',
        preferredDiscount: args.preferredDiscount ?? 0,
        notificationEnabled: args.notificationEnabled ?? true,
        updatedAt: Date.now(),
      });
      return ctx.db.get(newId);
    }

    const updates: Record<string, unknown> = { updatedAt: Date.now() };
    if (args.preferredCuisine !== undefined) updates.preferredCuisine = args.preferredCuisine;
    if (args.preferredDiscount !== undefined) updates.preferredDiscount = args.preferredDiscount;
    if (args.notificationEnabled !== undefined) updates.notificationEnabled = args.notificationEnabled;

    await ctx.db.patch(prefs._id, updates);
    return ctx.db.get(prefs._id);
  },
});

export const getScheduledClaims = query({
  args: { userId: v.id('users') },
  handler: async (ctx, args) => {
    const schedules = await ctx.db
      .query('claimSchedules')
      .withIndex('by_user', (q) => q.eq('userId', args.userId))
      .collect();

    const detailed = await Promise.all(
      schedules.map(async (sched) => {
        const food = await ctx.db.get(sched.foodId);
        return { ...sched, food };
      }),
    );

    return detailed.sort((a, b) => a.scheduledTime - b.scheduledTime);
  },
});

export const generateSmartSchedule = mutation({
  args: { userId: v.id('users') },
  handler: async (ctx, args) => {
    let prefs = await ctx.db
      .query('userPreferences')
      .withIndex('by_user', (q: any) => q.eq('userId', args.userId))
      .unique();

    if (!prefs) {
      const newId = await ctx.db.insert('userPreferences', {
        userId: args.userId,
        preferredCuisine: 'all',
        preferredDiscount: 0,
        notificationEnabled: true,
        updatedAt: Date.now(),
      });
      prefs = await ctx.db.get(newId);
    }

    const foods = await ctx.db.query('foods').collect();
    const freeFoods = foods.filter((f: any) => f.isFreeFood);

    if (freeFoods.length === 0) {
      return { scheduled: 0, message: 'Tidak ada FREE FOOD saat ini' };
    }

    if (!prefs) {
      return { scheduled: 0, message: 'Gagal load preferensi' };
    }

    const existingSchedules = await ctx.db
      .query('claimSchedules')
      .withIndex('by_user', (q) => q.eq('userId', args.userId))
      .collect();

    await Promise.all(
      existingSchedules
        .filter((schedule) => schedule.status === 'pending' || schedule.status === 'notified')
        .map((schedule) =>
          ctx.db.patch(schedule._id, {
            status: 'cancelled',
            reason: 'rescheduled_by_user',
          }),
        ),
    );

    let filtered = freeFoods;
    if (prefs.preferredCuisine !== 'all') {
      const cuisineKeywords = prefs.preferredCuisine === 'indonesian'
        ? ['nasi', 'soto', 'rawon', 'rendang', 'woku', 'mie', 'bakso', 'padang']
        : ['burger', 'pasta', 'pizza', 'steak', 'wrap', 'salad', 'sandwich'];

      filtered = filtered.filter((f) =>
        cuisineKeywords.some((kw) => f.name.toLowerCase().includes(kw)),
      );
    }

    if (filtered.length === 0) {
      return { scheduled: 0, message: 'Tidak ada FREE FOOD saat ini' };
    }

    const now = Date.now();
    const scheduleCount = Math.min(3, filtered.length);
    const scheduledIds: string[] = [];

    for (let i = 0; i < scheduleCount; i++) {
      const food = filtered[i];
      const scheduledTime = getNextScheduledTimestamp(DEFAULT_FREE_FOOD_TIME.hour, DEFAULT_FREE_FOOD_TIME.minute);

      const scheduleId = await ctx.db.insert('claimSchedules', {
        userId: args.userId,
        foodId: food._id,
        scheduledTime,
        status: 'pending',
        reason: 'matches_preference',
        createdAt: now,
      });

      scheduledIds.push(scheduleId);
    }

    return {
      scheduled: scheduleCount,
      message: `${scheduleCount} makanan dijadwalkan untuk diklaim`,
      scheduleIds: scheduledIds,
    };
  },
});

export const markAsNotified = mutation({
  args: { scheduleId: v.id('claimSchedules') },
  handler: async (ctx, args) => {
    const schedule = await ctx.db.get(args.scheduleId);
    if (schedule) {
      await ctx.db.patch(args.scheduleId, { status: 'notified' });
    }
    return schedule;
  },
});

export const markAsClaimed = mutation({
  args: { scheduleId: v.id('claimSchedules') },
  handler: async (ctx, args) => {
    const schedule = await ctx.db.get(args.scheduleId);
    if (schedule) {
      await ctx.db.patch(args.scheduleId, { status: 'claimed' });
    }
    return schedule;
  },
});

export const markAsMissed = mutation({
  args: { scheduleId: v.id('claimSchedules') },
  handler: async (ctx, args) => {
    const schedule = await ctx.db.get(args.scheduleId);
    if (schedule) {
      await ctx.db.patch(args.scheduleId, { status: 'missed' });
    }
    return schedule;
  },
});

export const cancelScheduledClaim = mutation({
  args: {
    userId: v.id('users'),
    scheduleId: v.id('claimSchedules'),
  },
  handler: async (ctx, args) => {
    const schedule = await ctx.db.get(args.scheduleId);
    if (!schedule) {
      return { success: false, message: 'Jadwal tidak ditemukan' };
    }

    if (schedule.userId !== args.userId) {
      return { success: false, message: 'Anda tidak memiliki akses ke jadwal ini' };
    }

    if (schedule.status === 'claimed' || schedule.status === 'missed' || schedule.status === 'cancelled') {
      return { success: false, message: 'Jadwal ini tidak bisa dibatalkan lagi' };
    }

    await ctx.db.patch(args.scheduleId, {
      status: 'cancelled',
      reason: 'cancelled_by_user',
    });

    return { success: true, message: 'Jadwal berhasil dibatalkan' };
  },
});

export const cleanupLegacyClaimTimePreference = mutation({
  args: {},
  handler: async (ctx) => {
    const prefs = await ctx.db.query('userPreferences').collect();

    for (const pref of prefs) {
      await ctx.db.replace(pref._id, {
        userId: pref.userId,
        preferredCuisine: pref.preferredCuisine,
        preferredDiscount: pref.preferredDiscount,
        notificationEnabled: pref.notificationEnabled,
        updatedAt: Date.now(),
      });
    }

    return { cleaned: prefs.length };
  },
});
