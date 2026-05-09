import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList,
  KeyboardAvoidingView, Platform, StyleSheet, Animated,
  ScrollView, Pressable, Dimensions,
  StatusBar
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { format } from 'date-fns';
import { BlurView } from 'expo-blur';

import { useAppStore } from '../../state/appStore';
import { useTheme } from '../../theme/useTheme';
import { FCAColors } from '../../theme/colors';
import { rs, FONT, SPACING, RADIUS, ICON } from '../../utils/responsive';
import { PressableButton } from '../../components/PressableButton';
import { askNori, ChatMessage, NoriContext } from '../../lib/gemini';
import { useTokenGuard } from '../../hooks/useTokenGuard';

const SCREEN_W = Dimensions.get('window').width;

// ─── Suggested Prompts ────────────────────────────────────────────────────────

const SUGGESTED_PROMPTS = [
  { icon: 'restaurant',           label: "What should I eat today?", lib: 'material' },
  { icon: 'bar-chart-outline',    label: 'How are my calories?',     lib: 'ion' },
  { icon: 'local-fire-department',label: 'My streak status',         lib: 'material' },
  { icon: 'auto-awesome',         label: 'How to boost Aura Score?', lib: 'material' },
  { icon: 'medical-services',     label: 'Book a nutritionist',      lib: 'material' },
  { icon: 'water-outline',        label: 'Hydration tips',           lib: 'ion' },
];

// ─── Simple inline markdown renderer ─────────────────────────────────────────

function MarkdownText({ text = '', style }: { text: string; style?: any }) {
  const lines = (text || '').split('\n');
  return (
    <View style={{ gap: rs(3) }}>
      {lines.map((line, i) => {
        const isBullet = /^[-•*] /.test(line);
        const content  = isBullet ? line.replace(/^[-•*] /, '') : line;

        // Parse **bold** inline
        const parts = content.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
        const rendered = parts.map((part, j) => {
          if (/^\*\*[^*]+\*\*$/.test(part)) {
            return (
              <Text key={j} style={[style, { fontFamily: 'Metropolis-SemiBold' }]}>
                {part.slice(2, -2)}
              </Text>
            );
          }
          if (/^\*[^*]+\*$/.test(part)) {
            return (
              <Text key={j} style={[style, { fontFamily: 'Metropolis', fontStyle: 'italic' }]}>
                {part.slice(1, -1)}
              </Text>
            );
          }
          return <Text key={j} style={style}>{part}</Text>;
        });

        return (
          <View key={i} style={{ flexDirection: 'row', gap: SPACING.xs }}>
            {isBullet && <Text style={[style, { color: colors.success }]}>•</Text>}
            <Text style={[style, { flex: 1 }]}>{rendered}</Text>
          </View>
        );
      })}
    </View>
  );
}

// ─── Typing Indicator ─────────────────────────────────────────────────────────

const TypingIndicator = () => {
  const { colors } = useTheme();
  const dots = [
    useRef(new Animated.Value(0)).current,
    useRef(new Animated.Value(0)).current,
    useRef(new Animated.Value(0)).current,
  ];
  useEffect(() => {
    dots.forEach((dot, i) => {
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 200),
          Animated.timing(dot, { toValue: -6, duration: 300, useNativeDriver: true }),
          Animated.timing(dot, { toValue: 0,  duration: 300, useNativeDriver: true }),
          Animated.delay(300),
        ])
      ).start();
    });
  }, []);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: rs(6), paddingVertical: rs(6) }}>
      {dots.map((dot, i) => (
        <Animated.View key={i} style={{
          width: rs(6), height: rs(6), borderRadius: rs(3),
          backgroundColor: colors.primary,
          transform: [{ translateY: dot }],
        }} />
      ))}
    </View>
  );
};

// ─── Nori Avatar ─────────────────────────────────────────────────────────────

const NoriAvatar = ({ size = rs(34) }: { size?: number }) => {
  const { colors } = useTheme();
  return (
    <LinearGradient
      colors={colors.gradient as any}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}
    >
      <MaterialIcons name="spa" size={size * 0.55} color="#FFF" />
    </LinearGradient>
  );
};

// ─── Floating Nori (empty state) ──────────────────────────────────────────────

