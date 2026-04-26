import { ConvexReactClient } from 'convex/react';

const url = process.env.EXPO_PUBLIC_CONVEX_URL;

if (!url) {
  // eslint-disable-next-line no-console
  console.warn('EXPO_PUBLIC_CONVEX_URL is missing. Set it in your environment before running the app.');
}

export const convexClient = new ConvexReactClient(url ?? 'https://example.convex.cloud');

export async function runConvexQuery(functionName: string, args?: Record<string, unknown>) {
  return (convexClient as any).query(functionName, args ?? {});
}

export async function runConvexMutation(functionName: string, args?: Record<string, unknown>) {
  return (convexClient as any).mutation(functionName, args ?? {});
}

export async function runConvexAction(functionName: string, args?: Record<string, unknown>) {
  return (convexClient as any).action(functionName, args ?? {});
}
