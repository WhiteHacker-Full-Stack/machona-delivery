import { Platform, Vibration } from 'react-native';

const ORDER_CHANNEL_ID = 'seller-order-updates';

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
      name: 'Seller order alerts',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 120, 250, 120, 250],
      sound: 'default',
      lightColor: '#16A34A',
    });
  }
};

export const requestNotificationPermissions = async () => {
  if (Platform.OS === 'web') {
    return { status: 'granted' as const };
  }

  await ensureNotificationHandler();
  const Notifications = await getNotificationsModule();
  const permissions = await Notifications.getPermissionsAsync();

  if (permissions.status === 'granted') {
    return permissions;
  }

  return Notifications.requestPermissionsAsync();
};

export const notifyIncomingOrder = async (title: string, body: string) => {
  if (Platform.OS === 'web') {
    return;
  }

  await ensureNotificationHandler();
  const Notifications = await getNotificationsModule();
  Vibration.vibrate([0, 320, 120, 320]);

  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: 'default',
    },
    trigger: null,
  });
};
