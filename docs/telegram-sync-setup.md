# Finansi Telegram and fast sync

Mobile 1.7.0 / Obsidian plugin 0.3.0. No bot token or provider secret belongs in this repository.

## One-time owner setup

1. Create a bot with the official @BotFather. In its Login Widget settings use OpenID Connect login.
2. Register callback `https://vcmlpbhkdjnxifmwgesf.supabase.co/auth/v1/callback`.
3. In Supabase Auth Providers create OIDC provider `custom:telegram`, issuer `https://oauth.telegram.org`, scopes `openid, profile`, email optional. Enter BotFather Client ID and Client Secret directly in Supabase; do not put them into frontend files, messages, or screenshots.
4. Allow manual identity linking so an existing signed-in account can add Telegram without creating a separate empty account. Keep email confirmation and existing sign-in available.
5. Auth Redirect URLs must include `https://hanrousss.github.io/moi-financi/auth.html**` for one-time device handoff callbacks.
6. Existing user: click "Подключить Telegram к этому аккаунту" while still signed in. Authorize Telegram and return to the original app. New users can use "Войти через Telegram".

## Server

Schema and Edge handler sources are distributed with the Obsidian plugin source under `cloud/`. `finansi-auth-handoff` uses the project's built-in server environment and authenticates polling with a random capability. Gateway JWT verification is disabled for this login endpoint because users are not yet signed in; the handler validates origin, body size, expiry, private polling secret and request rate. Financial APIs remain authenticated with RLS.

`finansi_states` stores compact format 2, `finansi_changes` retains the last 100 revisions, `finansi_signals` is the only Realtime publication used by the app. Images are private immutable content-addressed objects. The client verifies downloaded image hashes. A format-1 copy is retained before first migration; all updated clients must be deployed before pairing or editing on old builds.

## Verification

Run `node build-bundle.cjs` and `node --test`. A separate plugin suite checks two-device round trips, offline retries, stale revisions, image deduplication and login linking. Real Telegram authorization requires the owner's bot configuration and confirmation. Do not claim it verified from unit tests alone.
