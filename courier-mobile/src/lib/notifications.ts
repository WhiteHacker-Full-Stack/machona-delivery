import { Platform, Vibration } from 'react-native';

const ORDER_CHANNEL_ID = 'courier-order-updates';

let handlerConfigured = false;

const getNotificationsModule = async () => import('expo-notifications');

const ensureNotificationHandler = async () => {
  if (Platform.OS === 'web' || handlerConfigured) {
    return;
  }

  const Notifications = await getNotificationsModule();
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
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
      name: 'Courier order alerts',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 280, 100, 280, 100, 280],
      sound: 'default',
      lightColor: '#DC2626',
    });
  }
};

export const notifyCourierOrder = async (title: string, body: string) => {
  if (Platform.OS === 'web') {
    return;
  }

  await ensureNotificationHandler();
  const Notifications = await getNotificationsModule();
  Vibration.vibrate([0, 300, 120, 300]);

  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: 'default',
    },
    trigger: null,
  });
};
