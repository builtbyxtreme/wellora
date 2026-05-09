import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  LayoutAnimation,
  Platform,
  UIManager,
  Linking,
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

import { useTheme } from '../../theme/useTheme';
import { rs, rf, ICON, RADIUS, SPACING } from '../../utils/responsive';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const FAQ_DATA = [
  {
    q: 'How do I change my meal plan?',
    a: 'Go to Account > My Plan > Change Plan and select your preferred tier.',
  },
  {
    q: 'When will my meals be delivered?',
    a: 'Meals are delivered between 7–9 AM for breakfast and 12–2 PM for lunch and dinner.',
  },
  {
    q: 'How is my Aura Score calculated?',
    a: 'Your Aura Score is based on nutrition compliance, hydration, activity, and sleep quality.',
  },
  {
    q: 'Can I pause my subscription?',
    a: 'Yes. Go to Account > My Plan > Pause Plan. You can pause for up to 7 days.',
  },
  {
    q: 'How do I contact support?',
    a: "Use the 'Contact Us' button below or email support@wellora.in",
  },
];

const CATEGORIES = [
  { id: '1', label: 'Getting Started', icon: 'flag-outline' },
  { id: '2', label: 'My Plan', icon: 'calendar-outline' },
  { id: '3', label: 'Meals', icon: 'restaurant-outline' },
  { id: '4', label: 'Payments', icon: 'card-outline' },
  { id: '5', label: 'Account', icon: 'person-outline' },
  { id: '6', label: 'Technical', icon: 'construct-outline' },
];

function FAQItem({ question, answer, colors }: { question: string, answer: string, colors: any }) {
  const [expanded, setExpanded] = useState(false);

  const toggle = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded(!expanded);
  };

  return (
    <View style={[styles.faqCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <TouchableOpacity onPress={toggle} style={styles.faqHeader} activeOpacity={0.7}>
        <Text style={[styles.faqQuestion, { color: colors.textPrimary }]}>{question}</Text>
        <Ionicons 
          name={expanded ? 'chevron-up' : 'chevron-down'} 
          size={ICON.xs} 
          color={colors.textMuted} 
        />
      </TouchableOpacity>
      {expanded && (
        <View style={styles.faqAnswerContainer}>
          <Text style={[styles.faqAnswer, { color: colors.textSecondary }]}>{answer}</Text>
        </View>
      )}
    </View>
  );
}

export default function HelpCentreScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();

  const handleContact = (type: 'chat' | 'email' | 'call') => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (type === 'chat') {
      navigation.navigate('ChatbotScreen');
    } else if (type === 'email') {
      Linking.openURL('mailto:support@wellora.in');
    } else if (type === 'call') {
      Linking.openURL('tel:+919999999999');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <StatusBar 
        backgroundColor={colors.background} 
        barStyle={isDark ? 'light-content' : 'dark-content'} 
        translucent={false}
      />
      <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={ICON.md} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Help Centre</Text>
        <View style={{ width: ICON.md }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        
        {/* SEARCH BAR */}
        <View style={[styles.searchContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Feather name="search" size={20} color={colors.textMuted} style={{ marginRight: 10 }} />
          <TextInput
            placeholder="Search help articles..."
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.textPrimary }]}
          />
        </View>

        {/* QUICK CATEGORIES */}
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false} 
          contentContainerStyle={styles.categoryScroll}
        >
          {CATEGORIES.map((cat) => (
            <TouchableOpacity 
              key={cat.id} 
              style={[styles.categoryChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
            >
              <Ionicons name={cat.icon as any} size={18} color={colors.primary} style={{ marginRight: 8 }} />
              <Text style={[styles.categoryLabel, { color: colors.textPrimary }]}>{cat.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* FAQ SECTION */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Frequently Asked Questions</Text>
          {FAQ_DATA.map((item, index) => (
            <FAQItem key={index} question={item.q} answer={item.a} colors={colors} />
          ))}
        </View>

        {/* CONTACT US SECTION */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Still need help?</Text>
          
          <TouchableOpacity 
            style={[styles.contactBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => handleContact('chat')}
          >
            <View style={[styles.iconBox, { backgroundColor: `${colors.primary}15` }]}>
              <MaterialCommunityIcons name="chat-processing-outline" size={24} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.contactTitle, { color: colors.textPrimary }]}>Chat with Us</Text>
              <Text style={[styles.contactSub, { color: colors.textMuted }]}>Speak to our support team live</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.border} />
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.contactBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => handleContact('email')}
          >
            <View style={[styles.iconBox, { backgroundColor: '#7C3AED15' }]}>
              <Feather name="mail" size={22} color="#7C3AED" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.contactTitle, { color: colors.textPrimary }]}>Email Support</Text>
              <Text style={[styles.contactSub, { color: colors.textMuted }]}>Get a response within 24 hours</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.border} />
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.contactBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => handleContact('call')}
          >
            <View style={[styles.iconBox, { backgroundColor: `${colors.success}15` }]}>
              <Feather name="phone" size={22} color={colors.success} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.contactTitle, { color: colors.textPrimary }]}>Call Us</Text>
              <Text style={[styles.contactSub, { color: colors.textMuted }]}>Available 9 AM – 6 PM</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.border} />
          </TouchableOpacity>
        </View>

      </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
  },
  headerTitle: {
    fontFamily: 'PlayfairDisplay',
    fontSize: rf(20),
    fontWeight: 'bold',
  },
  backBtn: {
    padding: 4,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: SPACING.md,
    marginVertical: SPACING.sm,
    paddingHorizontal: 15,
    height: rs(50),
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontFamily: 'Metropolis',
    fontSize: rf(14),
  },
  categoryScroll: {
    paddingLeft: SPACING.md,
    paddingVertical: SPACING.sm,
    paddingRight: SPACING.sm,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    marginRight: 10,
    borderWidth: 1,
  },
  categoryLabel: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: rf(12),
  },
  section: {
    paddingHorizontal: SPACING.md,
    marginTop: SPACING.lg,
  },
  sectionTitle: {
    fontFamily: 'PlayfairDisplay',
    fontSize: rf(18),
    fontWeight: 'bold',
    marginBottom: SPACING.md,
  },
  faqCard: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: 10,
    overflow: 'hidden',
  },
  faqHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SPACING.md,
  },
  faqQuestion: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: rf(14),
    flex: 1,
    marginRight: 10,
  },
  faqAnswerContainer: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.md,
  },
  faqAnswer: {
    fontFamily: 'Metropolis',
    fontSize: rf(13),
    lineHeight: rf(20),
  },
  contactBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: 12,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  contactTitle: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: rf(15),
    marginBottom: 2,
  },
  contactSub: {
    fontFamily: 'Metropolis',
    fontSize: rf(12),
  },
});
