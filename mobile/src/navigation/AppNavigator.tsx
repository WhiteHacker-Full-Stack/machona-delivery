import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useState } from 'react';
import { NavigationContainer, DefaultTheme, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import { BottomTabBar, BottomTabItem } from '../components/BottomTabBar';
import { ResponsiveSidebar, SidebarItem } from '../components/ResponsiveSidebar';
import { palette } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { useBreakpoint } from '../lib/responsive';
import { AddressScreen } from '../screens/AddressScreen';
import { AddressesScreen } from '../screens/AddressesScreen';
import { CartScreen } from '../screens/CartScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { OrderHistoryScreen } from '../screens/OrderHistoryScreen';
import { OrderTrackingScreen } from '../screens/OrderTrackingScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { ShopDetailsScreen } from '../screens/ShopDetailsScreen';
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
  const { session, isBootstrapping, cartItems } = useAppContext();
  const { t } = useTranslation();
  const { isMobile } = useBreakpoint();
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  const [currentRouteName, setCurrentRouteName] = useState<keyof RootStackParamList>(
    session ? 'Home' : 'Login',
  );

  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const navEntries: Array<{ key: string; label: string; icon: string; route: keyof RootStackParamList; aliases?: string[]; badge?: number }> = [
    { key: 'home', label: t('home.nearbyShops'), icon: '🏠', route: 'Home', aliases: ['ShopDetails'] },
    { key: 'history', label: t('common.history'), icon: '📦', route: 'OrderHistory', aliases: ['OrderTracking'] },
    { key: 'cart', label: t('cart.title'), icon: '🛒', route: 'Cart', badge: cartCount },
    { key: 'profile', label: t('common.profile'), icon: '👤', route: 'Profile', aliases: ['Addresses'] },
  ];

  const sidebarItems: SidebarItem[] = navEntries.map((entry) => ({
    key: entry.key,
    label: entry.label,
    icon: entry.icon,
    route: entry.route,
    aliases: entry.aliases,
  }));

  const tabItems: BottomTabItem[] = navEntries.map((entry) => ({
    key: entry.key,
    label: entry.label,
    icon: entry.icon,
    route: entry.route,
    badge: entry.badge,
  }));

  const activeKey =
    navEntries.find(
      (entry) => entry.route === currentRouteName || entry.aliases?.includes(currentRouteName),
    )?.key ?? navEntries[0].key;

  if (isBootstrapping) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={palette.primary} />
      </View>
    );
  }

  return (
    <View style={styles.appFrame}>
      {session && !isMobile ? (
        <ResponsiveSidebar
          appName="Machona"
          items={sidebarItems}
          currentRouteName={currentRouteName}
          onNavigate={(route) => navigationRef.navigate(route as never)}
          profile={{
            title: `${session.user.firstName} ${session.user.lastName}`.trim(),
            subtitle: session.user.phone,
            status: 'Customer',
          }}
        />
      ) : null}
      <View style={styles.navPane}>
        <View style={styles.stackArea}>
          <NavigationContainer
            ref={navigationRef}
            theme={navigationTheme}
            onReady={() => setCurrentRouteName(navigationRef.getCurrentRoute()?.name ?? (session ? 'Home' : 'Login'))}
            onStateChange={() =>
              setCurrentRouteName(navigationRef.getCurrentRoute()?.name ?? (session ? 'Home' : 'Login'))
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
                  <Stack.Screen name="Home" component={HomeScreen} />
                  <Stack.Screen name="ShopDetails" component={ShopDetailsScreen} />
                  <Stack.Screen name="Cart" component={CartScreen} />
                  <Stack.Screen name="Profile" component={ProfileScreen} />
                  <Stack.Screen name="Addresses" component={AddressesScreen} />
                  <Stack.Screen name="OrderHistory" component={OrderHistoryScreen} />
                  <Stack.Screen name="OrderTracking" component={OrderTrackingScreen} />
                </>
              ) : (
                <>
                  <Stack.Screen name="Login" component={LoginScreen} />
                  <Stack.Screen name="Register" component={RegisterScreen} />
                  <Stack.Screen name="Address" component={AddressScreen} />
                </>
              )}
            </Stack.Navigator>
          </NavigationContainer>
        </View>
        {session && isMobile ? (
          <BottomTabBar
            items={tabItems}
            activeKey={activeKey}
            onNavigate={(route) => navigationRef.navigate(route as never)}
          />
        ) : null}
      </View>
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
  appFrame: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: palette.background,
  },
  navPane: {
    flex: 1,
  },
  stackArea: {
    flex: 1,
  },
});
