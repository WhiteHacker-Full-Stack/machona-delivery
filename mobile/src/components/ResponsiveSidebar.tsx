import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { palette, radius, spacing } from '../constants/theme';
import { useBreakpoint } from '../lib/responsive';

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
  const { isTablet, isDesktop } = useBreakpoint();
  const [collapsed, setCollapsed] = useState(false);
  const sidebarWidth = collapsed ? 76 : isTablet ? 208 : 248;
  const expanded = !collapsed;

  const activeKey = useMemo(() => {
    const matched = items.find(
      (item) => item.route === currentRouteName || item.aliases?.includes(currentRouteName),
    );

    return matched?.key ?? items[0]?.key ?? '';
  }, [currentRouteName, items]);

  return (
    <View style={[styles.sidebar, { width: sidebarWidth }]}>
      <View style={styles.topBlock}>
        <View style={[styles.brandRow, !expanded ? styles.brandRowCollapsed : null]}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoBadgeText}>M</Text>
          </View>
          {expanded ? <Text style={styles.brandText}>{appName}</Text> : null}
        </View>
        {isDesktop ? (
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
              onPress={() => onNavigate(item.route)}
              style={[
                styles.navItem,
                !expanded ? styles.navItemCollapsed : null,
                isActive ? styles.navItemActive : null,
              ]}
            >
              <Text style={styles.navIcon}>{item.icon}</Text>
              {expanded ? (
                <Text style={[styles.navLabel, isActive ? styles.navLabelActive : null]}>
                  {item.label}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.profileCard, !expanded ? styles.profileCardCollapsed : null]}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{profile.title.slice(0, 1).toUpperCase()}</Text>
        </View>
        {expanded ? (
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
};

const styles = StyleSheet.create({
  sidebar: {
    backgroundColor: palette.surface,
    borderRightWidth: 1,
    borderRightColor: palette.border,
    padding: spacing.md,
    gap: spacing.md,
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
  brandRowCollapsed: {
    justifyContent: 'center',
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
    color: palette.primary,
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
  navItemCollapsed: {
    justifyContent: 'center',
    paddingHorizontal: 0,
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
  profileCardCollapsed: {
    justifyContent: 'center',
    paddingHorizontal: 0,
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
