import 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import './src/i18n';
import { CourierAppProvider } from './src/context/AppContext';
import { initializeNotifications } from './src/lib/notifications';
import { AppNavigator } from './src/navigation/AppNavigator';

export default function App() {
  useEffect(() => {
    if (Platform.OS !== 'web') {
      void initializeNotifications();
    }
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <CourierAppProvider>
          <StatusBar style="light" />
          <AppNavigator />
        </CourierAppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
