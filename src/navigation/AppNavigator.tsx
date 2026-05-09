import React from 'react';
import { createStackNavigator, CardStyleInterpolators } from '@react-navigation/stack';
import { useAppStore } from '../state/appStore';
import { registerForPushNotifications, setupScheduledReminders } from '../utils/notifications';

// ── Auth screens ──────────────────────────────────────────────────────────────
import SplashScreen          from '../screens/splash/SplashScreen';
import OnboardingScreen      from '../screens/onboarding/OnboardingScreen';
import LoginScreen           from '../screens/auth/LoginScreen';
import SignupScreen          from '../screens/auth/SignupScreen';
import UserDetailScreen      from '../screens/onboarding/UserDetailScreen';
import PlanSelectionScreen   from '../screens/onboarding/PlanSelectionScreen';

// ── Main screens ──────────────────────────────────────────────────────────────
import ChatbotScreen             from '../screens/chatbot/ChatbotScreen';
import SearchScreen              from '../screens/search/SearchScreen';
import NutritionistBookingScreen from '../screens/community/NutritionistBookingScreen';
import ConsultationPaymentScreen from '../screens/community/ConsultationPaymentScreen';
import AdminPanelScreen          from '../screens/admin/AdminPanelScreen';
import ReelPlayerScreen          from '../screens/community/ReelPlayerScreen';
import CommunityScreen           from '../screens/community/CommunityScreen';
import EventDetailScreen         from '../screens/community/EventDetailScreen';
import ManageSubscriptionScreen  from '../screens/profile/ManageSubscriptionScreen';
import ChangePasswordScreen      from '../screens/profile/ChangePasswordScreen';
import EditProfileScreen         from '../screens/profile/EditProfileScreen';
import GoalSelectionScreen       from '../screens/progress/GoalSelectionScreen';
import HelpCentreScreen         from '../screens/profile/HelpCentreScreen';
import PublicProfileScreen      from '../screens/profile/PublicProfileScreen';
import GoalSetupScreen           from '../screens/progress/GoalSetupScreen';
import AuraScoreHistoryScreen    from '../screens/progress/AuraScoreHistoryScreen';
import NutritionTrackerScreen    from '../screens/nutrition/NutritionTrackerScreen';
import MealScreen                from '../screens/meals/MealScreen';
import RedeemScreen              from '../screens/rewards/RedeemScreen';
import HealthStatsScreen         from '../screens/progress/HealthStatsScreen';
import EventsScreen              from '../screens/community/EventsScreen';
import NotificationsScreen       from '../screens/notifications/NotificationsScreen';
import FoodScannerScreen        from '../screens/nutrition/FoodScannerScreen';

import BottomTabNavigator from './BottomTabNavigator';

// ── Transition configs ────────────────────────────────────────────────────────

/** Standard horizontal iOS-style slide */
const smoothSlide = {
  cardStyleInterpolator: CardStyleInterpolators.forHorizontalIOS,
  transitionSpec: {
    open: {
      animation: 'spring' as const,
      config: { stiffness: 280, damping: 30, mass: 0.8, overshootClamping: false },
    },
    close: {
      animation: 'spring' as const,
      config: { stiffness: 280, damping: 30, mass: 0.8, overshootClamping: false },
    },
  },
};

/** Fade + slide-up — great for media/immersive screens */
const fadeUp = {
  cardStyleInterpolator: ({ current }: any) => ({
    cardStyle: {
      opacity: current.progress,
      transform: [{
        translateY: current.progress.interpolate({
          inputRange: [0, 1],
          outputRange: [40, 0],
        }),
      }],
    },
  }),
  transitionSpec: {
    open: {
      animation: 'spring' as const,
      config: { stiffness: 300, damping: 28 },
    },
    close: {
      animation: 'spring' as const,
      config: { stiffness: 300, damping: 28 },
    },
  },
};

/** Modal slide-up from bottom */
const modalSlideUp = {
  cardStyleInterpolator: CardStyleInterpolators.forModalPresentationIOS,
  transitionSpec: {
    open: {
      animation: 'spring' as const,
      config: { stiffness: 260, damping: 24 },
    },
    close: {
      animation: 'spring' as const,
      config: { stiffness: 260, damping: 24 },
    },
  },
};

// ── Stacks ────────────────────────────────────────────────────────────────────

const AuthStack = createStackNavigator();
const MainStack = createStackNavigator();