const FloatingNori = () => {
  const { colors } = useTheme();
  const translateY = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(translateY, { toValue: -10, duration: 1600, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 0,   duration: 1600, useNativeDriver: true }),
      ])
    ).start();
  }, []);
  return (
    <Animated.View style={{ transform: [{ translateY }] }}>
      <LinearGradient
        colors={colors.gradient as any}
        style={{ width: rs(88), height: rs(88), borderRadius: rs(44), alignItems: 'center', justifyContent: 'center' }}
      >
        <MaterialIcons name="spa" size={rs(44)} color="#FFF" />
      </LinearGradient>
    </Animated.View>
  );
};

// ─── Typewriter hook ──────────────────────────────────────────────────────────

function useTypewriter(fullText: string, speed = 12, enabled = true): string {
  const [displayed, setDisplayed] = useState('');
  useEffect(() => {
    if (!enabled) {
      setDisplayed(fullText || '');
      return;
    }
    setDisplayed('');
    if (!fullText) return;
    let i = 0;
    const timer = setInterval(() => {
      i++;
      setDisplayed(fullText.slice(0, i));
      if (i >= fullText.length) clearInterval(timer);
    }, speed);
    return () => clearInterval(timer);
  }, [fullText, enabled]);
  return displayed;
}

// ─── Message Bubble ───────────────────────────────────────────────────────────

interface BubbleProps {
  message: {
    id: string; text: string; isUser: boolean;
    timestamp: string; isTyping?: boolean; isLatestBot?: boolean;
  };
  colors: any;
  isDark?: boolean;
}

function MessageBubble({ message, colors, isDark }: BubbleProps) {
  const typewriterText = useTypewriter(message.text || '', 10, !!message.isLatestBot);
  const displayText = message.isLatestBot ? typewriterText : (message.text || '');

  // Add entry animation
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 250, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 250, useNativeDriver: true })
    ]).start();
  }, []);

  return (
    <Animated.View style={[styles.bubbleRow, message.isUser && styles.bubbleRowRight, { opacity, transform: [{ translateY }] }]}>
      {!message.isUser && (
        <View style={styles.avatarWrap}>
          <NoriAvatar size={rs(30)} />
        </View>
      )}

      {message.isUser ? (
        <LinearGradient
          colors={colors.gradient as any}
          style={[styles.bubble, styles.bubbleUser]}
        >
          <Text style={styles.bubbleTextUser}>{message.text}</Text>
          <Text style={[styles.timestamp, { color: 'rgba(255,255,255,0.55)' }]}>
            {format(new Date(message.timestamp), 'h:mm a')}
          </Text>
        </LinearGradient>
      ) : (
        <View style={{ borderRadius: rs(18), borderTopLeftRadius: rs(2), overflow: 'hidden' }}>
          <BlurView
            intensity={Platform.OS === 'ios' ? 40 : 100}
            tint={isDark ? "dark" : "light"}
            style={[styles.bubble, styles.bubbleBot, { backgroundColor: isDark ? 'rgba(30, 20, 69, 0.4)' : 'rgba(255, 255, 255, 0.6)' }]}
          >
            {message.isTyping ? (
              <TypingIndicator />
            ) : (
              <MarkdownText text={displayText} style={[styles.bubbleTextBot, { color: colors.text }]} />
            )}
            <Text style={[styles.timestamp, { color: colors.textMuted }]}>
              {format(new Date(message.timestamp), 'h:mm a')}
            </Text>
          </BlurView>
        </View>
      )}
    </Animated.View>
  );
}

// ─── Animated Send Button ──────────────────────────────────────────────────────

