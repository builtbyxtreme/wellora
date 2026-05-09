import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Dimensions,
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { format, parseISO } from 'date-fns';

import { supabase } from '../../lib/supabase';
import { useTheme } from '../../theme/useTheme';
import { SplashLoader } from '../../components/SplashLoader';
import { rs, rf, SPACING, RADIUS, FONT, ICON, SCREEN_W, CONTENT_W, CARD_W_2 } from '../../utils/responsive';

// ─── Types ────────────────────────────────────────────────────────────────────
interface EventData {
  id: string;
  title: string;
  event_date: string;
  type: string;
  location?: string;
  host_name: string;
  registered_count: number;
  max_capacity: number;
  price: number;
  image_url?: string;
}

const FilterTabs = ['All', 'Audio Call', 'In Person', 'Online'];

export default function EventsScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  const [activeFilter, setActiveFilter] = useState('All');
  const [events, setEvents] = useState<EventData[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .gte('event_date', new Date().toISOString())
        .order('event_date', { ascending: true });
        
      if (!error && data) {
        setEvents(data);
      }
    } catch (e) {
      console.log('Error fetching events:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const filteredEvents = events.filter(e => {
    if (activeFilter === 'All') return true;
    return e.type?.toLowerCase() === activeFilter.toLowerCase();
  });

  const getBadgeConfig = (type: string) => {
    const t = type?.toLowerCase() || '';
    if (t.includes('audio')) return { bg: '#8B5CF6', label: 'AUDIO CALL', icon: 'mic' as any };
    if (t.includes('person')) return { bg: '#10B981', label: 'IN PERSON', icon: 'people' as any };
    return { bg: '#3B82F6', label: 'ONLINE', icon: 'videocam' as any };
  };

  const renderEventCard = (event: EventData) => {
    const badge = getBadgeConfig(event.type);
    const dateFormatted = format(parseISO(event.event_date), 'EEE d MMM · h:mm a');
    const progress = event.max_capacity > 0 ? (event.registered_count / event.max_capacity) * 100 : 0;
    const isFree = !event.price || event.price === 0;

    return (
      <View key={event.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {/* Top: Image or Gradient */}
        {event.image_url ? (
          <Image source={{ uri: event.image_url }} style={styles.cardImage} />
        ) : (
          <LinearGradient
            colors={[colors.cardElevated, colors.border]}
            style={styles.cardImagePlaceholder}
          >
            <MaterialIcons name={badge.icon} size={48} color={colors.textMuted} />
          </LinearGradient>
        )}

        {/* Content */}
        <View style={styles.cardContent}>
          {/* Badge */}
          <View style={[styles.badge, { backgroundColor: badge.bg }]}>
            <Text style={styles.badgeText}>{badge.label}</Text>
          </View>

          {/* Title */}
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
            {event.title}
          </Text>

          {/* Details */}
          <View style={styles.detailsContainer}>
            <View style={styles.detailRow}>
              <Ionicons name="calendar-outline" size={16} color={colors.textSecondary} />
              <Text style={[styles.detailText, { color: colors.textSecondary }]}>{dateFormatted}</Text>
            </View>
            
            {badge.label === 'IN PERSON' && event.location && (
              <View style={styles.detailRow}>
                <Ionicons name="location-outline" size={16} color={colors.textSecondary} />
                <Text style={[styles.detailText, { color: colors.textSecondary }]} numberOfLines={1}>
                  {event.location}
                </Text>
              </View>
            )}

            <View style={styles.detailRow}>
              <Ionicons name="person-outline" size={16} color={colors.textSecondary} />
              <Text style={[styles.detailText, { color: colors.textSecondary }]}>Hosted by {event.host_name}</Text>
            </View>
          </View>

          {/* Capacity */}
          <View style={styles.capacityContainer}>
            <Text style={[styles.capacityText, { color: colors.textSecondary }]}>
              {event.registered_count} / {event.max_capacity} registered
            </Text>
            <View style={[styles.progressBg, { backgroundColor: colors.border }]}>
              <View style={[styles.progressFill, { width: `${Math.min(progress, 100)}%`, backgroundColor: badge.bg }]} />
            </View>
          </View>

          {/* Footer: Price & Register */}
          <View style={styles.footerRow}>
            <Text style={[styles.priceText, { color: isFree ? colors.success : colors.primary }]}>
              {isFree ? 'Free' : `₹${event.price}`}
            </Text>
            <TouchableOpacity
              style={[styles.registerBtn, { backgroundColor: colors.primary }]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                navigation.navigate('EventBookingScreen', { event });
              }}
            >
              <Text style={styles.registerBtnText}>Register Now</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SplashLoader isLoading={loading}>
      <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['top', 'left', 'right']}>
        <StatusBar 
          backgroundColor={colors.bg} 
          barStyle={isDark ? 'light-content' : 'dark-content'} 
          translucent={false}
        />
        <View style={styles.container}>
        {/* Header */}
        <View style={[styles.header, { paddingTop: Math.max(insets.top, 44) }]}>
          <TouchableOpacity 
            style={[styles.backBtn, { backgroundColor: colors.surface }]}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Community Events</Text>
        </View>

        {/* Filter Tabs */}
        <View style={styles.filterContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
            {FilterTabs.map(tab => (
              <TouchableOpacity
                key={tab}
                style={[
                  styles.filterTab,
                  { 
                    backgroundColor: activeFilter === tab ? colors.primary : 'transparent',
                    borderColor: activeFilter === tab ? colors.primary : colors.border
                  }
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setActiveFilter(tab);
                }}
              >
                <Text style={[
                  styles.filterTabText,
                  { color: activeFilter === tab ? '#FFF' : colors.textMuted }
                ]}>{tab}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
        {/* List */}
        <ScrollView 
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
          showsVerticalScrollIndicator={false}
        >
          {filteredEvents.length === 0 && !loading ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="calendar-clear-outline" size={64} color={colors.border} />
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>No upcoming events</Text>
            </View>
          ) : (
            filteredEvents.map(renderEventCard)
          )}
        </ScrollView>
        </View>
      </SafeAreaView>
    </SplashLoader>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: rs(20), paddingBottom: rs(15) },
  backBtn: { width: rs(40), height: rs(40), borderRadius: rs(20), alignItems: 'center', justifyContent: 'center', marginRight: rs(15) },
  headerTitle: { fontFamily: 'PlayfairDisplay', fontSize: rf(24), fontWeight: 'bold' },
  
  filterContainer: { paddingVertical: rs(10), paddingBottom: rs(16) },
  filterScroll: { paddingHorizontal: rs(20), gap: rs(10) },
  filterTab: { paddingHorizontal: rs(16), paddingVertical: rs(8), borderRadius: rs(20), borderWidth: 1 },
  filterTabText: { fontFamily: 'Metropolis-SemiBold', fontSize: rf(13) },
  
  scrollContent: { paddingHorizontal: rs(20) },
  
  card: { borderRadius: rs(20), borderWidth: 1, overflow: 'hidden', marginBottom: rs(20), elevation: 4, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: rs(10), shadowOffset: { width: 0, height: rs(4) } },
  cardImage: { width: '100%', height: rs(160) },
  cardImagePlaceholder: { width: '100%', height: rs(160), alignItems: 'center', justifyContent: 'center' },
  
  cardContent: { padding: rs(16) },
  badge: { alignSelf: 'flex-start', paddingHorizontal: rs(10), paddingVertical: rs(4), borderRadius: rs(12), marginBottom: rs(12) },
  badgeText: { color: '#FFF', fontFamily: 'Metropolis-Bold', fontSize: rf(10), letterSpacing: 0.5 },
  
  title: { fontFamily: 'PlayfairDisplay', fontSize: rf(20), fontWeight: 'bold', marginBottom: rs(12) },
  
  detailsContainer: { gap: rs(8), marginBottom: rs(16) },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: rs(8) },
  detailText: { fontFamily: 'Metropolis', fontSize: rf(13), flex: 1 },
  
  capacityContainer: { marginBottom: rs(16) },
  capacityText: { fontFamily: 'Metropolis', fontSize: rf(12), marginBottom: rs(6) },
  progressBg: { height: rs(6), borderRadius: rs(3), width: '100%', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: rs(3) },
  
  footerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: rs(8), paddingTop: rs(16), borderTopWidth: 1, borderTopColor: 'rgba(150,150,150,0.1)' },
  priceText: { fontFamily: 'Metropolis-Bold', fontSize: rf(18) },
  registerBtn: { paddingHorizontal: rs(20), paddingVertical: rs(10), borderRadius: rs(12) },
  registerBtnText: { color: '#FFF', fontFamily: 'Metropolis-SemiBold', fontSize: rf(14) },
  
  emptyContainer: { alignItems: 'center', justifyContent: 'center', marginTop: rs(100) },
  emptyText: { fontFamily: 'Metropolis', fontSize: rf(16), marginTop: rs(15) },
});
