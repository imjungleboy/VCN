# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Verified Creator Network (VCN) — an Expo Router app targeting iOS, Android, and web from a single TypeScript codebase. Backend is Supabase (PostgreSQL + Auth).

## Commands

```bash
# Start dev server
npx expo start

# Start web only
npx expo start --web

# TypeScript check
npx tsc --noEmit

# Build native (requires Xcode / Android Studio)
npx expo run:ios
npx expo run:android
```

## Architecture

- **Routing:** Expo Router file-based. Two route groups: `(auth)` (unauthenticated) and `(tabs)` (authenticated). Root `app/_layout.tsx` is the auth guard — it reads Supabase session state and calls `router.replace` to redirect between groups.
- **Auth:** Supabase-managed PKCE OAuth via `lib/auth.ts` → `signInWithX()`. Uses `expo-web-browser` to open the X consent page and `supabase.auth.exchangeCodeForSession()` to complete the exchange in `app/(auth)/callback.tsx`.
- **Styling:** NativeWind v4 (Tailwind for React Native). Custom brand colors are in `tailwind.config.js` and `constants/theme.ts`. Font family names come from `@expo-google-fonts/*` packages.
- **Session storage:** `expo-secure-store` on native, `localStorage` on web (Supabase default). Session testing on native requires a development build (`npx expo run:ios`), not Expo Go.
- **Database:** Supabase PostgreSQL. Schema migrations live in `supabase/migrations/` as reference SQL — run them manually in the Supabase SQL editor (no migration runner in this phase). Row Level Security is enabled on all tables — always write policies when creating tables.

## Brand Tokens

- Obsidian Black `#0B0C10` — backgrounds
- Champagne Gold `#D4AF37` — CTAs, verified states
- Sage Green `#8A9A86` — success / secondary
- Frost White `#F8F9FA` — typography
- Error Red `#CF6679` — error states
- Fonts: Playfair Display SemiBold (headers), Inter Regular / Light (body)