const AnimatedPressableSendButton = ({ inputText, isTyping, isLimitReached, handleSend, colors }: any) => {
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (inputText.trim() && !isTyping && !isLimitReached) {
      Animated.loop(
        Animated.sequence([
          Animated.spring(scale, { toValue: 1.1, useNativeDriver: true, tension: 100, friction: 5 }),
          Animated.spring(scale, { toValue: 1.0, useNativeDriver: true, tension: 100, friction: 5 }),
        ])
      ).start();
    } else {
      scale.stopAnimation();
      scale.setValue(1);
    }
  }, [inputText, isTyping, isLimitReached]);

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <PressableButton
        style={[
          styles.sendBtn,
          { opacity: (!inputText.trim() || isTyping || isLimitReached) ? 0.4 : 1 },
        ]}
        onPress={() => handleSend(inputText)}
        disabled={!inputText.trim() || isTyping || isLimitReached}
      >
        <LinearGradient colors={colors.gradient as any} style={styles.sendBtnGrad}>
          {isTyping
            ? <Ionicons name="ellipsis-horizontal" size={ICON.sm} color="#FFF" />
            : <Ionicons name="arrow-up" size={ICON.sm} color="#FFF" />}
        </LinearGradient>
      </PressableButton>
    </Animated.View>
  );
};

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function ChatbotScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();

  const {
    userPlan, userId, userName, streakDays, auraScore,
  } = useAppStore();

  const todayCalories  = useAppStore((s: any) => s.todayCalories  ?? 0);
  const calorieGoal    = useAppStore((s: any) => s.calorieGoal    ?? 2000);

  const firstName = userName ? userName.split(' ')[0] : 'there';

  const {
    remaining,
    planLimit,
    isUnlimited,
    isLimitReached,
    countdownText,
    checkCanSend,
    tokensUsed,
  } = useTokenGuard();

  const usedPct = isUnlimited ? 0 : Math.min((tokensUsed / (planLimit as number)) * 100, 100);

  const [messages, setMessages]   = useState<any[]>([]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping]   = useState(false);
  const [latestBotId, setLatestBotId] = useState<string | null>(null);
  const [geminiHistory, setGeminiHistory] = useState<ChatMessage[]>([]);

  const flatListRef = useRef<FlatList>(null);
  const progressBarWidth = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(progressBarWidth, { toValue: usedPct, friction: 6, tension: 40, useNativeDriver: false }).start();
  }, [usedPct]);

  const barColor = progressBarWidth.interpolate({
    inputRange: [0, 60, 85, 100],
    outputRange: [colors.success, colors.success, colors.accent, '#EF4444'],
    extrapolate: 'clamp',
  });

  // ── Send ────────────────────────────────────────────────────────────────────

  const handleSend = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isTyping) return;
    
    setIsTyping(true);
    
    // Check tokens server-side using the guard hook
    const canSend = await checkCanSend();
    if (!canSend) {
      setIsTyping(false);
      return;
    }
    
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const userMsg = {
      id: Date.now().toString(),
      text: trimmed,
      isUser: true,
      timestamp: new Date().toISOString(),
    };
    setMessages(prev => [userMsg, ...prev]);
    setInputText('');

    // Add to Gemini history
    const newHistory: ChatMessage[] = [
      ...geminiHistory,
      { role: 'user', parts: [{ text: trimmed }] },
    ];

    const context: NoriContext = {
      userName, plan: userPlan ?? '', todayCalories,
      calorieGoal, streakDays, auraScore,
    };

    // Typing placeholder
    const typingId = (Date.now() + 1).toString();
    setMessages(prev => [{ id: typingId, text: '', isUser: false, timestamp: new Date().toISOString(), isTyping: true }, ...prev]);

    try {
      const response = await askNori(trimmed, geminiHistory, context);

      setMessages(prev => prev.filter(m => m.id !== typingId));

      const botId = (Date.now() + 2).toString();
      setLatestBotId(botId);
      const botMsg = {
        id: botId, text: response, isUser: false,
        timestamp: new Date().toISOString(), isLatestBot: true,
      };
      setMessages(prev => [botMsg, ...prev]);

      // Update Gemini history
      setGeminiHistory([
        ...newHistory,
        { role: 'model', parts: [{ text: response }] },
      ]);
    } catch {
      setMessages(prev => prev.filter(m => m.id !== typingId));
      const errMsg = {
        id: (Date.now() + 2).toString(), isUser: false,
        text: "I'm having a moment 🌿 Please try again in a bit!",
        timestamp: new Date().toISOString(),
      };
      setMessages(prev => [errMsg, ...prev]);
    } finally {
      setIsTyping(false);
    }
  }, [isTyping, checkCanSend, geminiHistory, userPlan, todayCalories, calorieGoal, streakDays, auraScore, userName]);

  // ── Render ──────────────────────────────────────────────────────────────────

  const hasMessages = messages.length > 0;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <StatusBar 
        backgroundColor={colors.background} 
        barStyle={isDark ? 'light-content' : 'dark-content'} 
        translucent={false}
      />

      {/* Header */}
      <LinearGradient
        colors={colors.gradient as any}
        style={[styles.header, { paddingTop: insets.top + rs(8) }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBack}>
          <Ionicons name="arrow-back" size={ICON.md} color="#FFF" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <View style={{ position: 'relative' }}>
            <NoriAvatar size={rs(36)} />
            <View style={styles.onlineDot} />
          </View>
          <View>
            <Text style={styles.headerName}>Nori</Text>
            <Text style={styles.headerStatus}>Your Wellora AI · Online</Text>
          </View>
        </View>
        <View style={{ width: ICON.md + rs(6) }} />
      </LinearGradient>

      {/* Token bar */}
      {!isUnlimited && !isLimitReached && (
        <View style={{ width: '100%', height: 2, backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }}>
          <Animated.View style={[{ height: '100%', width: progressBarWidth.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }), backgroundColor: barColor }]} />
        </View>
      )}

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : rs(20)}
      >
        {/* Messages / Empty state */}
        {!hasMessages ? (
          <ScrollView contentContainerStyle={styles.emptyState} showsVerticalScrollIndicator={false}>
            <FloatingNori />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              Hey {firstName}! I'm Nori 🌿
            </Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              Your personal health & nutrition assistant.
            </Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              Ask me anything about your meals, goals, or Aura Score.
            </Text>
            <View style={styles.suggestionGrid}>
              {SUGGESTED_PROMPTS.map((p, i) => (
                <PressableButton
                  key={i}
                  style={[styles.suggestionChip, { backgroundColor: colors.card, borderColor: colors.border }]}
                  onPress={() => handleSend(p.label)}
                >
                  {p.lib === 'material'
                    ? <MaterialIcons name={p.icon as any} size={ICON.sm} color={colors.primary} />
                    : <Ionicons name={p.icon as any} size={ICON.sm} color={colors.primary} />}
                  <Text style={[styles.suggestionText, { color: colors.text }]}>{p.label}</Text>
                </PressableButton>
              ))}
            </View>
          </ScrollView>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={item => item.id}
            renderItem={({ item }) => (
              <MessageBubble
                message={{ ...item, isLatestBot: item.id === latestBotId }}
                colors={colors}
                isDark={isDark}
              />
            )}
            inverted
            contentContainerStyle={{ 
              paddingHorizontal: SPACING.md, 
              paddingTop: 16,
              paddingBottom: 16, 
              gap: SPACING.md 
            }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          />
        )}

        {/* Input bar or Limit Reached */}
        {isLimitReached ? (
          <View style={{
            margin: SPACING.lg,
            backgroundColor: colors.card,
            borderRadius: RADIUS.lg,
            padding: SPACING.lg,
            borderWidth: 1.5,
            borderColor: `${colors.accent}40`,
          }}>
            <MaterialIcons name="schedule" size={ICON.lg} color={colors.accent}
              style={{ alignSelf: 'center', marginBottom: SPACING.sm }} />
            <Text style={{ fontFamily: 'Metropolis-SemiBold', fontSize: FONT.lg,
              color: colors.text, textAlign: 'center' }}>
              Daily limit reached
            </Text>
            <Text style={{ fontFamily: 'Metropolis', fontSize: FONT.sm,
              color: colors.textSecondary, textAlign: 'center', marginTop: SPACING.xs }}>
              Your daily limit resets in {countdownText}
            </Text>
            <Text style={{ fontFamily: 'Metropolis', fontSize: FONT.xs,
              color: colors.textMuted, textAlign: 'center', marginTop: SPACING.xs }}>
              Limit resets 24 hours after first message of each session
            </Text>
          </View>
        ) : (
          <BlurView 
            intensity={Platform.OS === 'ios' ? 70 : 100}
            tint={isDark ? "dark" : "light"}
            style={[styles.inputBar, {
              borderTopColor: colors.border,
              paddingBottom: insets.bottom + 8,
              backgroundColor: isDark ? 'rgba(10, 15, 30, 0.7)' : 'rgba(255, 255, 255, 0.7)',
            }]}
          >
            <View style={[styles.inputWrap, { backgroundColor: isDark ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.5)', borderColor: colors.border }]}>
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="Ask Nori anything..."
                placeholderTextColor={colors.textMuted}
                value={inputText}
                onChangeText={setInputText}
                multiline
                maxLength={500}
                editable={!isLimitReached}
                onSubmitEditing={() => handleSend(inputText)}
                returnKeyType="send"
                blurOnSubmit
              />
            </View>
            <AnimatedPressableSendButton
              inputText={inputText}
              isTyping={isTyping}
              isLimitReached={isLimitReached}
              handleSend={handleSend}
              colors={colors}
            />
          </BlurView>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: { flex: 1 },

  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: SPACING.md, paddingBottom: SPACING.md, gap: SPACING.sm,
  },
  headerBack: { padding: rs(6) },
  headerCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  headerName: { fontFamily: 'PlayfairDisplay', fontSize: FONT.lg, color: '#FFF' },
  headerStatus: { fontFamily: 'Metropolis', fontSize: FONT.xs, color: 'rgba(255,255,255,0.65)' },
  onlineDot: {
    position: 'absolute', bottom: 0, right: 0,
    width: rs(10), height: rs(10), borderRadius: rs(5),
    backgroundColor: '#4ADE80', borderWidth: 1.5, borderColor: '#0D1F12',
  },


  upgradeChip: { marginTop: rs(6) },
  upgradeChipText: { fontFamily: 'Metropolis-SemiBold', fontSize: FONT.xs, color: '#E94560' },

  emptyState: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl, gap: SPACING.md },
  emptyTitle: { fontFamily: 'PlayfairDisplay', fontSize: FONT.h3, textAlign: 'center', marginTop: SPACING.md },
  emptySub: { fontFamily: 'Metropolis', fontSize: FONT.md, textAlign: 'center', lineHeight: FONT.md * 1.6 },
  suggestionGrid: { width: '100%', gap: SPACING.sm, marginTop: SPACING.sm },
  suggestionChip: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.sm,
    borderWidth: 1, borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm + rs(2),
  },
  suggestionText: { fontFamily: 'Metropolis', fontSize: FONT.md, flex: 1 },

  bubbleRow: {
    flexDirection: 'row', alignItems: 'flex-end', gap: SPACING.sm,
    paddingHorizontal: SPACING.md, marginBottom: SPACING.sm,
  },
  bubbleRowRight: { flexDirection: 'row-reverse' },
  avatarWrap: { paddingBottom: rs(18), flexShrink: 0 },
  bubble: {
    maxWidth: SCREEN_W * 0.78,
    minWidth: rs(80),
    padding: SPACING.md,
  },
  bubbleUser: {
    borderRadius: rs(18),
    borderBottomRightRadius: rs(2),
    alignSelf: 'flex-end',
  },
  bubbleBot: {
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)',
    alignSelf: 'flex-start',
  },
  bubbleTextUser: { fontFamily: 'Metropolis', fontSize: FONT.md, color: '#FFF', lineHeight: FONT.md * 1.5, flexShrink: 1, flexWrap: 'wrap' },
  bubbleTextBot: { fontFamily: 'Metropolis', fontSize: FONT.md, lineHeight: FONT.md * 1.55, flexShrink: 1, flexWrap: 'wrap' },
  timestamp: { fontFamily: 'Metropolis', fontSize: FONT.xs - rs(1), marginTop: rs(4), alignSelf: 'flex-end' },

  inputBar: {
    flexDirection: 'row', alignItems: 'flex-end', gap: SPACING.sm,
    paddingHorizontal: SPACING.md, paddingTop: SPACING.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  inputWrap: {
    flex: 1, borderWidth: 1, borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm,
    maxHeight: rs(120),
  },
  input: { fontFamily: 'Metropolis', fontSize: FONT.md, maxHeight: rs(100) },
  sendBtn: { marginBottom: rs(2) },
  sendBtnGrad: {
    width: rs(44), height: rs(44), borderRadius: rs(22),
    alignItems: 'center', justifyContent: 'center',
  },
});
