import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Dimensions,
  Platform,
  ImageBackground,
  ActivityIndicator,
  Linking,
  Animated,
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import * as Haptics from 'expo-haptics';
import Modal from 'react-native-modal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';

import { useAppStore } from '../../state/appStore';
import { usePlanGates } from '../../hooks/usePlanGates';
import { useTheme } from '../../theme/useTheme';
import { rs, rf, SPACING, RADIUS, FONT, TAB_BAR_HEIGHT, SCREEN_W } from '../../utils/responsive';
import AnnouncementCarousel from '../../components/AnnouncementCarousel';
import { AnimatedCard } from '../../components/AnimatedCard';
import ReelPlayerScreen from './ReelPlayerScreen';

// Remove direct Dimensions call as we use SCREEN_W from responsive utility

const MOCK_REELS = [
  { 
    id: '1', 
    videoUrl: 'https://v.pexels.com/video-files/4057310/4057310-sd_540_960_25fps.mp4',
    user: { id: 'u1', name: 'Sarah J.', handle: '@sarahj', avatarUrl: 'https://api.dicebear.com/7.x/avataaars/png?seed=Sarah', color: '#EF4444' }, 
    caption: 'My favorite pre-workout morning yoga routine 🧘‍♀️', 
    tags: '#wellness #yoga',
    duration: '0:30',
    likes: 120, comments: 14, shares: 5, likedBy: [] as string[]
  },
  { 
    id: '2', 
    videoUrl: 'https://v.pexels.com/video-files/5192157/5192157-sd_540_960_25fps.mp4',
    user: { id: 'u2', name: 'Mike T.', handle: '@miket_fit', avatarUrl: 'https://api.dicebear.com/7.x/avataaars/png?seed=Mike', color: '#3B82F6' }, 
    caption: 'Consistency is the secret sauce. Hit a new PR! 🏋️‍♂️', 
    tags: '#fitness #motivation',
    duration: '0:45',
    likes: 340, comments: 45, shares: 12, likedBy: [] as string[]
  },
  { 
    id: '3', 
    videoUrl: 'https://v.pexels.com/video-files/4060142/4060142-sd_540_960_25fps.mp4',
    user: { id: 'u3', name: 'Emma W.', handle: '@emmawellness', avatarUrl: 'https://api.dicebear.com/7.x/avataaars/png?seed=Emma', color: '#10B981' }, 
    caption: 'Quick healthy lunch prep in 5 minutes! 🥗', 
    tags: '#healthyfood #mealprep',
    duration: '0:15',
    likes: 89, comments: 5, shares: 2, likedBy: [] as string[]
  },
  { 
    id: '4', 
    videoUrl: 'https://v.pexels.com/video-files/3209146/3209146-sd_540_960_25fps.mp4',
    user: { id: 'u4', name: 'John D.', handle: '@johndoe', avatarUrl: 'https://api.dicebear.com/7.x/avataaars/png?seed=John', color: '#7C3AED' }, 
    caption: 'Morning runs just hit differently 🌅', 
    tags: '#running #cardio',
    duration: '0:20',
    likes: 215, comments: 18, shares: 7, likedBy: [] as string[]
  },
  { 
    id: '5', 
    videoUrl: 'https://v.pexels.com/video-files/3192021/3192021-sd_540_960_25fps.mp4',
    user: { id: 'u5', name: 'Lisa K.', handle: '@lisavegan', avatarUrl: 'https://api.dicebear.com/7.x/avataaars/png?seed=Lisa', color: '#F59E0B' }, 
    caption: 'Ultimate green smoothie recipe 🥤✨', 
    tags: '#vegan #smoothie',
    duration: '0:35',
    likes: 450, comments: 32, shares: 20, likedBy: [] as string[]
  },
];

const MOCK_EVENTS = [
  { id: '1', title: 'Yoga in the Park', date: 'Oct 15, 8:00 AM', location: 'Central Park', attendees: 24, link: 'https://example.com' },
  { id: '2', title: 'Nutrition Masterclass', date: 'Oct 10, 6:00 PM', location: 'Zoom', attendees: 150, link: 'https://example.com' },
];

const TOP_TABS = [
  { id: 'Events', label: 'Events' },
  { id: 'Reels', label: 'Reels' },
  { id: 'WhatsApp', label: 'WhatsApp' },
];

