import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { supabase } from '../lib/supabase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function registerForPushNotifications(userId: string) {
  let token;

  if (Device.isDevice) {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') {
      console.log('Failed to get push token for push notification!');
      return;
    }
    token = (await Notifications.getExpoPushTokenAsync({
      projectId: 'c8edcb32-c272-4efe-a166-5c0a8072c040', // From app.json
    })).data;
    console.log('Push Token:', token);
  } else {
    console.log('Must use physical device for Push Notifications');
  }

  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  }

  if (token && userId) {
    const { error } = await supabase
      .from('users_profile')
      .update({ push_token: token })
      .eq('id', userId);
    
    if (error) {
      console.error('Error saving push token:', error);
    }
  }

  return token;
}

export async function scheduleLocalNotification(title: string, body: string, trigger: Notifications.NotificationTriggerInput) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
    },
    trigger,
  });
}

export async function setupScheduledReminders() {
  // Clear existing notifications to avoid duplicates
  await Notifications.cancelAllScheduledNotificationsAsync();

  // 1. Daily meal reminder: 8:00 AM
  await scheduleLocalNotification(
    'Your breakfast is ready!',
    'Start your day with a healthy meal tailored for your plan.',
    {
      hour: 8,
      minute: 0,
      repeats: true,
    }
  );

  // 2. Hydration reminder: every 2 hours from 9 AM to 7 PM
  const hydrationHours = [9, 11, 13, 15, 17, 19];
  for (const hour of hydrationHours) {
    await scheduleLocalNotification(
      'Hydration Reminder',
      'Time to drink a glass of water and stay energized!',
      {
        hour,
        minute: 0,
        repeats: true,
      }
    );
  }

  // 3. Aura score update: daily at 9 PM
  await scheduleLocalNotification(
    'Aura Score Ready',
    'Your Aura Score is ready — check your day!',
    {
      hour: 21,
      minute: 0,
      repeats: true,
    }
  );
}
