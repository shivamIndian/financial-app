import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function registerForPushNotificationsAsync(): Promise<{
  granted: boolean;
  expoPushToken: string | null;
  note: string;
}> {
  if (Platform.OS === 'web') {
    return {
      granted: false,
      expoPushToken: null,
      note: 'Web browser uses in-app notification logs. Native iOS/Android builds support Expo Push.',
    };
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    return {
      granted: false,
      expoPushToken: null,
      note: 'Notification permission was denied on this device.',
    };
  }

  try {
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) {
      return {
        granted: true,
        expoPushToken: null,
        note: 'Local notifications enabled. Add EAS projectId for remote Expo Push tokens.',
      };
    }
    const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
    return {
      granted: true,
      expoPushToken: tokenData.data,
      note: 'Push notifications configured via Expo.',
    };
  } catch {
    return {
      granted: true,
      expoPushToken: null,
      note: 'Local notifications enabled (remote push token requires physical device + EAS projectId).',
    };
  }
}

export async function scheduleLocalReminderNotification(title: string, body: string) {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: null,
    });
  } catch {
    // Ignore on unsupported simulators
  }
}
