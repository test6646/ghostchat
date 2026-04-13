# GhostChat - Secure Anonymous Temporary Chat

## Overview

pnpm workspace monorepo with an Expo mobile app for secure, anonymous, temporary messaging.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Mobile**: Expo (React Native) with expo-router
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## App Features

- **Key-based Connection**: Generate/enter 16-character secret keys with configurable expiry (1h, 24h, 48h, 72h)
- **Encrypted Chat**: Text, URL, location, image sharing with on-device encryption
- **Walkie-Talkie**: Push-to-talk audio interface with Over/Hold/End controls
- **Reminders**: Schedule reminder messages with configurable delay
- **Auto-expiry**: Sessions automatically expire after selected duration
- **Dark Theme**: Premium "Secret Agent" UI with #0F0E0E background and #AD9A72 gold accent

## App Structure

- `artifacts/mobile/` - Expo mobile app
  - `app/index.tsx` - Home screen with Generate/Enter key options
  - `app/generate-key.tsx` - Key generation with expiry selection
  - `app/enter-key.tsx` - Key entry screen
  - `app/chat.tsx` - Encrypted chat screen with message input
  - `app/walkie-talkie.tsx` - Push-to-talk audio interface
  - `components/` - Reusable UI components
  - `context/ChatContext.tsx` - Chat state management
  - `utils/crypto.ts` - Key generation and encryption utilities
  - `types/chat.ts` - TypeScript type definitions

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
