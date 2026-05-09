import React, { useState, useEffect, useMemo } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TextInput, 
  TouchableOpacity, 
  ScrollView, 
  ActivityIndicator,
  Keyboard,
  Platform,
  StatusBar
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';

import { supabase } from '../../lib/supabase';
import { useTheme } from '../../theme/ThemeContext';

import { rs, rf, SPACING, RADIUS, FONT, ICON, SCREEN_W, CONTENT_W, CARD_W_2 } from '../../utils/responsive';

const FEATURES_MAP = [
  { title: "Aura Score", screen: "MainStack", params: { screen: 'Home' }, icon: 'zap', iconType: 'Feather' },
  { title: "Step Tracking", screen: "ProgressScreen", icon: 'activity', iconType: 'Feather' },
  { title: "Nutrition Tracker", screen: "ProgressScreen", icon: 'bar-chart-2', iconType: 'Feather' },
  { title: "Nutritionist Booking", screen: "NutritionistBookingScreen", icon: 'user-plus', iconType: 'Feather' },
  { title: "Community Reels", screen: "MainStack", params: { screen: 'Community' }, icon: 'film', iconType: 'Feather' },
  { title: "Events", screen: "MainStack", params: { screen: 'Community' }, icon: 'calendar', iconType: 'Feather' },
  { title: "Announcements", screen: "MainStack", params: { screen: 'Community' }, icon: 'bell', iconType: 'Feather' },
  { title: "Subscription Plans", screen: "PlanSelection", icon: 'star', iconType: 'Feather' },
  { title: "Chatbot", screen: "ChatbotScreen", icon: 'message-circle', iconType: 'Feather' },
  { title: "Goal Setting", screen: "GoalSelectionScreen", icon: 'target', iconType: 'Feather' },
  { title: "Admin Panel", screen: "AdminPanelScreen", icon: 'settings', iconType: 'Feather' },
];

const CATEGORIES = [
  { id: 'meals', title: 'Meals', icon: 'food', iconType: 'MaterialCommunityIcons', color: '#04825F', screen: 'Meals' },
  { id: 'progress', title: 'Progress', icon: 'food-apple', iconType: 'MaterialCommunityIcons', color: '#FF6010', screen: 'ProgressScreen' },
  { id: 'community', title: 'Community', icon: 'users', iconType: 'Feather', color: '#7C3AED', screen: 'Community' },
  { id: 'nutritionist', title: 'Nutritionist', icon: 'arm-flex', iconType: 'MaterialCommunityIcons', color: '#FBBF24', screen: 'NutritionistBookingScreen' },
];

const TRENDING = [
  { id: '1', title: 'Keto Diet', label: 'Trending' },
  { id: '2', title: 'HIIT Workout', label: 'Popular' },
  { id: '3', title: 'Vegan Recipes', label: 'Top' },
  { id: '4', title: 'Water Tracking', label: 'New' },
];

