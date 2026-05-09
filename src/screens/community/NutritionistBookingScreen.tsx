import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Dimensions,
  Animated,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, FontAwesome5, MaterialIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';
import { addDays, format, isSameDay } from 'date-fns';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppStore } from '../../state/appStore';
import { usePlanGates } from '../../hooks/usePlanGates';
import { useTheme } from '../../theme/useTheme';

const { width } = Dimensions.get('window');

const DOCTORS = [
  { id: '1', name: 'Dr. Priya Sharma', specialty: 'Nutritionist', nextAvailable: 'Today, 4:00 PM', rating: 4.9, reviews: 127, exp: 8, days: ['Mon', 'Wed', 'Fri'], fee: 699, color: '#04825F' },
  { id: '2', name: 'Dr. Arjun Mehta', specialty: 'Fitness Coach', nextAvailable: 'Tomorrow, 10:00 AM', rating: 4.8, reviews: 94, exp: 5, days: ['Tue', 'Thu', 'Sat'], fee: 599, color: '#FF6010' },
  { id: '3', name: 'Dr. Meera Iyer', specialty: 'General Wellness', nextAvailable: 'May 5, 2:00 PM', rating: 4.9, reviews: 204, exp: 12, days: ['Mon', 'Thu', 'Sat'], fee: 799, color: '#7C3AED' },
];

const SLOTS = [
  '9:00 AM', '10:00 AM', '11:00 AM', '12:00 PM',
  '2:00 PM', '3:00 PM', '4:00 PM', '5:00 PM', '6:00 PM'
];

const generateDates = (availableDaysStr: string[]) => {
  const dayMap: Record<string, number> = { 'Sun': 0, 'Mon': 1, 'Tue': 2, 'Wed': 3, 'Thu': 4, 'Fri': 5, 'Sat': 6 };
  const allowedDays = availableDaysStr.map(d => dayMap[d]);
  
  let dates = [];
  let d = new Date();
  while(dates.length < 12) {
    if (allowedDays.includes(d.getDay())) {
      dates.push(new Date(d));
    }
    d = addDays(d, 1);
  }
  return dates;
};