export default function CommunityScreen() {
  const navigation = useNavigation<any>();
  const tabBarHeight = useBottomTabBarHeight();
  const { userPlan } = useAppStore();
  const { canBookNutritionist, canAccessWhatsApp } = usePlanGates();
  const insets = useSafeAreaInsets();
  const headerTop = Math.max(insets.top, Platform.OS === 'android' ? 24 : 44);
  const { colors, isDark } = useTheme();

  const [activeTab, setActiveTab] = useState('Events');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Tab Indicator Animation
  const [tabLayouts, setTabLayouts] = useState<Record<string, { x: number, width: number }>>({});
  const indicatorX = useRef(new Animated.Value(0)).current;
  const indicatorWidth = useRef(new Animated.Value(0)).current;

  const onTabLayout = (id: string, layout: any) => {
    // We want the indicator to match the content width (subtracting horizontal padding)
    const padding = rs(16);
    setTabLayouts(prev => ({
      ...prev,
      [id]: {
        x: layout.x + padding,
        width: layout.width - (padding * 2)
      }
    }));
  };

  useEffect(() => {
    const layout = tabLayouts[activeTab];
    if (layout) {
      Animated.parallel([
        Animated.spring(indicatorX, {
          toValue: layout.x,
          tension: 68,
          friction: 10,
          useNativeDriver: false,
        }),
        Animated.spring(indicatorWidth, {
          toValue: layout.width,
          tension: 68,
          friction: 10,
          useNativeDriver: false,
        })
      ]).start();
    }
  }, [activeTab, tabLayouts]);

  // Pulse animation for live availability
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.5,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [pulseAnim]);

  // Modals
  const [lockedModal, setLockedModal] = useState(false);
  const [whatsappModal, setWhatsappModal] = useState(false);
  const [createSheetVisible, setCreateSheetVisible] = useState(false);

  // Data fetching state patterns to prevent crashes
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [data, setData] = useState<any>({ reels: MOCK_REELS, events: MOCK_EVENTS, posts: [] });

  const refetch = () => {
    setLoading(true);
    setError(false);
    setTimeout(() => {
      setLoading(false);
      setData({ reels: MOCK_REELS, events: MOCK_EVENTS, posts: [] });
    }, 1000);
  };

  const reels = data?.reels ?? [];
  const events = data?.events ?? [];

  // Floating Panel Logic
  const panelOpacity = useRef(new Animated.Value(1)).current;
  const hideTimer = useRef<NodeJS.Timeout | null>(null);

  const showPanel = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    Animated.timing(panelOpacity, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();

    if (activeTab === 'Reels') {
      startHideTimer();
    }
  }, [activeTab]);

  const hidePanel = useCallback(() => {
    Animated.timing(panelOpacity, {
      toValue: 0,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, []);

  const startHideTimer = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      hidePanel();
    }, 2000);
  }, [hidePanel]);

  useEffect(() => {
    showPanel();
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [activeTab, showPanel]);

  const triggerHaptic = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

  const handleConsult = () => {
    triggerHaptic();
    if (canBookNutritionist) {
      navigation.navigate('NutritionistBooking' as never);
    } else {
      setLockedModal(true);
    }
  };

  const handleTabPress = (tabId: string) => {
    triggerHaptic();
    if (tabId === 'WhatsApp') {
      if (canAccessWhatsApp) {
        Linking.openURL('https://chat.whatsapp.com/mockgroup123');
      } else {
        setWhatsappModal(true);
      }
    } else {
      setActiveTab(tabId);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (error) {
    return <CommunityErrorState onRetry={refetch} />;
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <StatusBar 
        backgroundColor={colors.background} 
        barStyle={isDark ? 'light-content' : 'dark-content'} 
        translucent={false}
      />
      <View style={styles.container}>
      {activeTab === 'Reels' ? (
        <View style={{ flex: 1 }}>
          <ReelPlayerScreen 
            isInline 
            onBack={() => setActiveTab('Events')} 
            reels={reels} 
            onInteraction={showPanel}
          />
        </View>
      ) : (
        <>
          {/* HEADER */}
          <View style={[styles.header, { paddingTop: headerTop }]}>
            <Text style={[styles.headerTitle, { color: colors.text }]}>Community <Ionicons name="people-outline" size={rs(24)} color={colors.text} /></Text>
            
            <TouchableOpacity onPress={handleConsult} activeOpacity={0.8}>
              <LinearGradient
                colors={colors.gradient as any}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.consultButton, { borderColor: colors.border }]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: rs(8) }}>
                  <View style={[styles.iconBadge, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
                    <FontAwesome5 name="stethoscope" size={rs(12)} color="#FFF" />
                    {/* Pulsing live indicator */}
                    <Animated.View 
                      style={[
                        styles.pulseDot, 
                        { 
                          transform: [{ scale: pulseAnim }],
                          backgroundColor: '#FFF',
                          opacity: pulseAnim.interpolate({
                            inputRange: [1, 1.5],
                            outputRange: [0.8, 0]
                          })
                        }
                      ]} 
                    />
                    <View style={[styles.liveDot, { backgroundColor: colors.success }]} />
                  </View>
                  <Text style={[styles.consultButtonText, { color: '#FFF' }]}>Consult</Text>
                </View>
              </LinearGradient>
            </TouchableOpacity>
          </View>

          <AnnouncementCarousel />

          {/* FLOATING PILL TABS MOVED TO BOTTOM */}

          <View style={[styles.searchContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Ionicons name="search" size={rs(20)} color={colors.textMuted} style={styles.searchIcon} />
            <TextInput
              style={[styles.searchInput, { color: colors.text }]}
              placeholder="Search community, events..."
              placeholderTextColor={colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>

          {/* COMMUNITY CONTENT AREA */}
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={[styles.scrollContent, { paddingBottom: 100 + insets.bottom }]}
            showsVerticalScrollIndicator={false}
          >
        
        {/* EVENTS VIEW */}
        {activeTab === 'Events' && (
          <View style={{ gap: rs(16) }}>
            {MOCK_EVENTS.length > 0 ? (
              MOCK_EVENTS.map((ev, index) => (
                <AnimatedCard delay={index * 100} key={ev.id} style={[styles.eventCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[styles.eventTitle, { color: colors.text }]}>{ev.title}</Text>
                  <Text style={[styles.eventMeta, { color: colors.textSecondary }]}>📍 {ev.location}  •  🕒 {ev.date}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: rs(16) }}>
                    <Ionicons name="people" size={rs(14)} color={colors.textMuted} />
                    <Text style={[styles.eventAttendees, { color: colors.textMuted }]}> {ev.attendees} attending</Text>
                  </View>
                  
                  <TouchableOpacity style={[styles.joinEventBtn, { backgroundColor: colors.primary }]} onPress={() => { triggerHaptic(); Linking.openURL(ev.link); }}>
                    <Text style={styles.joinEventText}>Join Event</Text>
                  </TouchableOpacity>
                </AnimatedCard>
              ))
            ) : (
              <View style={styles.emptyState}>
                <Text style={[styles.emptyStateText, { color: colors.textMuted }]}>No upcoming events. Check back soon!</Text>
              </View>
            )}
          </View>
        )}

          </ScrollView>
        </>
      )}

      {/* UPLOAD FAB (Only show on Reels tab) */}
      {activeTab === 'Reels' && (
        <TouchableOpacity
          style={{
            position: 'absolute',
            bottom: tabBarHeight + insets.bottom + 80,
            right: rs(20),
            width: rs(54),
            height: rs(54),
            borderRadius: rs(27),
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
            elevation: 8,
            shadowColor: colors.primary,
            shadowRadius: 12,
            shadowOpacity: 0.5,
            shadowOffset: { width: 0, height: 4 },
            zIndex: 100,
          }}
          onPress={() => setCreateSheetVisible(true)}
          activeOpacity={0.85}
        >
          <Ionicons name="add" size={rs(28)} color="white" />
        </TouchableOpacity>
      )}

      {/* FLOATING PILL TAB BAR */}
      <Animated.View 
        style={[
          styles.floatingTabBarContainer, 
          { 
            bottom: tabBarHeight + insets.bottom + 12, // Position above bottom nav
            opacity: panelOpacity,
            transform: [{
              translateY: panelOpacity.interpolate({
                inputRange: [0, 1],
                outputRange: [20, 0]
              })
            }]
          }
        ]}
      >
        <BlurView
          intensity={isDark ? 80 : 60}
          tint={isDark ? 'dark' : 'light'}
          style={StyleSheet.absoluteFillObject}
        />
        <View style={[styles.floatingTabBar, { backgroundColor: colors.glass }]}>
          {/* SLIDING INDICATOR */}
          <Animated.View
            style={[
              styles.tabIndicator,
              {
                backgroundColor: colors.primary,
                width: indicatorWidth,
                transform: [{ translateX: indicatorX }],
              }
            ]}
          />

          {TOP_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            let iconName: any = 'calendar';
            if (tab.id === 'Reels') iconName = 'play-circle';
            if (tab.id === 'WhatsApp') iconName = 'logo-whatsapp';

            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => { handleTabPress(tab.id); showPanel(); }}
                onLayout={(e) => onTabLayout(tab.id, e.nativeEvent.layout)}
                style={styles.floatingTabItem}
              >
                <Ionicons 
                  name={isActive ? (iconName as any) : (iconName + (tab.id === 'WhatsApp' ? '' : '-outline')) as any} 
                  size={rs(20)} 
                  color={isActive ? colors.primary : colors.textMuted} 
                />
                <Text style={[
                  styles.floatingTabText,
                  { color: isActive ? colors.primary : colors.textMuted },
                  isActive && { fontWeight: 'bold' }
                ]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </Animated.View>

      {/* LOCKED CONSULT MODAL */}
      <Modal isVisible={lockedModal} onBackdropPress={() => setLockedModal(false)} style={styles.modal} swipeDirection="down" onSwipeComplete={() => setLockedModal(false)}>
        <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
          <View style={[styles.modalDragHandle, { backgroundColor: colors.border }]} />
          <Ionicons name="lock-closed" size={rs(48)} color={colors.primary} style={{ alignSelf: 'center', marginBottom: rs(16) }} />
          <Text style={[styles.modalTitle, { color: colors.text }]}>Premium Feature</Text>
          <Text style={{ color: colors.textSecondary, fontFamily: 'Metropolis', fontSize: FONT.md, textAlign: 'center', marginBottom: rs(24), lineHeight: rs(20) }}>
            <MaterialIcons name="medical-services" size={rs(14)} /> Nutritionist consultations are available on all paid plans. Upgrade from ₹299/week to get access.
          </Text>
          <TouchableOpacity 
            style={[styles.upgradeBtn, { width: '100%', alignItems: 'center', paddingVertical: rs(16), backgroundColor: colors.primary }]} 
            onPress={() => { triggerHaptic(); setLockedModal(false); navigation.navigate('PlanSelection'); }}
          >
            <Text style={styles.upgradeBtnText}>View Plans</Text>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* LOCKED WHATSAPP MODAL */}
      <Modal isVisible={whatsappModal} onBackdropPress={() => setWhatsappModal(false)} style={styles.modal} swipeDirection="down" onSwipeComplete={() => setWhatsappModal(false)}>
        <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
          <View style={[styles.modalDragHandle, { backgroundColor: colors.border }]} />
          <Ionicons name="logo-whatsapp" size={rs(48)} color="#25D366" style={{ alignSelf: 'center', marginBottom: rs(16) }} />
          <Text style={[styles.modalTitle, { color: colors.text }]}><Ionicons name="lock-closed-outline" size={rs(20)} color={colors.text} /> WhatsApp Community</Text>
          <Text style={{ color: colors.textSecondary, fontFamily: 'Metropolis', fontSize: FONT.md, textAlign: 'center', marginBottom: rs(24), lineHeight: rs(20) }}>
            This is exclusively for Premium Plus members. Connect instantly with expert coaches and our elite community.
          </Text>
          <TouchableOpacity 
            style={[styles.upgradeBtn, { width: '100%', alignItems: 'center', paddingVertical: rs(16), backgroundColor: '#25D366' }]} 
            onPress={() => { triggerHaptic(); setWhatsappModal(false); navigation.navigate('PlanSelection'); }}
          >
            <Text style={styles.upgradeBtnText}>Upgrade to Premium Plus →</Text>
          </TouchableOpacity>
        </View>
      </Modal>
      </View>
    </SafeAreaView>
  );
}

function CommunityErrorState({ onRetry }: { onRetry: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
      <MaterialIcons name="wifi-off" size={rs(48)} color={colors.textMuted} />
      <Text style={{ fontFamily: 'PlayfairDisplay', fontSize: rs(24), color: colors.text, marginTop: rs(16) }}>
        Could not load Community
      </Text>
      <TouchableOpacity onPress={onRetry} style={{
        marginTop: rs(24), backgroundColor: colors.primary,
        borderRadius: RADIUS.full, paddingHorizontal: rs(32),
        paddingVertical: rs(12),
      }}>
        <Text style={{ fontFamily: 'Metropolis-SemiBold', fontSize: rs(16), color: '#FFF' }}>
          Try Again
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: rs(20), paddingBottom: rs(16) },
  headerTitle: { flex: 1, fontFamily: 'PlayfairDisplay', fontSize: rs(24), fontWeight: 'bold' },
  
  consultButton: {
    borderRadius: RADIUS.lg,
    paddingHorizontal: rs(12),
    paddingVertical: rs(6),
    borderWidth: 1,
  },
  iconBadge: {
    width: rs(24),
    height: rs(24),
    borderRadius: rs(12),
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  liveDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: rs(6),
    height: rs(6),
    borderRadius: rs(3),
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  pulseDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: rs(6),
    height: rs(6),
    borderRadius: rs(3),
  },
  consultButtonText: { fontFamily: 'Metropolis-SemiBold', fontSize: rs(13) },
  
  // Floating Tab Bar Styles
  floatingTabBarContainer: {
    position: 'absolute',
    alignSelf: 'center',
    width: SCREEN_W * 0.85,
    height: rs(60),
    borderRadius: rs(30),
    overflow: 'hidden',
    zIndex: 1000,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
  },
  floatingTabBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: rs(10),
  },
  floatingTabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(8),
    paddingHorizontal: rs(16),
    paddingVertical: rs(8),
    borderRadius: RADIUS.lg,
  },
  floatingTabText: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: rs(13),
  },
  tabIndicator: {
    position: 'absolute',
    bottom: rs(10), // Adjust to be below the text
    height: 3,
    borderRadius: 2,
    zIndex: -1, // Keep it behind if desired, or above
  },

  searchContainer: { flexDirection: 'row', alignItems: 'center', marginHorizontal: rs(20), borderRadius: RADIUS.md, paddingHorizontal: rs(16), height: rs(44), marginBottom: rs(16), borderWidth: 1 },
  searchIcon: { marginRight: rs(10) },
  searchInput: { flex: 1, fontFamily: 'Metropolis', fontSize: rs(15) },
  
  scrollContent: { paddingHorizontal: rs(20) },
  
  // Events
  eventCard: { borderRadius: RADIUS.lg, padding: rs(16), borderWidth: 1 },
  eventTitle: { fontFamily: 'PlayfairDisplay', fontSize: rs(18), fontWeight: 'bold', marginBottom: rs(6) },
  eventMeta: { fontFamily: 'Metropolis', fontSize: rs(12), marginBottom: rs(6) },
  eventAttendees: { fontFamily: 'Metropolis', fontSize: rs(12) },
  joinEventBtn: { paddingVertical: rs(12), borderRadius: RADIUS.md, alignItems: 'center' },
  joinEventText: { color: '#FFF', fontFamily: 'Metropolis-SemiBold', fontSize: rs(14) },
  
  emptyState: { padding: rs(40), alignItems: 'center' },
  emptyStateText: { fontFamily: 'Metropolis', fontSize: rs(14), textAlign: 'center' },

  // Modals
  modal: { justifyContent: 'flex-end', margin: 0 },
  modalContent: { padding: rs(24), borderTopLeftRadius: rs(30), borderTopRightRadius: rs(30), paddingBottom: rs(40) },
  modalDragHandle: { width: rs(40), height: rs(4), borderRadius: rs(2), alignSelf: 'center', marginBottom: rs(20) },
  modalTitle: { fontFamily: 'PlayfairDisplay', fontSize: rs(20), fontWeight: 'bold', marginBottom: rs(20), textAlign: 'center' },
  upgradeBtn: { borderRadius: RADIUS.md },
  upgradeBtnText: { color: '#FFF', fontFamily: 'Metropolis-SemiBold', fontSize: rs(14) },
});
