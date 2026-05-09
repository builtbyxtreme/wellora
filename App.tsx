import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { NavigationContainer, NavigationState } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useFCAFonts } from './src/theme/fonts';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import AppNavigator from './src/navigation/AppNavigator';
import { useAppStore } from './src/state/appStore';

const NAV_STATE_KEY = 'wellora_nav_state';

// ── Inner component: accesses ThemeContext + handles nav persistence ──────────
function AppContent() {
  const { isDark } = useTheme();
  const [isNavReady, setIsNavReady] = useState(false);
  const [initialNavState, setInitialNavState] = useState<NavigationState | undefined>(undefined);
  const routeNameRef = useRef<string | undefined>(undefined);

  // Restore persisted navigation state on mount
  useEffect(() => {
    const restoreState = async () => {
      try {
        const savedStateString = await AsyncStorage.getItem(NAV_STATE_KEY);
        if (savedStateString) {
          const savedState = JSON.parse(savedStateString) as NavigationState;
          setInitialNavState(savedState);
        }
      } catch (_) {
        // Ignore — start fresh if restore fails
      } finally {
        setIsNavReady(true);
      }
    };
    restoreState();
  }, []);

  // Persist state whenever navigation changes
  const onStateChange = useCallback((state: NavigationState | undefined) => {
    if (state) {
      AsyncStorage.setItem(NAV_STATE_KEY, JSON.stringify(state)).catch(() => {});
    }
  }, []);

  // Don't render NavigationContainer until state is ready — prevents flash
  if (!isNavReady) {
    return (
      <View style={styles.splash}>
        <Text style={styles.splashText}>Wellora</Text>
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <NavigationContainer
        initialState={initialNavState}
        onStateChange={onStateChange}
      >
        <AppNavigator />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

// ── Root component ────────────────────────────────────────────────────────────
export default function App() {
  const [fontsLoaded] = useFCAFonts();

  // Run side-effects on mount (trial check, token reset, streak calc)
  useEffect(() => {
    const store = useAppStore.getState() as any;
    if (store.checkTrialExpiry) store.checkTrialExpiry();
    if (store.resetDailyChatTokens) store.resetDailyChatTokens();
    if (store.calculateStreak) store.calculateStreak();
  }, []);

  // Show minimal splash while fonts load (no navigator yet)
  if (!fontsLoaded) {
    return (
      <View style={styles.splash}>
        <Text style={styles.splashText}>Wellora</Text>
      </View>
    );
  }

  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: '#0A0618',
    justifyContent: 'center',
    alignItems: 'center',
  },
  splashText: {
    color: '#04825F',
    fontSize: 48,
    fontWeight: 'bold',
    letterSpacing: 4,
    fontFamily: 'PlayfairDisplay',
  },
});