export default function NutritionistBookingScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { userPlan } = useAppStore();
  const { canBookNutritionist } = usePlanGates();
  const { colors, isDark } = useTheme();

  const [selectedDoctor, setSelectedDoctor] = useState<string | null>(null);
  const [selectedMode, setSelectedMode] = useState('Video Call');
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);

  const triggerHaptic = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

  const isLockedOut = !canBookNutritionist;
  
  let statusBadge = '';
  let badgeColor = colors.textMuted;
  let btnColors: readonly [string, string, ...string[]] = isDark ? ['#035646', '#04825F'] : [colors.green || '#035646', colors.greenNeon || '#04825F'];
  let btnTextColor = '#FFF';

  if (userPlan === 'premiumPlus') {
    statusBadge = 'Unlimited Sessions';
    badgeColor = colors.purple || '#7C3AED';
    btnColors = ['#7C3AED', '#A78BFA'];
  } else if (userPlan === 'premium') {
    statusBadge = 'Premium · Sessions available';
    badgeColor = '#FBBF24';
    btnColors = ['#FBBF24', '#F59E0B'];
    btnTextColor = isDark ? '#1E1445' : '#FFF';
  } else if (userPlan === 'basic') {
    statusBadge = 'Basic · Sessions available';
    badgeColor = colors.greenNeon || '#04825F';
  }

  const renderStars = (rating: number) => (
    <View style={{ flexDirection: 'row', gap: 2, alignItems: 'center' }}>
      {[...Array(5)].map((_, i) => (
        <Ionicons 
          key={i} 
          name={i < Math.floor(rating) ? "star" : (i < rating ? "star-half" : "star-outline")} 
          size={12} 
          color="#FBBF24" 
        />
      ))}
      <Text style={{ fontSize: 11, color: colors.textMuted, marginLeft: 4, fontFamily: 'Metropolis' }}>{rating}</Text>
    </View>
  );

  const renderSlotPicker = (doc: any) => {
    const validDates = generateDates(doc.days);

    return (
      <View style={[styles.pickerContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.sectionSubtitle, { color: colors.textPrimary }]}>Choose Consultation Mode</Text>
        <View style={styles.modeRow}>
          {['📹 Video', '📞 Audio', '💬 Chat'].map(mode => (
            <TouchableOpacity 
              key={mode} 
              onPress={() => { triggerHaptic(); setSelectedMode(mode); }}
              style={[styles.modeChip, { backgroundColor: colors.surfaceHigh, borderColor: colors.border }, selectedMode === mode && { backgroundColor: doc.color, borderColor: doc.color }]}
            >
              <Text style={[styles.modeChipText, { color: colors.textSecondary }, selectedMode === mode && { color: '#FFF' }]}>{mode}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.sectionSubtitle, { color: colors.textPrimary, marginTop: 10 }]}>Select Date</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.dateScroll}>
          {validDates.map((date, i) => {
            const isSel = selectedDate && isSameDay(date, selectedDate);
            return (
              <TouchableOpacity 
                key={i}
                onPress={() => { triggerHaptic(); setSelectedDate(date); setSelectedSlot(null); }}
                style={[styles.dateCard, { backgroundColor: colors.surfaceHigh, borderColor: colors.border }, isSel && { backgroundColor: doc.color, borderColor: doc.color }]}
              >
                <Text style={[styles.dateMonth, { color: colors.textMuted }, isSel && { color: 'rgba(255,255,255,0.8)' }]}>{format(date, 'MMM')}</Text>
                <Text style={[styles.dateNum, { color: colors.textPrimary }, isSel && { color: '#FFF' }]}>{format(date, 'd')}</Text>
                <Text style={[styles.dateDay, { color: colors.textMuted }, isSel && { color: 'rgba(255,255,255,0.8)' }]}>{format(date, 'EEE')}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {selectedDate && (
          <>
            <Text style={[styles.sectionSubtitle, { color: colors.textPrimary, marginTop: 10 }]}>Select Time Slot</Text>
            <View style={styles.slotGrid}>
              {SLOTS.map((slot, i) => {
                const isSel = selectedSlot === slot;
                return (
                  <TouchableOpacity 
                    key={i}
                    onPress={() => { triggerHaptic(); setSelectedSlot(slot); }}
                    style={[styles.slotCard, { backgroundColor: colors.surfaceHigh, borderColor: colors.border }, isSel && { backgroundColor: doc.color, borderColor: doc.color }]}
                  >
                    <Text style={[styles.slotText, { color: colors.textSecondary }, isSel && { color: '#FFF', fontWeight: 'bold' }]}>{slot}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {selectedDate && selectedSlot && (
          <View style={[styles.summaryCard, { backgroundColor: colors.surfaceHigh, borderColor: doc.color }]}>
            <Text style={[styles.summaryTitle, { color: colors.textPrimary, borderBottomColor: colors.border }]}>Booking Summary</Text>
            <View style={styles.summaryRow}><Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Expert</Text><Text style={[styles.summaryValue, { color: colors.textPrimary }]}>{doc.name}</Text></View>
            <View style={styles.summaryRow}><Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Schedule</Text><Text style={[styles.summaryValue, { color: colors.textPrimary }]}>{format(selectedDate, 'MMM d')} at {selectedSlot}</Text></View>
            <View style={styles.summaryRow}><Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Fee</Text><Text style={[styles.summaryValue, { color: colors.orange || '#FF6010' }]}>₹{doc.fee}</Text></View>
            
            <TouchableOpacity 
              style={styles.proceedBtnWrapper}
              onPress={() => { triggerHaptic(); navigation.navigate('ConsultationPaymentScreen'); }}
              activeOpacity={0.8}
            >
              <LinearGradient colors={btnColors} style={styles.proceedBtn}>
                <Text style={[styles.proceedBtnText, { color: btnTextColor }]}>Confirm & Pay ₹{doc.fee}</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  if (isLockedOut) {
    return (
      <View style={[styles.fullLockContainer, { backgroundColor: colors.bg }]}>
        <View style={[styles.lockIconBadge, { backgroundColor: colors.surface }]}>
          <FontAwesome5 name="stethoscope" size={40} color={colors.greenNeon || '#04825F'} />
        </View>
        <Text style={[styles.fullLockTitle, { color: colors.textPrimary }]}>Consultations Locked</Text>
        <Text style={[styles.fullLockSub, { color: colors.textSecondary }]}>Expert consultations are exclusive to our paid community members.</Text>
        <TouchableOpacity 
          style={[styles.fullUpgradeBtn, { backgroundColor: colors.greenNeon || '#04825F' }]}
          onPress={() => { triggerHaptic(); navigation.navigate('PlanSelection'); }}
        >
          <Text style={styles.fullUpgradeBtnText}>Upgrade Now</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{marginTop: 20}} onPress={() => { triggerHaptic(); navigation.goBack(); }}>
          <Text style={{color: colors.textMuted, fontFamily: 'Metropolis', textDecorationLine: 'underline'}}>Maybe Later</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* HEADER */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 44) }]}>
        <TouchableOpacity style={[styles.backBtn, { backgroundColor: colors.surface }]} onPress={() => { triggerHaptic(); navigation.goBack(); }}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={{flex: 1}}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Book a Consultation</Text>
          <View style={[styles.statusBadgeBg, { backgroundColor: badgeColor + '15' }]}>
            <Text style={[styles.statusBadgeText, { color: badgeColor }]}>{statusBadge}</Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]} showsVerticalScrollIndicator={false}>
        <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>Top Specialists</Text>
        
        {DOCTORS.map(doc => {
          const isSelected = selectedDoctor === doc.id;

          return (
            <View key={doc.id} style={styles.doctorWrapper}>
              {/* GLASS CARD */}
              <View style={[styles.docCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                {/* Next Available Badge */}
                <View style={[styles.nextAvailableBadge, { backgroundColor: isDark ? 'rgba(4, 130, 95, 0.15)' : 'rgba(4, 130, 95, 0.1)' }]}>
                  <Text style={[styles.nextAvailableText, { color: colors.greenNeon || '#04825F' }]}>
                    Next: {doc.nextAvailable}
                  </Text>
                </View>

                <View style={styles.docRow}>
                  <View style={[styles.docAvatar, { backgroundColor: colors.surfaceHigh, borderColor: doc.color }]}>
                    <FontAwesome5 name="user-md" size={30} color={doc.color} />
                  </View>
                  <View style={styles.docInfo}>
                    <Text style={[styles.docName, { color: colors.textPrimary }]}>{doc.name}</Text>
                    <Text style={[styles.docSpecialty, { color: colors.textSecondary }]}>{doc.specialty}</Text>
                    {renderStars(doc.rating)}
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[styles.feeText, { color: colors.orange || '#FF6010' }]}>₹{doc.fee}</Text>
                    <Text style={{ fontSize: 10, color: colors.textMuted, fontFamily: 'Metropolis' }}>per session</Text>
                  </View>
                </View>

                <View style={styles.docStatsRow}>
                  <View style={styles.statItem}>
                    <Ionicons name="briefcase-outline" size={14} color={colors.textMuted} />
                    <Text style={[styles.statText, { color: colors.textMuted }]}>{doc.exp} yrs exp</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Ionicons name="chatbubbles-outline" size={14} color={colors.textMuted} />
                    <Text style={[styles.statText, { color: colors.textMuted }]}>{doc.reviews} reviews</Text>
                  </View>
                </View>

                <TouchableOpacity 
                  style={styles.bookBtnWrapper}
                  onPress={() => {
                    triggerHaptic();
                    setSelectedDoctor(isSelected ? null : doc.id);
                    setSelectedDate(null);
                    setSelectedSlot(null);
                  }}
                  activeOpacity={0.8}
                >
                  <LinearGradient colors={isSelected ? [colors.surfaceHigh, colors.surface] : btnColors} style={styles.bookBtn}>
                    <Text style={[styles.bookBtnText, { color: isSelected ? colors.textPrimary : btnTextColor }]}>
                      {isSelected ? 'Cancel' : 'Book Now'}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>

              {/* Expansion */}
              {isSelected && renderSlotPicker(doc)}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 15, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 15 },
  headerTitle: { fontFamily: 'PlayfairDisplay', fontSize: 24, fontWeight: 'bold' },
  statusBadgeBg: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, marginTop: 4 },
  statusBadgeText: { fontFamily: 'Metropolis-SemiBold', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
  
  scrollContent: { paddingHorizontal: 20, paddingTop: 20 },
  sectionHeading: { fontFamily: 'PlayfairDisplay', fontSize: 18, fontWeight: 'bold', marginBottom: 15 },
  
  doctorWrapper: { marginBottom: 20 },
  docCard: { borderRadius: 24, padding: 20, borderWidth: 1, overflow: 'hidden' },
  
  nextAvailableBadge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, marginBottom: 15 },
  nextAvailableText: { fontFamily: 'Metropolis-SemiBold', fontSize: 11 },
  
  docRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
  docAvatar: { width: 64, height: 64, borderRadius: 32, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginRight: 15 },
  docInfo: { flex: 1 },
  docName: { fontFamily: 'PlayfairDisplay', fontSize: 18, fontWeight: 'bold', marginBottom: 2 },
  docSpecialty: { fontFamily: 'Metropolis', fontSize: 13, marginBottom: 4 },
  
  feeText: { fontFamily: 'Metropolis-Bold', fontSize: 18 },
  
  docStatsRow: { flexDirection: 'row', gap: 15, marginBottom: 20 },
  statItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statText: { fontFamily: 'Metropolis', fontSize: 12 },
  
  bookBtnWrapper: { height: 48, borderRadius: 16, overflow: 'hidden' },
  bookBtn: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bookBtnText: { fontFamily: 'Metropolis-Bold', fontSize: 15 },
  
  // Picker
  pickerContainer: { marginTop: -20, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, padding: 20, borderLeftWidth: 1, borderRightWidth: 1, borderBottomWidth: 1, paddingTop: 30 },
  sectionSubtitle: { fontFamily: 'Metropolis-SemiBold', fontSize: 14, marginBottom: 12 },
  modeRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  modeChip: { flex: 1, marginHorizontal: 4, paddingVertical: 10, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
  modeChipText: { fontFamily: 'Metropolis', fontSize: 12 },
  
  dateScroll: { marginBottom: 20 },
  dateCard: { width: 60, height: 80, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  dateMonth: { fontFamily: 'Metropolis', fontSize: 10, marginBottom: 4 },
  dateNum: { fontFamily: 'Metropolis-Bold', fontSize: 20, marginBottom: 2 },
  dateDay: { fontFamily: 'Metropolis', fontSize: 10 },
  
  slotGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  slotCard: { width: '30%', paddingVertical: 12, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
  slotText: { fontFamily: 'Metropolis', fontSize: 13 },
  
  summaryCard: { padding: 16, borderRadius: 16, borderWidth: 1 },
  summaryTitle: { fontFamily: 'PlayfairDisplay', fontSize: 16, fontWeight: 'bold', marginBottom: 12, borderBottomWidth: 1, paddingBottom: 8 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  summaryLabel: { fontFamily: 'Metropolis', fontSize: 13 },
  summaryValue: { fontFamily: 'Metropolis-SemiBold', fontSize: 13 },
  
  proceedBtnWrapper: { height: 50, borderRadius: 16, overflow: 'hidden', marginTop: 15 },
  proceedBtn: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  proceedBtnText: { fontFamily: 'Metropolis-Bold', fontSize: 16 },

  // Lock
  fullLockContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  lockIconBadge: { width: 100, height: 100, borderRadius: 50, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  fullLockTitle: { fontFamily: 'PlayfairDisplay', fontSize: 26, fontWeight: 'bold', marginBottom: 12, textAlign: 'center' },
  fullLockSub: { fontFamily: 'Metropolis', fontSize: 15, textAlign: 'center', marginBottom: 30, lineHeight: 22 },
  fullUpgradeBtn: { paddingHorizontal: 40, paddingVertical: 16, borderRadius: 25, width: '100%', alignItems: 'center' },
  fullUpgradeBtnText: { color: '#FFF', fontFamily: 'Metropolis-Bold', fontSize: 16 },
});
