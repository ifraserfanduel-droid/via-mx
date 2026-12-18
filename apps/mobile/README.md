# Via-MX mobile (Expo)

Native Expo app for Via-MX. Current slices: **auth** (Google + Apple → Supabase `signInWithIdToken`), **map + pins** (`react-native-maps`), **filter sheet**, **Places / Days / Visited** journal tabs, and **write mutations** (maps, lists, places, visited, itinerary) through Supabase RLS with validation in `@via-mx/shared/domain/atlas-mutations`.

## Setup

1. From the repo root: `npm install`
2. Copy `apps/mobile/.env.example` to `apps/mobile/.env` and fill in Supabase + Google values (same project as web).
3. **Google Sign-In requires a development build** (`expo-dev-client`), not Expo Go, because of `@react-native-google-signin/google-signin`.

```bash
npm run start -w @via-mx/mobile
```

For device builds, use [EAS Build](https://docs.expo.dev/build/introduction/) with the `expo-dev-client` profile.

## Supabase

Enable Google and Apple providers in the Supabase dashboard. Register **iOS** and **Android** OAuth clients in Google Cloud in addition to the web client, and add native client IDs to the Google provider settings per [Supabase native social auth](https://supabase.com/docs/guides/auth/social-login/auth-google?platform=react-native).

Apple: enable Sign in with Apple on the App ID `com.inactra.viamx` and configure the Apple provider in Supabase.

## Bundle IDs

- iOS: `com.inactra.viamx`
- Android: `com.inactra.viamx`