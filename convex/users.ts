import { mutation, query } from './_generated/server';
import { v } from 'convex/values';

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function randomSalt() {
  const salt = new Uint8Array(16);
  globalThis.crypto.getRandomValues(salt);
  return bytesToHex(salt);
}

async function hashPassword(password: string, salt: string) {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}:${password}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

export const register = mutation({
  args: {
    name: v.optional(v.string()),
    email: v.string(),
    password: v.string(),
    type: v.union(v.literal('individual'), v.literal('organization'), v.literal('provider'), v.literal('admin')),
    income: v.optional(v.number()),
    dependents: v.optional(v.number()),
    employmentStatus: v.optional(v.string()),
    address: v.optional(v.string()),
    eligibilityStatus: v.optional(v.union(v.literal('Eligible'), v.literal('Limited Access'), v.literal('Not Eligible'))),
  },
  handler: async (ctx: any, args: any) => {
    const email = normalizeEmail(args.email);
    const existing = await ctx.db.query('users').withIndex('by_email', (q: any) => q.eq('email', email)).unique();

    if (existing) {
      return {
        ok: false,
        message: 'Email already registered.',
      };
    }

    const passwordSalt = randomSalt();
    const passwordHash = await hashPassword(args.password, passwordSalt);
    const userId = await ctx.db.insert('users', {
      name: args.name?.trim(),
      email,
      passwordHash,
      passwordSalt,
      type: args.type,
      income: args.income,
      dependents: args.dependents,
      employmentStatus: args.employmentStatus,
      address: args.address?.trim(),
      claimHistoryCount: 0,
      eligibilityStatus: args.eligibilityStatus,
      createdAt: Date.now(),
    });

    return {
      ok: true,
      user: {
        _id: userId,
        name: args.name?.trim(),
        email,
        type: args.type,
        income: args.income,
        dependents: args.dependents,
        employmentStatus: args.employmentStatus,
        address: args.address?.trim(),
        eligibilityStatus: args.eligibilityStatus,
      },
    };
  },
});

export const login = query({
  args: {
    email: v.string(),
    password: v.string(),
  },
  handler: async (ctx: any, args: any) => {
    const email = normalizeEmail(args.email);
    const user = await ctx.db.query('users').withIndex('by_email', (q: any) => q.eq('email', email)).unique();

    if (!user) {
      return null;
    }

    const storedHash = user.passwordHash ?? null;
    const storedSalt = user.passwordSalt ?? null;

    if (!storedHash || !storedSalt) {
      return null;
    }

    const computedHash = await hashPassword(args.password, storedSalt);
    if (computedHash !== storedHash) {
      return null;
    }

    return {
      _id: user._id,
      name: user.name,
      email: user.email,
      type: user.type,
      income: user.income,
      dependents: user.dependents,
      employmentStatus: user.employmentStatus,
      address: user.address,
      eligibilityStatus: user.eligibilityStatus,
    };
  },
});
