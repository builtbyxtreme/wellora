import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, CommonActions } from '@react-navigation/native';
import { supabase, getUserProfile } from '../../lib/supabase';
import { useAppStore } from '../../state/appStore';

export default function SplashScreen() {
  const navigation = useNavigation<any>();
  const setUser = useAppStore((state) => state.setUser);

  // Animation values
  const logoScale = useRef(new Animated.Value(0.4)).current;
  const titleAnimY = useRef(new Animated.Value(30)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const taglineAnimY = useRef(new Animated.Value(30)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Start animations
    Animated.parallel([
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 5,
        tension: 40,
        useNativeDriver: true,
      }),
      Animated.timing(titleAnimY, {
        toValue: 0,
        duration: 800,
        delay: 200,
        useNativeDriver: true,
      }),
      Animated.timing(titleOpacity, {
        toValue: 1,
        duration: 800,
        delay: 200,
        useNativeDriver: true,
      }),
      Animated.timing(taglineAnimY, {
        toValue: 0,
        duration: 800,
        delay: 400,
        useNativeDriver: true,
      }),
      Animated.timing(taglineOpacity, {
        toValue: 1,
        duration: 800,
        delay: 400,
        useNativeDriver: true,
      }),
      Animated.timing(progressAnim, {
        toValue: 1,
        duration: 2500,
        useNativeDriver: false, // width percentage doesn't support native driver
      }),
    ]).start();

    // After 3 seconds, check session and route accordingly
    const timer = setTimeout(async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error || !session) {
          navigation.dispatch(
            CommonActions.reset({
              index: 0,
              routes: [{ name: 'Onboarding' }],
            })
          );
          return;
        }

        let profile = null;
        try {
          profile = await getUserProfile(session.user.id);
        } catch (err) {
          console.log("Error fetching profile", err);
        }

        if (profile?.role === 'admin') {
          // Log in and navigate to Admin Panel
          setUser(session.user.id, profile?.full_name || '', session.user.email || '');
          setTimeout(() => {
            navigation.navigate('AdminPanelScreen');
          }, 100);
        } else if (!profile?.full_name || !profile?.height || !profile?.weight || !profile?.goal_type) {
          // Stay in Auth Stack and go to UserDetail
          navigation.dispatch(
            CommonActions.reset({
              index: 0,
              routes: [{ name: 'UserDetail' }],
            })
          );
        } else if (
          !profile?.subscription_plan || 
          profile?.subscription_plan === 'none' ||
          (!profile?.has_used_trial && profile?.subscription_plan === 'trial') ||
          (profile?.has_used_trial && profile?.subscription_plan === 'trial' && profile?.is_trial_expired)
        ) {
          // Stay in Auth Stack and go to PlanSelection
          navigation.dispatch(
            CommonActions.reset({
              index: 0,
              routes: [{ name: 'OnboardingPlanSelection' }],
            })
          );
        } else {
          // Switch to MainNavigator
          // NOTE: Normally we might call setUserPlan here to sync store, but 
          // useAppStore persists it. However, it's safer to ensure they have access.
          useAppStore.getState().setUserPlan(profile.subscription_plan || 'basic', profile.subscription_cycle || 'monthly');
          setUser(session.user.id, profile.full_name, session.user.email || '');
        }
      } catch (error) {
        console.error('Session check failed:', error);
        navigation.dispatch(
          CommonActions.reset({
            index: 0,
            routes: [{ name: 'Onboarding' }],
          })
        );
      }
    }, 3000);

    return () => clearTimeout(timer);
  }, [logoScale, titleAnimY, titleOpacity, taglineAnimY, taglineOpacity, progressAnim, navigation, setUser]);

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Animated.View style={[styles.logoSquare, { transform: [{ scale: logoScale }] }]}>
          <Ionicons name="leaf-outline" size={40} color="#04825F" />
        </Animated.View>

        <Animated.View style={{ opacity: titleOpacity, transform: [{ translateY: titleAnimY }] }}>
          <Text style={styles.title}>Wellora</Text>
        </Animated.View>

        <Animated.View style={{ opacity: taglineOpacity, transform: [{ translateY: taglineAnimY }] }}>
          <Text style={styles.tagline}>3 Meals. 7 Days. Your Best Health.</Text>
        </Animated.View>
      </View>

      <View style={styles.progressContainer}>
        <Animated.View style={[styles.progressBar, { width: progressWidth }]}>
          <LinearGradient
            colors={['#035646', '#04825F']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0618',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  logoSquare: {
    width: 80,
    height: 80,
    borderRadius: 20,
    backgroundColor: '#14102B', // Subtly lighter than background for depth
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#04825F',
    shadowRadius: 20,
    shadowOpacity: 0.8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 15,
    marginBottom: 24,
  },
  emoji: {
    fontSize: 40,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 42,
    letterSpacing: 8,
    fontWeight: '900',
    fontFamily: 'PlayfairDisplay',
    marginBottom: 12,
  },
  tagline: {
    color: '#04825F',
    fontSize: 14,
    fontFamily: 'Metropolis',
  },
  progressContainer: {
    position: 'absolute',
    bottom: 50,
    width: '60%',
    height: 6,
    backgroundColor: '#1E1445', 
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 3,
  },
});
