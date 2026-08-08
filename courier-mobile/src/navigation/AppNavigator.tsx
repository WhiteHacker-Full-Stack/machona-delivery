import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { useState } from 'react';
import { DefaultTheme, NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import { IncomingOrderOverlay } from '../components/IncomingOrderOverlay';
import { ResponsiveSidebar, SidebarItem } from '../components/ResponsiveSidebar';
import { palette } from '../constants/theme';
import { useCourierApp } from '../context/AppContext';
import { ApiRequestError } from '../services/api';
import { ActiveOrderScreen } from '../screens/ActiveOrderScreen';
import { BalanceHistoryScreen } from '../screens/BalanceHistoryScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { HistoryScreen } from '../screens/HistoryScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { MapScreen } from '../screens/MapScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { StatsScreen } from '../screens/StatsScreen';
import { RootStackParamList } from '../types';

const Stack = createNativeStackNavigator<RootStackParamList>();

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: palette.background,
    card: palette.surface,
    primary: palette.primary,
    text: palette.text,
    border: 'transparent',
  },
};

export const AppNavigator = () => {
  const {
    session,
    isBootstrapping,
    incomingOffer,
    orderActionLoadingId,
    acceptOrder,
    skipOrder,
  } = useCourierApp();
  const { t } = useTranslation();
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  const [currentRouteName, setCurrentRouteName] = useState<keyof RootStackParamList>(
    session ? 'Map' : 'Login',
  );

  const sidebarItems: SidebarItem[] = [
    { key: 'map', label: 'Map', icon: '🗺️', route: 'Map' },
    { key: 'incoming-orders', label: 'Incoming Orders', icon: '🔔', route: 'Map' },
    { key: 'active-delivery', label: 'Active Delivery', icon: '🚚', route: 'ActiveOrder' },
    { key: 'history', label: 'Delivery History', icon: '📋', route: 'History' },
    { key: 'balance', label: 'Balance', icon: '💰', route: 'BalanceHistory' },
    { key: 'profile', label: 'Profile', icon: '👤', route: 'Dashboard' },
    { key: 'settings', label: 'Settings', icon: '⚙️', route: 'Dashboard' },
  ];

  const handleAccept = async () => {
    if (!incomingOffer) {
      return;
    }

    try {
      await acceptOrder(incomingOffer.id);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        Alert.alert(t('common.appName'), t(`errors.${error.code}`));
        return;
      }

      Alert.alert(t('common.appName'), t('errors.UNKNOWN_ERROR'));
    }
  };

  const handleSkip = async () => {
    if (!incomingOffer) {
      return;
    }

    try {
      await skipOrder(incomingOffer.id);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        Alert.alert(t('common.appName'), t(`errors.${error.code}`));
        return;
      }

      Alert.alert(t('common.appName'), t('errors.UNKNOWN_ERROR'));
    }
  };

  if (isBootstrapping) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={palette.primary} />
      </View>
    );
  }

  return (
    <View style={styles.frame}>
      {session ? (
        <ResponsiveSidebar
          appName="Machona Courier"
          items={sidebarItems}
          currentRouteName={currentRouteName}
          onNavigate={(route) => navigationRef.navigate(route as never)}
          profile={{
            title: `${session.courier.firstName} ${session.courier.lastName}`.trim(),
            subtitle: session.courier.phone,
            status: session.courier.isOnline ? 'Online' : 'Offline',
          }}
        />
      ) : null}
      <View style={styles.flex}>
        <NavigationContainer
          ref={navigationRef}
          theme={navigationTheme}
          onReady={() => setCurrentRouteName(navigationRef.getCurrentRoute()?.name ?? (session ? 'Map' : 'Login'))}
          onStateChange={() =>
            setCurrentRouteName(navigationRef.getCurrentRoute()?.name ?? (session ? 'Map' : 'Login'))
          }
        >
          <Stack.Navigator
            screenOptions={{
              headerShown: false,
              animation: 'slide_from_right',
            }}
          >
            {session ? (
              <>
                <Stack.Screen name="Dashboard" component={DashboardScreen} />
                <Stack.Screen name="Map" component={MapScreen} />
                <Stack.Screen name="ActiveOrder" component={ActiveOrderScreen} />
                <Stack.Screen name="History" component={HistoryScreen} />
                <Stack.Screen name="Stats" component={StatsScreen} />
                <Stack.Screen name="BalanceHistory" component={BalanceHistoryScreen} />
              </>
            ) : (
              <>
                <Stack.Screen name="Login" component={LoginScreen} />
                <Stack.Screen name="Register" component={RegisterScreen} />
              </>
            )}
          </Stack.Navigator>
        </NavigationContainer>
      </View>
      {session && incomingOffer ? (
        <IncomingOrderOverlay
          offer={incomingOffer}
          loading={orderActionLoadingId === incomingOffer.id}
          onAccept={() => void handleAccept()}
          onSkip={() => void handleSkip()}
          onTimeout={() => void handleSkip()}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.background,
  },
  flex: {
    flex: 1,
  },
  frame: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: palette.background,
  },
});
