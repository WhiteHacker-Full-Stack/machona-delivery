import { Platform } from 'react-native';

const ORDER_CHANNEL_ID = 'order-updates';

let handlerConfigured = false;

const getNotificationsModule = async () => import('expo-notifications');

const ensureNotificationHandler = async () => {
  if (Platform.OS === 'web' || handlerConfigured) {
    return;
  }

  const Notifications = await getNotificationsModule();
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
  handlerConfigured = true;
};

export const initializeNotifications = async () => {
  if (Platform.OS === 'web') {
    return;
  }

  await ensureNotificationHandler();
  const Notifications = await getNotificationsModule();
  const permissions = await Notifications.getPermissionsAsync();

  if (permissions.status !== 'granted') {
    await Notifications.requestPermissionsAsync();
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(ORDER_CHANNEL_ID, {
      name: 'Order updates',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 150, 100, 150],
      lightColor: '#2563EB',
    });
  }
};

export const notifyOrderUpdate = async (title: string, body: string) => {
  if (Platform.OS === 'web') {
    return;
  }

  await ensureNotificationHandler();
  const Notifications = await getNotificationsModule();
  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: false,
    },
    trigger: null,
  });
};
