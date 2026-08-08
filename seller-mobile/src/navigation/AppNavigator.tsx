import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { useState } from 'react';
import { DefaultTheme, NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import { IncomingOrderOverlay } from '../components/IncomingOrderOverlay';
import { ResponsiveSidebar, SidebarItem } from '../components/ResponsiveSidebar';
import { palette } from '../constants/theme';
import { useSellerApp } from '../context/AppContext';
import { ApiRequestError } from '../services/api';
import { DashboardScreen } from '../screens/DashboardScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { OrdersScreen } from '../screens/OrdersScreen';
import { ProductEditorScreen } from '../screens/ProductEditorScreen';
import { ProductsScreen } from '../screens/ProductsScreen';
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
    incomingOrder,
    orderActionLoadingId,
    confirmOrder,
    rejectOrder,
  } = useSellerApp();
  const { t } = useTranslation();
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  const [currentRouteName, setCurrentRouteName] = useState<keyof RootStackParamList>(
    session ? 'Dashboard' : 'Login',
  );

  const sidebarItems: SidebarItem[] = [
    { key: 'dashboard', label: 'Dashboard', icon: '📊', route: 'Dashboard' },
    { key: 'new-orders', label: 'New Orders', icon: '🔔', route: 'Orders' },
    { key: 'active-orders', label: 'Active Orders', icon: '📋', route: 'Orders' },
    { key: 'products', label: 'Products', icon: '📦', route: 'Products', aliases: ['ProductEditor'] },
    { key: 'statistics', label: 'Statistics', icon: '📈', route: 'Stats' },
    { key: 'balance', label: 'Balance', icon: '💰', route: 'Dashboard' },
    { key: 'settings', label: 'Settings', icon: '⚙️', route: 'Dashboard' },
  ];

  const handleAccept = async () => {
    if (!incomingOrder) {
      return;
    }

    try {
      await confirmOrder(incomingOrder.id, 10);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        Alert.alert(t('common.appName'), t(`errors.${error.code}`));
        return;
      }

      Alert.alert(t('common.appName'), t('errors.UNKNOWN_ERROR'));
    }
  };

  const handleReject = async () => {
    if (!incomingOrder) {
      return;
    }

    try {
      await rejectOrder(incomingOrder.id);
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
          appName="Machona Shop"
          items={sidebarItems}
          currentRouteName={currentRouteName}
          onNavigate={(route) => navigationRef.navigate(route as never)}
          profile={{
            title: session.shop.name,
            subtitle: session.owner.phone,
            status: session.shop.isOnline ? 'Online' : 'Offline',
          }}
        />
      ) : null}
      <View style={styles.flex}>
        <NavigationContainer
          ref={navigationRef}
          theme={navigationTheme}
          onReady={() =>
            setCurrentRouteName(navigationRef.getCurrentRoute()?.name ?? (session ? 'Dashboard' : 'Login'))
          }
          onStateChange={() =>
            setCurrentRouteName(navigationRef.getCurrentRoute()?.name ?? (session ? 'Dashboard' : 'Login'))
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
                <Stack.Screen name="Orders" component={OrdersScreen} />
                <Stack.Screen name="Stats" component={StatsScreen} />
                <Stack.Screen name="Products" component={ProductsScreen} />
                <Stack.Screen name="ProductEditor" component={ProductEditorScreen} />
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
      {session && incomingOrder?.status === 'pending' ? (
        <IncomingOrderOverlay
          order={incomingOrder}
          loading={orderActionLoadingId === incomingOrder.id}
          onAccept={() => void handleAccept()}
          onReject={() => void handleReject()}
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
