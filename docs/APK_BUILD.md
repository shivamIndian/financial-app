# Building the Android APK & Configuring Push Notifications

## 1. Expo EAS Android APK Build

The mobile workspace includes `apps/mobile/eas.json` with a `preview` profile configured to output an installable Android `.apk`.

### Steps

1. Install EAS CLI globally:
   ```bash
   npm install -g eas-cli
   ```
2. Authenticate with Expo:
   ```bash
   eas login
   ```
3. Configure your EAS project inside `apps/mobile`:
   ```bash
   cd apps/mobile
   eas build:configure
   ```
4. Set your production/staging backend API URL in `apps/mobile/.env` or EAS Secrets (`EXPO_PUBLIC_API_URL=https://your-api.example.com/api/v1`).
5. Build the Android APK:
   ```bash
   eas build -p android --profile preview
   ```
6. Download the `.apk` from the EAS build link and install it on an Android device or emulator.

---

## 2. Configuring Real Push Notifications (Expo Notifications)

In-app alerts and local device notifications (`scheduleLocalReminderNotification`) work out of the box on Android/iOS builds. To enable remote push notifications:

1. Run `eas build:configure` so `app.json` contains `expo.extra.eas.projectId`.
2. For Android FCM v1, upload your Firebase `google-services.json` / FCM server key in the Expo Dashboard under **Credentials**.
3. On launch or from **Settings -> Sync Device Push Permission**, the app calls `Notifications.getExpoPushTokenAsync({ projectId })` and stores the token via `PATCH /api/v1/notifications/preferences`.
4. The backend stores per-category toggles (`budgetLimitsEnabled`, `savingsMilestonesEnabled`, `monthlySummaryEnabled`, `remindersEnabled`) and alert logs in PostgreSQL.
