# GhostChat - Secure Anonymous Temporary Chat

## Overview

pnpm workspace monorepo with an Expo mobile app for secure, anonymous, temporary messaging backed by a real PostgreSQL database.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Mobile**: Expo (React Native) with expo-router
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec → `@workspace/api-client-react`)
- **Build**: esbuild (CJS bundle)

## App Features

- **Anonymous Identity**: First-launch onboarding to set agent codename + avatar color (no email/phone)
- **Key-based Sessions**: Server generates 16-character secret keys; configurable expiry (1h, 24h, 48h, 72h)
- **Encrypted Chat**: Client-side encryption (btoa/atob) for text, URL, location, and image messages
- **Real-time Polling**: Messages poll every 3s, chat list polls every 5s
- **Message Alignment**: Own messages on RIGHT (gold), received on LEFT (dark card)
- **WhatsApp-style UI**: Bottom tab navigation (Chats, Keys, Profile), chat list with preview/time
- **Dark Theme**: Premium "Secret Agent" UI — #0F0E0E background, #AD9A72 gold accent
- **Auto-expiry**: Sessions automatically expire after selected duration

## Navigation Structure

```
app/
  _layout.tsx         # Root Stack with AppProvider + QueryClient
  index.tsx           # Redirects to /(tabs)/chats OR /onboarding
  onboarding.tsx      # First-time codename + color setup
  (tabs)/
    _layout.tsx       # Bottom tab bar (Chats | Keys | Profile)
    chats.tsx         # WhatsApp-style session list (polls /sessions API)
    keys.tsx          # Generate Key + Enter Key + Join flow
    profile.tsx       # Edit codename, color
  chat/
    [sessionId].tsx   # Full-screen chat, polls /messages API, encrypted
```

## Database Schema

- **profiles** — `device_id` (PK), `code_name`, `avatar_color`, timestamps
- **sessions** — `id` (PK), `key` (unique, server-generated), `created_by_device`, `expires_at` (unix ms), timestamps
- **session_participants** — `session_id` + `device_id` (composite PK), `display_name`, timestamps
- **messages** — `id` (PK), `session_id`, `sender_device_id`, `content` (encrypted), `type`, `metadata` (jsonb), timestamps

## API Routes

- `POST /api/profiles` — Upsert profile
- `GET  /api/profiles/:deviceId` — Get profile
- `POST /api/sessions` — Create session (server generates key)
- `GET  /api/sessions?deviceId=` — List sessions for device
- `GET  /api/sessions/by-key/:key` — Validate a key (used before joining)
- `GET  /api/sessions/:id` — Get session details
- `POST /api/sessions/:id/participants` — Join a session
- `GET  /api/sessions/:id/messages` — List messages
- `POST /api/sessions/:id/messages` — Send message

## Services & Context

- `artifacts/mobile/services/api.ts` — Direct fetch-based API client (no generated hooks in mobile)
- `artifacts/mobile/context/AppContext.tsx` — Device ID (AsyncStorage) + profile management
- `artifacts/mobile/utils/crypto.ts` — Encryption, expiry, color, time formatting helpers
- `artifacts/mobile/constants/colors.ts` — Design tokens (dark theme only)
- `artifacts/mobile/hooks/useColors.ts` — Returns active palette

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks/Zod from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally
