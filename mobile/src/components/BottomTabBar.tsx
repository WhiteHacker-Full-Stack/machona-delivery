import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { palette } from '../constants/theme';

export type BottomTabItem = {
  key: string;
  label: string;
  icon: string;
  route: string;
  badge?: number;
};

type BottomTabBarProps = {
  items: BottomTabItem[];
  activeKey: string;
  onNavigate: (route: string) => void;
};

export const BottomTabBar = ({ items, activeKey, onNavigate }: BottomTabBarProps) => (
  <SafeAreaView edges={['bottom']} style={styles.safe}>
    <View style={styles.container}>
      {items.map((item) => {
        const active = item.key === activeKey;

        return (
          <Pressable key={item.key} onPress={() => onNavigate(item.route)} style={styles.tab}>
            <View style={styles.iconWrap}>
              <Text style={styles.icon}>{item.icon}</Text>
              {item.badge ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{item.badge}</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.label, active ? styles.labelActive : null]}>{item.label}</Text>
          </Pressable>
        );
      })}
    </View>
  </SafeAreaView>
);

const styles = StyleSheet.create({
  safe: {
    backgroundColor: palette.surface,
    borderTopWidth: 1,
    borderTopColor: palette.border,
  },
  container: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  iconWrap: {
    position: 'relative',
  },
  icon: {
    fontSize: 20,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: palette.textMuted,
  },
  labelActive: {
    color: palette.primary,
    fontWeight: '800',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: palette.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '800',
  },
});