export default function SearchScreen() {
  const navigation = useNavigation<any>();
  const { theme } = useTheme();
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const [isFocused, setIsFocused] = useState(false);
  
  const [mealResults, setMealResults] = useState<any[]>([]);
  const [commResults, setCommResults] = useState<any[]>([]);
  const [featureResults, setFeatureResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const styles = useMemo(() => createStyles(theme), [theme]);

  useEffect(() => {
    loadRecent();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (query.trim().length > 0) {
        performSearch(query.trim());
      } else {
        setMealResults([]);
        setCommResults([]);
        setFeatureResults([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const loadRecent = async () => {
    try {
      const stored = await AsyncStorage.getItem('@fca_recent_searches');
      if (stored) setRecent(JSON.parse(stored));
    } catch (e) {
      console.log(e);
    }
  };

  const saveSearch = async (q: string) => {
    if (!q.trim()) return;
    try {
      const filtered = recent.filter(r => r.toLowerCase() !== q.toLowerCase());
      const updated = [q, ...filtered].slice(0, 5);
      setRecent(updated);
      await AsyncStorage.setItem('@fca_recent_searches', JSON.stringify(updated));
    } catch (e) {
      console.log(e);
    }
  };

  const clearSearches = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRecent([]);
    await AsyncStorage.removeItem('@fca_recent_searches');
  };

  const removeRecentItem = async (item: string) => {
    const updated = recent.filter(r => r !== item);
    setRecent(updated);
    await AsyncStorage.setItem('@fca_recent_searches', JSON.stringify(updated));
  };

  const performSearch = async (q: string) => {
    setIsSearching(true);
    
    // 1. Local Features
    const fMatches = FEATURES_MAP.filter(f => f.title.toLowerCase().includes(q.toLowerCase()));
    setFeatureResults(fMatches);

    // 2. Supabase Meals
    try {
      const { data: meals } = await supabase.from('meals').select('*').ilike('name', `%${q}%`).limit(5);
      setMealResults(meals || []);
    } catch (e) { setMealResults([]); }

    // 3. Supabase Community
    try {
      const { data: comms, error } = await supabase.from('community_posts').select('*').ilike('content', `%${q}%`).limit(3);
      if (error) throw error;
      setCommResults(comms || []);
    } catch (e) { 
      setCommResults([]); 
    }

    setIsSearching(false);
  };

  const handleResultTap = (item: any, type: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    saveSearch(query);
    Keyboard.dismiss();

    if (type === 'feature') {
      if (item.params) {
        navigation.navigate(item.screen, item.params);
      } else {
        navigation.navigate(item.screen);
      }
    } else if (type === 'meal') {
      navigation.navigate('MainStack', { screen: 'Meals', params: { highlightMealId: item.id } });
    } else if (type === 'community') {
      navigation.navigate('MainStack', { screen: 'Community' });
    }
  };

  const triggerHaptic = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

  const hasResults = mealResults.length > 0 || featureResults.length > 0 || commResults.length > 0;

  const renderHighlightedText = (text: string, highlight: string) => {
    if (!highlight.trim()) return <Text>{text}</Text>;
    const parts = text.split(new RegExp(`(${highlight})`, 'gi'));
    return (
      <Text>
        {parts.map((part, i) => 
          part.toLowerCase() === highlight.toLowerCase() ? (
            <Text key={i} style={{ color: theme.colors.primary }}>{part}</Text>
          ) : (
            <Text key={i}>{part}</Text>
          )
        )}
      </Text>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar 
        backgroundColor={theme.colors.background} 
        barStyle={theme.isDark ? 'light-content' : 'dark-content'} 
        translucent={false}
      />
      <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => { triggerHaptic(); navigation.goBack(); }}>
          <Feather name="arrow-left" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <View style={[styles.searchBar, isFocused && styles.searchBarFocused]}>
          <Feather name="search" size={20} color={theme.colors.textSecondary} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search meals, recipes, events..."
            placeholderTextColor={theme.colors.textMuted}
            autoFocus
            value={query}
            onChangeText={setQuery}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onSubmitEditing={() => saveSearch(query)}
            returnKeyType="search"
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => { triggerHaptic(); setQuery(''); }}>
              <Feather name="x" size={18} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
      </View>
      <ScrollView 
        contentContainerStyle={styles.scrollContent} 
        showsVerticalScrollIndicator={false} 
        keyboardShouldPersistTaps="handled"
      >
        
        {/* EMPTY STATE */}
        {query.length === 0 && (
          <>
            {/* RECENT SEARCHES */}
            {recent.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Recent Searches</Text>
                  <TouchableOpacity onPress={clearSearches}>
                    <Text style={styles.clearLink}>Clear</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.recentList}>
                  {recent.map((r, i) => (
                    <TouchableOpacity key={i} style={styles.recentItem} onPress={() => { triggerHaptic(); setQuery(r); }}>
                      <Feather name="clock" size={14} color={theme.colors.textSecondary} style={{marginRight: 12}} />
                      <Text style={styles.recentText}>{r}</Text>
                      <TouchableOpacity onPress={() => removeRecentItem(r)}>
                        <Feather name="x" size={14} color={theme.colors.textMuted} />
                      </TouchableOpacity>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {/* QUICK CATEGORIES */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Browse by Category</Text>
              <View style={styles.gridContainer}>
                {CATEGORIES.map((cat) => (
                  <TouchableOpacity 
                    key={cat.id} 
                    style={styles.gridItem} 
                    onPress={() => { triggerHaptic(); navigation.navigate(cat.screen === 'Meals' ? 'MainStack' : cat.screen, cat.screen === 'Meals' ? { screen: 'Meals' } : undefined); }}
                  >
                    <View style={styles.gridInner}>
                      <View style={[styles.gridIconBg, { backgroundColor: cat.color + '20' }]}>
                        {cat.iconType === 'Feather' ? (
                          <Feather name={cat.icon as any} size={24} color={cat.color} />
                        ) : (
                          <MaterialCommunityIcons name={cat.icon as any} size={24} color={cat.color} />
                        )}
                      </View>
                      <Text style={styles.gridText}>{cat.title}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* TRENDING SECTION */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Trending Now</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trendingScroll}>
                {TRENDING.map((item) => (
                  <TouchableOpacity key={item.id} style={styles.trendingCard} onPress={() => { triggerHaptic(); setQuery(item.title); }}>
                    <LinearGradient 
                      colors={theme.colors.gradient} 
                      style={styles.trendingGradient}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      opacity={0.7}
                    >
                      <Feather name="trending-up" size={14} color="#FFF" style={{marginBottom: 4}} />
                      <Text style={styles.trendingLabel}>{item.label}</Text>
                      <Text style={styles.trendingTitle}>{item.title}</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </>
        )}

        {/* LOADING STATE */}
        {isSearching && query.length > 0 && (
          <ActivityIndicator color={theme.colors.primary} style={{marginTop: 40}} />
        )}

        {/* RESULTS STATE */}
        {!isSearching && query.length > 0 && (
          <>
            {!hasResults ? (
              <View style={styles.noResults}>
                <Feather name="search" size={50} color={theme.colors.textMuted} />
                <Text style={styles.noResultsTitle}>No results for '{query}'</Text>
                <Text style={styles.noResultsSub}>Try a different keyword or browse categories.</Text>
              </View>
            ) : (
              <>
                {featureResults.length > 0 && (
                  <View style={styles.resultSection}>
                    <Text style={styles.resultHeader}>FEATURES</Text>
                    {featureResults.map((f, i) => (
                      <TouchableOpacity key={i} style={styles.resultRow} onPress={() => handleResultTap(f, 'feature')}>
                        <View style={styles.resultIconPlaceholder}>
                          <Feather name={f.icon as any} size={24} color={theme.colors.textSecondary} />
                        </View>
                        <View style={{flex: 1}}>
                          <Text style={styles.resultTitle}>{renderHighlightedText(f.title, query)}</Text>
                          <Text style={styles.resultSubtitle}>Quick access to feature</Text>
                        </View>
                        <Feather name="chevron-right" size={20} color={theme.colors.textMuted} />
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {mealResults.length > 0 && (
                  <View style={styles.resultSection}>
                    <Text style={styles.resultHeader}>MEALS</Text>
                    {mealResults.map((m, i) => (
                      <TouchableOpacity key={i} style={styles.resultRow} onPress={() => handleResultTap(m, 'meal')}>
                        <View style={styles.resultImagePlaceholder}>
                          <MaterialCommunityIcons name="food" size={28} color={theme.colors.textSecondary} />
                        </View>
                        <View style={{flex: 1}}>
                          <Text style={styles.resultTitle}>{renderHighlightedText(m.name, query)}</Text>
                          <Text style={styles.resultSubtitle}>{m.calories} kcal • {m.category || 'Lunch'}</Text>
                        </View>
                        <Feather name="chevron-right" size={20} color={theme.colors.textMuted} />
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {commResults.length > 0 && (
                  <View style={styles.resultSection}>
                    <Text style={styles.resultHeader}>COMMUNITY</Text>
                    {commResults.map((c, i) => (
                      <TouchableOpacity key={i} style={styles.resultRow} onPress={() => handleResultTap(c, 'community')}>
                        <View style={styles.resultImagePlaceholder}>
                          <Feather name="message-square" size={24} color={theme.colors.textSecondary} />
                        </View>
                        <View style={{flex: 1}}>
                          <Text style={styles.resultTitle} numberOfLines={1}>{renderHighlightedText(c.content.substring(0, 30), query)}...</Text>
                          <Text style={styles.resultSubtitle}>@{c.user_name || 'user'} • {new Date(c.created_at).toLocaleDateString()}</Text>
                        </View>
                        <Feather name="chevron-right" size={20} color={theme.colors.textMuted} />
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </>)}
          </>)}
      </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const createStyles = (theme: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rs(20),
    paddingBottom: rs(16),
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  backBtn: {
    marginRight: rs(16),
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.cardElevated,
    borderRadius: rs(26),
    paddingHorizontal: rs(16),
    height: rs(52),
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    ...Platform.select({
      ios: {
        shadowColor: theme.colors.shadow,
        shadowOffset: { width: 0, height: rs(4) },
        shadowOpacity: 0.1,
        shadowRadius: rs(8),
      },
      android: {
        elevation: 4,
      },
    }),
  },
  searchBarFocused: {
    borderColor: theme.colors.primary,
  },
  searchIcon: {
    marginRight: rs(10),
  },
  searchInput: {
    flex: 1,
    color: theme.colors.text,
    fontFamily: 'Metropolis',
    fontSize: rf(15),
  },
  scrollContent: {
    padding: rs(20),
    paddingBottom: rs(100),
  },
  section: {
    marginBottom: rs(32),
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: rs(16),
  },
  sectionTitle: {
    color: theme.colors.textSecondary,
    fontFamily: 'Metropolis',
    fontSize: rf(13),
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: rs(16),
  },
  clearLink: {
    color: theme.colors.primary,
    fontFamily: 'Metropolis',
    fontSize: rf(13),
    fontWeight: 'bold',
  },
  recentList: {
    gap: rs(12),
  },
  recentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    padding: rs(14),
    borderRadius: rs(12),
  },
  recentText: {
    flex: 1,
    color: theme.colors.text,
    fontFamily: 'Metropolis',
    fontSize: rf(14),
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  gridItem: {
    width: '48%',
    marginBottom: rs(16),
    borderRadius: rs(16),
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden',
  },
  gridInner: {
    padding: rs(16),
    alignItems: 'center',
  },
  gridIconBg: {
    width: rs(48),
    height: rs(48),
    borderRadius: rs(24),
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: rs(12),
  },
  gridText: {
    color: theme.colors.text,
    fontFamily: 'Metropolis-Bold',
    fontSize: rf(14),
  },
  trendingScroll: {
    paddingRight: rs(20),
    gap: rs(12),
  },
  trendingCard: {
    width: rs(120),
    height: rs(90),
    borderRadius: rs(16),
    overflow: 'hidden',
  },
  trendingGradient: {
    flex: 1,
    padding: rs(12),
    justifyContent: 'flex-end',
  },
  trendingLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontFamily: 'Metropolis',
    fontSize: rf(10),
    textTransform: 'uppercase',
  },
  trendingTitle: {
    color: '#FFF',
    fontFamily: 'Metropolis-Bold',
    fontSize: rf(13),
  },
  
  // Results
  noResults: {
    alignItems: 'center',
    marginTop: rs(60),
  },
  noResultsTitle: {
    color: theme.colors.text,
    fontFamily: 'PlayfairDisplay-Bold',
    fontSize: rf(20),
    marginTop: rs(16),
    marginBottom: rs(8),
  },
  noResultsSub: {
    color: theme.colors.textSecondary,
    fontFamily: 'Metropolis',
    fontSize: rf(14),
    textAlign: 'center',
  },
  resultSection: {
    marginBottom: rs(24),
  },
  resultHeader: {
    color: theme.colors.textMuted,
    fontFamily: 'Metropolis-Bold',
    fontSize: rf(11),
    letterSpacing: 1,
    marginBottom: rs(12),
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    padding: rs(12),
    borderRadius: rs(16),
    marginBottom: rs(10),
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  resultIconPlaceholder: {
    width: rs(52),
    height: rs(52),
    borderRadius: rs(12),
    backgroundColor: theme.colors.cardElevated,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: rs(14),
  },
  resultImagePlaceholder: {
    width: rs(64),
    height: rs(64),
    borderRadius: rs(12),
    backgroundColor: theme.colors.cardElevated,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: rs(14),
  },
  resultTitle: {
    color: theme.colors.text,
    fontFamily: 'Metropolis-Bold',
    fontSize: rf(15),
  },
  resultSubtitle: {
    color: theme.colors.textSecondary,
    fontFamily: 'Metropolis',
    fontSize: rf(12),
    marginTop: rs(2),
  },
});
