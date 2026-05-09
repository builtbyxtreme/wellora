import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';

import HomeScreen from '../screens/home/HomeScreen';
import NutritionTrackerScreen from '../screens/nutrition/NutritionTrackerScreen';
import CommunityScreen from '../screens/community/CommunityScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';
import MealSidebar from '../components/MealSidebar';

import { useTheme } from '../theme/useTheme';
import { rs, rf, FONT, ICON, TAB_BAR_HEIGHT } from '../utils/responsive';

const Tab = createBottomTabNavigator();

const DummyScreen = () => null;

const TAB_ICONS: Record<string, { active: keyof typeof Ionicons.glyphMap; inactive: keyof typeof Ionicons.glyphMap }> = {
  Home:      { active: 'home',        inactive: 'home-outline' },
  Meals:     { active: 'restaurant',  inactive: 'restaurant-outline' },
  Nutrition: { active: 'leaf',        inactive: 'leaf-outline' },
  Community: { active: 'people',      inactive: 'people-outline' },
  Profile:   { active: 'person',      inactive: 'person-outline' },
};

function GlassTabBar({ state, descriptors, navigation }: any) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const activeColor   = colors.primary;
  const inactiveColor = colors.textSecondary;

  return (
    <>
      <View style={[styles.barWrapper, { height: TAB_BAR_HEIGHT + insets.bottom, paddingBottom: insets.bottom }]}>
        {/* Glass blur base */}
        <BlurView
          intensity={isDark ? 80 : 55}
          tint={isDark ? 'dark' : 'light'}
          style={StyleSheet.absoluteFillObject}
        />

        {/* Frosted tint overlay */}
        <View style={[
          StyleSheet.absoluteFillObject,
          {
            backgroundColor: colors.glass,
            borderTopWidth: 1,
            borderTopColor: colors.border,
          },
        ]} />

        {/* Shimmer accent line at top */}
        <View style={[
          styles.shimmerLine,
          {
            backgroundColor: `${colors.primary}40`,
          },
        ]} />

        {/* Tab items */}
        <View style={styles.tabRow}>
          {state.routes.map((route: any, index: number) => {
            const isFocused = state.index === index;
            const iconConfig = TAB_ICONS[route.name] ?? { active: 'ellipse', inactive: 'ellipse-outline' };

            const onPress = () => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

              if (route.name === 'Meals') {
                setSidebarOpen(true);
                return;
              }

              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });

              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            };

            return (
              <TouchableOpacity
                key={route.key}
                onPress={onPress}
                activeOpacity={0.7}
                style={styles.tabItem}
              >
                {/* Active glow pill */}
                {isFocused && (
                  <View style={[
                    styles.activePill,
                    {
                      backgroundColor: `${colors.primary}18`,
                    },
                  ]} />
                )}

                <Ionicons
                  name={isFocused ? iconConfig.active : iconConfig.inactive}
                  size={ICON.md}
                  color={isFocused ? activeColor : inactiveColor}
                />

                <Text style={[
                  styles.tabLabel,
                  { color: isFocused ? activeColor : inactiveColor },
                ]}>
                  {route.name}
                </Text>

                {/* Active indicator dot */}
                {isFocused && (
                  <View style={[styles.activeDot, { backgroundColor: activeColor }]} />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <MealSidebar isVisible={sidebarOpen} onClose={() => setSidebarOpen(false)} />
    </>
  );
}

export default function BottomTabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{ 
        headerShown: false,
        animation: 'fade',
        animationDuration: 200,
      }}
      tabBar={(props) => <GlassTabBar {...props} />}
    >
      <Tab.Screen name="Home"      component={HomeScreen} />
      <Tab.Screen name="Meals"     component={DummyScreen} />
      <Tab.Screen name="Nutrition" component={NutritionTrackerScreen} />
      <Tab.Screen name="Community" component={CommunityScreen} />
      <Tab.Screen name="Profile"   component={ProfileScreen} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  barWrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  shimmerLine: {
    position: 'absolute',
    top: 0,
    left: rs(20),
    right: rs(20),
    height: 1,
    borderRadius: 1,
  },
  tabRow: {
    flexDirection: 'row',
    height: TAB_BAR_HEIGHT,
    alignItems: 'center',
    paddingHorizontal: rs(8),
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: rs(8),
  },
  activePill: {
    position: 'absolute',
    top: rs(6),
    left: rs(8),
    right: rs(8),
    bottom: rs(6),
    borderRadius: rs(16),
  },
  tabLabel: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: FONT.xs,
    marginTop: rs(3),
  },
  activeDot: {
    width: rs(4),
    height: rs(4),
    borderRadius: rs(2),
    marginTop: rs(2),
  },
});
