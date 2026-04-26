# ZeroBite - Food Redistribution Platform

Production-ready mobile + backend system for food redistribution with AI-assisted tagging and eligibility checks.

## Project Structure

- `src/` - React Native (Expo) mobile app (TypeScript)
- `convex/` - Convex backend functions + HTTP API routes
- `ai-module/` - Optional standalone Python FastAPI AI service
- `.env.example` - Sample runtime configuration

## Implemented Features

- JWT-style auth endpoints (`/auth/register`, `/auth/login`) via Convex HTTP API
- Smart eligibility scoring (`/eligibility/check`) with rule-based logic
- Nearby provider lookup (`/providers/nearby`) with distance filtering
- AI auto-tagging for food image upload (`/food/upload` + Gemini Vision action)
- Claim flow with QR code payload generation (`/claim`)
- Claim history retrieval (`/history`)
- Mobile screens: register/login, eligibility, home deals, map providers, history, profile, AI chatbot

## Setup Instructions

### 1) Install dependencies

```bash
npm install
```

### 2) Configure environment

Copy:

```bash
cp .env.example .env
```

Set:

- `EXPO_PUBLIC_CONVEX_URL`
- `GEMINI_API_KEY` (required for real AI responses)
- `JWT_SECRET`
- `GOOGLE_MAPS_API_KEY` (optional for future native maps key wiring)

### 3) Start backend (Convex)

```bash
npm run convex
```

### 4) Start mobile app

```bash
npm start
```

## Optional AI Module (Python FastAPI)

If you want a separate AI microservice:

```bash
cd ai-module
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8001
```

Health check:

```bash
curl http://127.0.0.1:8001/health
```

## API Testing Examples (curl / Postman-ready)

> Replace `CONVEX_HTTP_URL` with your Convex deployment URL (e.g. `https://<deployment>.convex.site`)

### Register

```bash
curl -X POST "$CONVEX_HTTP_URL/auth/register" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Alya Rahma",
    "email": "alya@example.com",
    "password": "StrongPass123!",
    "type": "individual",
    "income": 2400000,
    "dependents": 3,
    "employmentStatus": "part-time",
    "location": { "lat": -6.2, "lng": 106.8 },
    "eligibilityStatus": "Eligible"
  }'
```

### Login

```bash
curl -X POST "$CONVEX_HTTP_URL/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"alya@example.com","password":"StrongPass123!"}'
```

Save token:

```bash
TOKEN="PASTE_JWT_TOKEN_HERE"
```

### Eligibility Check

```bash
curl -X POST "$CONVEX_HTTP_URL/eligibility/check" \
  -H "Content-Type: application/json" \
  -d '{
    "income": 2400000,
    "dependents": 3,
    "employment_status": "part-time",
    "location": { "lat": -6.2, "lng": 106.8 },
    "claim_history": 1
  }'
```

### Nearby Providers

```bash
curl "$CONVEX_HTTP_URL/providers/nearby?lat=-6.2&lng=106.8&radiusKm=10"
```

### Food Upload + AI Auto-tag

```bash
curl -X POST "$CONVEX_HTTP_URL/food/upload" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Donasi Roti",
    "restaurantName": "ZeroBite Bakery",
    "imageUrl": "https://images.unsplash.com/photo-1509440159596-0249088772ff",
    "lat": -6.2,
    "lng": 106.8,
    "cuisine": "indonesian",
    "discount": 80,
    "isFreeFood": true
  }'
```

### Claim

```bash
curl -X POST "$CONVEX_HTTP_URL/claim" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"foodId":"REPLACE_FOOD_ID"}'
```

### History

```bash
curl "$CONVEX_HTTP_URL/history" \
  -H "Authorization: Bearer $TOKEN"
```

### Chatbot

```bash
curl -X POST "$CONVEX_HTTP_URL/chatbot" \
  -H "Content-Type: application/json" \
  -d '{"message":"How can I claim food in ZeroBite?"}'
```

### Provider CRUD (Admin)

Create:

```bash
curl -X POST "$CONVEX_HTTP_URL/providers" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"ZeroBite Point Sudirman","lat":-6.2088,"lng":106.8456}'
```

Update:

```bash
curl -X PUT "$CONVEX_HTTP_URL/providers" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"providerId":"REPLACE_PROVIDER_ID","name":"ZeroBite Point SCBD"}'
```

Delete:

```bash
curl -X DELETE "$CONVEX_HTTP_URL/providers" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"providerId":"REPLACE_PROVIDER_ID"}'
```
# MAD-FINAL
# ZeroWaste-Application
