import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { api } from "./_generated/api";

const http = httpRouter();

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function b64url(input: ArrayBuffer | string) {
  const bytes =
    typeof input === "string" ? new TextEncoder().encode(input) : new Uint8Array(input);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecode(input: string) {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function signJwt(payload: Record<string, unknown>) {
  const secret = process.env.JWT_SECRET ?? "dev-zerobite-secret";
  const header = { alg: "HS256", typ: "JWT" };
  const body = { ...payload, iat: Math.floor(Date.now() / 1000) };
  const encoded = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(body))}`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(encoded));
  return `${encoded}.${b64url(signature)}`;
}

async function verifyJwt(token: string) {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, signatureB64] = parts;
  const secret = process.env.JWT_SECRET ?? "dev-zerobite-secret";
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const signedContent = `${headerB64}.${payloadB64}`;
  const isValid = await crypto.subtle.verify(
    "HMAC",
    key,
    b64urlDecode(signatureB64),
    new TextEncoder().encode(signedContent),
  );
  if (!isValid) return null;
  const payload = JSON.parse(new TextDecoder().decode(b64urlDecode(payloadB64)));
  return payload as { sub?: string; email?: string; type?: string; iat?: number };
}

async function requireAuth(req: Request) {
  const authHeader = req.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice("Bearer ".length);
  return verifyJwt(token);
}

http.route({
  path: "/auth/register",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const body = await req.json();
    const result: any = await ctx.runMutation(api.users.register, {
      name: body.name,
      email: body.email,
      password: body.password,
      type: body.type ?? "individual",
      income: body.income,
      dependents: body.dependents,
      employmentStatus: body.employmentStatus,
      address: body.address,
      eligibilityStatus: body.eligibilityStatus,
    });
    if (!result.ok || !result.user) return json(result, 400);

    const token = await signJwt({
      sub: result.user._id,
      email: result.user.email,
      type: result.user.type,
    });
    return json({ ...result, token });
  }),
});

http.route({
  path: "/auth/login",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const body = await req.json();
    const user: any = await ctx.runQuery(api.users.login, {
      email: body.email,
      password: body.password,
    });
    if (!user) return json({ message: "Invalid credentials" }, 401);
    const token = await signJwt({ sub: user._id, email: user.email, type: user.type });
    return json({ user, token });
  }),
});

http.route({
  path: "/eligibility/check",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const body = await req.json();
    const result = await ctx.runAction(api.eligibility.check, {
      income: body.income,
      dependents: body.dependents,
      employmentStatus: body.employment_status,
      address: body.address,
      claimHistory: body.claim_history,
    });
    return json(result);
  }),
});

http.route({
  path: "/providers/nearby",
  method: "GET",
  handler: httpAction(async (ctx, req) => {
    const url = new URL(req.url);
    const lat = Number(url.searchParams.get("lat"));
    const lng = Number(url.searchParams.get("lng"));
    const radiusKm = Number(url.searchParams.get("radiusKm") ?? "10");
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return json({ message: "lat and lng query params are required." }, 400);
    }
    const providers = await ctx.runQuery(api.providers.nearby, { lat, lng, radiusKm });
    return json(providers);
  }),
});

http.route({
  path: "/food/upload",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const identity = await requireAuth(req);
    if (!identity?.sub) return json({ message: "Unauthorized" }, 401);
    const body = await req.json();
    const tags: any = await ctx.runAction(api.ai.analyzeFoodImage, { imageUrl: body.imageUrl });
    const food = await ctx.runMutation(api.foods.addFood, {
      name: body.name ?? tags.name ?? "Untitled Food",
      restaurantName: body.restaurantName,
      imageUrl: body.imageUrl,
      lat: body.lat,
      lng: body.lng,
      cuisine: body.cuisine,
      description: body.description ?? tags.description,
      category: body.category ?? tags.category,
      allergens: body.allergens ?? tags.allergens,
      originalPrice: body.originalPrice ?? 0,
      discount: body.discount ?? 0,
      isFreeFood: body.isFreeFood ?? false,
      adminId: identity.sub as any,
    });
    return json({ food, aiTags: tags });
  }),
});

http.route({
  path: "/claim",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const identity = await requireAuth(req);
    if (!identity?.sub) return json({ message: "Unauthorized" }, 401);
    const body = await req.json();
    const claim = await ctx.runMutation(api.claims.claimFood, {
      userId: identity.sub as any,
      foodId: body.foodId,
    });
    return json(claim);
  }),
});

http.route({
  path: "/history",
  method: "GET",
  handler: httpAction(async (ctx, req) => {
    const identity = await requireAuth(req);
    if (!identity?.sub) return json({ message: "Unauthorized" }, 401);
    const history = await ctx.runQuery(api.claims.getHistory, { userId: identity.sub as any });
    return json(history);
  }),
});

http.route({
  path: "/chatbot",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const body = await req.json();
    const data = await ctx.runAction(api.ai.chatbot, { message: body.message });
    return json(data);
  }),
});

http.route({
  path: "/providers",
  method: "GET",
  handler: httpAction(async (ctx) => {
    const providers = await ctx.runQuery(api.providers.list, {});
    return json(providers);
  }),
});

export default http;

http.route({
  path: "/providers",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const identity = await requireAuth(req);
    if (!identity?.sub || identity.type !== "admin") return json({ message: "Unauthorized" }, 401);
    const body = await req.json();
    const provider = await ctx.runMutation(api.providers.create, {
      adminId: identity.sub as any,
      name: body.name,
      lat: body.lat,
      lng: body.lng,
    });
    return json(provider, 201);
  }),
});

http.route({
  path: "/providers",
  method: "PUT",
  handler: httpAction(async (ctx, req) => {
    const identity = await requireAuth(req);
    if (!identity?.sub || identity.type !== "admin") return json({ message: "Unauthorized" }, 401);
    const body = await req.json();
    const result = await ctx.runMutation(api.providers.update, {
      adminId: identity.sub as any,
      providerId: body.providerId,
      name: body.name,
      lat: body.lat,
      lng: body.lng,
    });
    return json(result);
  }),
});

http.route({
  path: "/providers",
  method: "DELETE",
  handler: httpAction(async (ctx, req) => {
    const identity = await requireAuth(req);
    if (!identity?.sub || identity.type !== "admin") return json({ message: "Unauthorized" }, 401);
    const body = await req.json();
    const result = await ctx.runMutation(api.providers.remove, {
      adminId: identity.sub as any,
      providerId: body.providerId,
    });
    return json(result);
  }),
});