const AuthNavigator = () => (
  <AuthStack.Navigator screenOptions={{ headerShown: false }}>
    <AuthStack.Screen name="Splash"         component={SplashScreen}       options={smoothSlide} />
    <AuthStack.Screen name="Onboarding"     component={OnboardingScreen}   options={fadeUp} />
    <AuthStack.Screen name="Login"          component={LoginScreen}        options={smoothSlide} />
    <AuthStack.Screen name="Signup"         component={SignupScreen}       options={smoothSlide} />
    <AuthStack.Screen name="UserDetail"     component={UserDetailScreen}   options={smoothSlide} />
    <AuthStack.Screen name="OnboardingPlanSelection"  component={PlanSelectionScreen} options={modalSlideUp} />
  </AuthStack.Navigator>
);

const MainNavigator = () => (
  <MainStack.Navigator screenOptions={{ headerShown: false }}>
    {/* Tabs root */}
    <MainStack.Screen name="MainTabs"            component={BottomTabNavigator}         options={smoothSlide} />

    {/* Modal overlays */}
    <MainStack.Screen name="ChatbotScreen"       component={ChatbotScreen}              options={{ ...modalSlideUp, presentation: 'modal' }} />
    <MainStack.Screen name="SearchScreen"        component={SearchScreen}               options={{ ...modalSlideUp, presentation: 'modal' }} />
    <MainStack.Screen name="NutritionistBooking" component={NutritionistBookingScreen}  options={modalSlideUp} />
    <MainStack.Screen name="GoalSetup"           component={GoalSetupScreen}            options={modalSlideUp} />
    <MainStack.Screen name="PlanSelection"       component={PlanSelectionScreen}        options={{ ...modalSlideUp, presentation: 'modal' }} />

    {/* Smooth slide pushes */}
    <MainStack.Screen name="ConsultationPaymentScreen" component={ConsultationPaymentScreen} options={smoothSlide} />
    <MainStack.Screen name="AdminPanelScreen"          component={AdminPanelScreen}          options={smoothSlide} />
    <MainStack.Screen name="ManageSubscription"        component={ManageSubscriptionScreen}  options={smoothSlide} />
    <MainStack.Screen name="ChangePassword"            component={ChangePasswordScreen}      options={smoothSlide} />
    <MainStack.Screen name="EditProfile"               component={EditProfileScreen}         options={smoothSlide} />
    <MainStack.Screen name="GoalSelectionScreen"       component={GoalSelectionScreen}       options={smoothSlide} />
    <MainStack.Screen name="AuraScoreHistory"          component={AuraScoreHistoryScreen}    options={smoothSlide} />
    <MainStack.Screen name="NutritionTracker"          component={NutritionTrackerScreen}    options={smoothSlide} />
    <MainStack.Screen name="MealCalendar"              component={MealScreen}                options={smoothSlide} />
    <MainStack.Screen name="CheatMeals"                component={MealScreen}                options={smoothSlide} initialParams={{ tab: 'Cheat' }} />
    <MainStack.Screen name="Redeem"                    component={RedeemScreen}              options={smoothSlide} />
    <MainStack.Screen name="HealthStats"               component={HealthStatsScreen}         options={smoothSlide} />
    <MainStack.Screen name="EventsScreen"              component={EventsScreen}              options={smoothSlide} />

    {/* Fade-up for media/immersive */}
    <MainStack.Screen name="ReelPlayer"   component={ReelPlayerScreen}  options={fadeUp} />
    <MainStack.Screen name="Community"    component={CommunityScreen}   options={{ headerShown: false }} />
    <MainStack.Screen name="EventDetail"  component={EventDetailScreen} options={{ headerShown: false }} />
    <MainStack.Screen name="Notifications" component={NotificationsScreen} options={smoothSlide} />
    <MainStack.Screen name="HelpCentre"    component={HelpCentreScreen}    options={smoothSlide} />
    <MainStack.Screen name="PublicProfile" component={PublicProfileScreen} options={smoothSlide} />
    <MainStack.Screen name="FoodScanner"   component={FoodScannerScreen}   options={fadeUp} />
  </MainStack.Navigator>
);

const NotificationManager = () => {
  const userId = useAppStore((state) => state.userId);

  React.useEffect(() => {
    if (userId) {
      registerForPushNotifications(userId);
      setupScheduledReminders();
    }
  }, [userId]);

  return null;
};

// ── Root navigator ────────────────────────────────────────────────────────────
export default function AppNavigator() {
  const isLoggedIn = useAppStore((state) => state.isLoggedIn);
  return (
    <>
      {isLoggedIn && <NotificationManager />}
      {isLoggedIn ? <MainNavigator /> : <AuthNavigator />}
    </>
  );
}
