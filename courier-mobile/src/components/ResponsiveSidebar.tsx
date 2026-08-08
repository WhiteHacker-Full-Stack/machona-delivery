import { useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { palette, radius, spacing } from '../constants/theme';

export type SidebarItem = {
  key: string;
  label: string;
  icon: string;
  route: string;
  aliases?: string[];
};

type Props = {
  appName: string;
  items: SidebarItem[];
  currentRouteName: string;
  onNavigate: (route: string) => void;
  profile: {
    title: string;
    subtitle: string;
    status: string;
  };
};

export const ResponsiveSidebar = ({
  appName,
  items,
  currentRouteName,
  onNavigate,
  profile,
}: Props) => {
  const { width } = useWindowDimensions();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isMobile = width <= 480;
  const isTablet = width > 480 && width <= 1024;
  const sidebarWidth = collapsed ? 64 : isTablet ? 200 : 240;

  const activeKey = useMemo(() => {
    const matched = items.find(
      (item) => item.route === currentRouteName || item.aliases?.includes(currentRouteName),
    );

    return matched?.key ?? items[0]?.key ?? '';
  }, [currentRouteName, items]);

  const handleNavigate = (route: string) => {
    setDrawerOpen(false);
    onNavigate(route);
  };

  const navContent = (
    <View
      style={[
        styles.sidebar,
        { width: sidebarWidth },
        isMobile ? styles.mobileDrawer : null,
      ]}
    >
      <View style={styles.topBlock}>
        <View style={styles.brandRow}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoBadgeText}>C</Text>
          </View>
          {!collapsed ? <Text style={styles.brandText}>{appName}</Text> : null}
        </View>
        {!isMobile ? (
          <Pressable onPress={() => setCollapsed((value) => !value)} style={styles.collapseButton}>
            <Text style={styles.collapseButtonText}>{collapsed ? '»' : '«'}</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.navList}>
        {items.map((item) => {
          const isActive = item.key === activeKey;

          return (
            <Pressable
              key={item.key}
              onPress={() => handleNavigate(item.route)}
              style={[styles.navItem, isActive ? styles.navItemActive : null]}
            >
              <Text style={styles.navIcon}>{item.icon}</Text>
              {!collapsed ? (
                <Text style={[styles.navLabel, isActive ? styles.navLabelActive : null]}>
                  {item.label}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{profile.title.slice(0, 1).toUpperCase()}</Text>
        </View>
        {!collapsed ? (
          <View style={styles.profileCopy}>
            <Text numberOfLines={1} style={styles.profileTitle}>
              {profile.title}
            </Text>
            <Text numberOfLines={1} style={styles.profileSubtitle}>
              {profile.subtitle}
            </Text>
            <Text style={styles.profileStatus}>{profile.status}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );

  return (
    <>
      {isMobile ? (
        <>
          <Pressable onPress={() => setDrawerOpen(true)} style={styles.hamburgerButton}>
            <Text style={styles.hamburgerText}>☰</Text>
          </Pressable>
          {drawerOpen ? (
            <View style={styles.drawerLayer} pointerEvents="box-none">
              <Pressable style={styles.drawerOverlay} onPress={() => setDrawerOpen(false)} />
              {navContent}
            </View>
          ) : null}
        </>
      ) : (
        navContent
      )}
    </>
  );
};

const styles = StyleSheet.create({
  sidebar: {
    backgroundColor: palette.surface,
    borderRightWidth: 1,
    borderRightColor: palette.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  mobileDrawer: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    zIndex: 30,
    shadowColor: palette.shadow,
    shadowOpacity: 0.24,
    shadowRadius: 20,
    shadowOffset: { width: 6, height: 0 },
    elevation: 12,
  },
  drawerLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 25,
  },
  drawerOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(63, 18, 18, 0.38)',
  },
  hamburgerButton: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    zIndex: 20,
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: palette.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: palette.border,
  },
  hamburgerText: {
    color: palette.text,
    fontSize: 22,
    fontWeight: '800',
  },
  topBlock: {
    gap: spacing.sm,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
  },
  logoBadge: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoBadgeText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
  },
  brandText: {
    flex: 1,
    color: palette.text,
    fontSize: 18,
    fontWeight: '800',
  },
  collapseButton: {
    alignSelf: 'flex-start',
    minWidth: 44,
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  collapseButtonText: {
    color: palette.primaryDark,
    fontSize: 18,
    fontWeight: '800',
  },
  navList: {
    flex: 1,
    gap: spacing.xs,
  },
  navItem: {
    minHeight: 48,
    borderRadius: 16,
    paddingHorizontal: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  navItemActive: {
    backgroundColor: palette.primarySoft,
  },
  navIcon: {
    fontSize: 18,
    width: 24,
    textAlign: 'center',
  },
  navLabel: {
    flex: 1,
    color: palette.textMuted,
    fontSize: 15,
    fontWeight: '700',
  },
  navLabelActive: {
    color: palette.primaryDark,
  },
  profileCard: {
    minHeight: 72,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceMuted,
    padding: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
  },
  profileCopy: {
    flex: 1,
    gap: 2,
  },
  profileTitle: {
    color: palette.text,
    fontSize: 14,
    fontWeight: '800',
  },
  profileSubtitle: {
    color: palette.textMuted,
    fontSize: 12,
  },
  profileStatus: {
    color: palette.primaryDark,
    fontSize: 12,
    fontWeight: '700',
  },
});
