import React, { useState, useRef, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  Animated,
  ActivityIndicator,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import Slider from '@react-native-community/slider';
import { format, addWeeks } from 'date-fns';

import { supabase, updateUserProfile } from '../../lib/supabase';
import { useAppStore, DietPlan } from '../../state/appStore';
import { calculateTDEE, generateDietPlan } from '../../lib/nutritionUtils';

export default function GoalSetupScreen() {
  const navigation = useNavigation<any>();
  const { userId, userPlan, setDietPlan, isTrialActive } = useAppStore();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  // -- Step 1 State --
  const [age, setAge] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'other'>('male');
  const [activity, setActivity] = useState<'sedentary' | 'light' | 'moderate' | 'active' | 'very_active'>('sedentary');

  // -- Step 2 State --
  const [goalType, setGoalType] = useState<'lose' | 'gain' | 'bulk' | 'maintain'>('lose');

  // -- Step 3 State --
  const [targetWeight, setTargetWeight] = useState<number>(0);
  const [weeklyPace, setWeeklyPace] = useState(0.4);

  // Populate initial state if available
  useEffect(() => {
    const fetchProfile = async () => {
      if (!userId) return;
      try {
        const { data } = await supabase.from('users_profile').select('*').eq('id', userId).single();
        if (data) {
          if (data.age) setAge(data.age.toString());
          if (data.height) setHeight(data.height.toString());
          if (data.weight) {
            setWeight(data.weight.toString());
            setTargetWeight(data.weight);
          }
          if (data.gender) setGender(data.gender.toLowerCase() as any);
          if (data.activity_level) {
            const mapAct: Record<string, any> = {
              'Sedentary': 'sedentary', 'Lightly Active': 'light', 'Moderately Active': 'moderate', 'Very Active': 'active'
            };
            setActivity(mapAct[data.activity_level] || 'sedentary');
          }
        }
      } catch (e) {
        // silent
      }
    };
    fetchProfile();
  }, [userId]);

  const handleNext = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (step === 1) {
      if (!age || !height || !weight) return; // basic validation
      if (targetWeight === 0) setTargetWeight(parseFloat(weight));
    }
    if (step < 4) setStep(step + 1);
  };

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (step > 1) setStep(step - 1);
    else navigation.goBack();
  };

  const handleSave = async (planData: DietPlan) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLoading(true);
    try {
      if (userId) {
        // map activity back to DB
        const mapToDb = {
          'sedentary': 'Sedentary',
          'light': 'Lightly Active',
          'moderate': 'Moderately Active',
          'active': 'Very Active',
          'very_active': 'Very Active'
        };
        const dbGoal = goalType === 'lose' ? 'reduce_weight' : goalType === 'gain' ? 'gain_weight' : goalType === 'bulk' ? 'bulking' : 'maintain_weight';
        await updateUserProfile(userId, {
          age: parseInt(age),
          height: parseFloat(height),
          weight: parseFloat(weight),
          gender: gender === 'male' ? 'Male' : gender === 'female' ? 'Female' : 'Other',
          activity_level: mapToDb[activity],
          goal_type: dbGoal
        });
      }
      setDietPlan(planData);
      navigation.goBack();
    } catch (e) {
      console.log(e);
    } finally {
      setLoading(false);
    }
  };

  // --- RENDERING ---

  const renderStep1 = () => (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <Text style={styles.title}>Tell us about yourself 🌿</Text>
      
      <View style={styles.inputGroup}>
        <TextInput style={styles.input} placeholder="Age" placeholderTextColor="#7B6FA8" keyboardType="numeric" value={age} onChangeText={setAge} />
        <TextInput style={styles.input} placeholder="Height (cm)" placeholderTextColor="#7B6FA8" keyboardType="numeric" value={height} onChangeText={setHeight} />
        <TextInput style={styles.input} placeholder="Current Weight (kg)" placeholderTextColor="#7B6FA8" keyboardType="numeric" value={weight} onChangeText={setWeight} />
      </View>

      <View style={styles.pillGroup}>
        {['male', 'female', 'other'].map(g => (
          <TouchableOpacity key={g} style={[styles.pill, gender === g && styles.pillActive]} onPress={() => { Haptics.selectionAsync(); setGender(g as any); }}>
            <Text style={[styles.pillText, gender === g && styles.pillTextActive]}>{g.charAt(0).toUpperCase() + g.slice(1)}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.sectionLabel}>Activity Level</Text>
      {[
        { id: 'sedentary', icon: '🪑', title: 'Sedentary', sub: 'Little or no exercise' },
        { id: 'light', icon: '🚶', title: 'Light', sub: '1–3 days/week' },
        { id: 'moderate', icon: '🏃', title: 'Moderate', sub: '3–5 days/week' },
        { id: 'active', icon: '💪', title: 'Active', sub: '6–7 days/week' },
        { id: 'very_active', icon: '🔥', title: 'Very Active', sub: 'Twice daily training' }
      ].map(act => {
        const isSel = activity === act.id;
        return (
          <TouchableOpacity key={act.id} style={[styles.activityCard, isSel && styles.activityCardActive]} onPress={() => { Haptics.selectionAsync(); setActivity(act.id as any); }}>
            <Text style={styles.activityIcon}>{act.icon}</Text>
            <View>
              <Text style={styles.activityTitle}>{act.title}</Text>
              <Text style={styles.activitySub}>{act.sub}</Text>
            </View>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );

  const renderStep2 = () => {
    const goals = [
      { id: 'lose', icon: '⚖️', title: 'Lose Weight', sub: 'Shed fat gradually & safely', activeTxt: '~0.4 kg/week · Deficit of ~400 cal/day' },
      { id: 'gain', icon: '📈', title: 'Gain Weight', sub: 'Build mass with a lean approach', activeTxt: '~0.35 kg/week · Surplus of ~300 cal/day' },
      { id: 'bulk', icon: '💪', title: 'Bulk Up', sub: 'Maximize muscle growth', activeTxt: '~0.7 kg/week · Surplus of ~500 cal/day' },
      { id: 'maintain', icon: '🎯', title: 'Maintain Weight', sub: 'Stay balanced and consistent', activeTxt: 'Match your TDEE exactly' },
    ];
    return (
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>What's your goal? 🎯</Text>
        <View style={{ marginTop: 20 }}>
          {goals.map(g => {
            const isSel = goalType === g.id;
            return (
              <TouchableOpacity key={g.id} activeOpacity={0.8} onPress={() => { Haptics.selectionAsync(); setGoalType(g.id as any); }}>
                {isSel ? (
                  <LinearGradient colors={['#0D2B1F', '#1A4A2A']} style={[styles.goalCard, styles.goalCardActive]}>
                    <Text style={styles.goalIcon}>{g.icon}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.goalTitle}>{g.title}</Text>
                      <Text style={styles.goalSub}>{g.sub}</Text>
                      <Text style={styles.goalActiveTxt}>{g.activeTxt}</Text>
                    </View>
                    <Ionicons name="checkmark-circle" size={24} color="#04825F" />
                  </LinearGradient>
                ) : (
                  <View style={styles.goalCard}>
                    <Text style={styles.goalIcon}>{g.icon}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.goalTitle}>{g.title}</Text>
                      <Text style={styles.goalSub}>{g.sub}</Text>
                    </View>
                    <View style={styles.emptyCircle} />
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    );
  };

  const renderStep3 = () => {
    const curWeight = parseFloat(weight) || 70;
    const kgDiff = Math.abs(targetWeight - curWeight);
    const weeksToGoal = weeklyPace > 0 ? Math.ceil(kgDiff / weeklyPace) : 0;
    const estDate = addWeeks(new Date(), weeksToGoal);
    const isAggressive = weeklyPace > 0.6;

    return (
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>Set your target 🏁</Text>
        
        <View style={styles.targetWrapper}>
          <TextInput 
            style={styles.targetInput} 
            value={targetWeight.toFixed(1)} 
            onChangeText={(v) => {
              const num = parseFloat(v);
              if(!isNaN(num)) setTargetWeight(num);
            }} 
            keyboardType="decimal-pad" 
          />
          <Text style={styles.targetUnit}>kg</Text>
        </View>
        <Slider
          style={{ width: '100%', height: 40 }}
          minimumValue={Math.max(30, curWeight - 30)}
          maximumValue={curWeight + 30}
          value={targetWeight}
          onValueChange={(val) => setTargetWeight(val)}
          minimumTrackTintColor="#04825F"
          maximumTrackTintColor="#2D1F5A"
          thumbTintColor="#10B981"
        />

        <Text style={[styles.sectionLabel, { marginTop: 40 }]}>Weekly Pace</Text>
        <View style={styles.paceGroup}>
          {[
            { rate: 0.25, icon: '🐢', title: 'Gentle', sub: 'Slow & steady' },
            { rate: 0.4, icon: '⚡', title: 'Moderate', sub: 'Recommended' },
            { rate: 0.75, icon: '🚀', title: 'Aggressive', sub: 'Faster results' }
          ].map(p => {
            const isSel = weeklyPace === p.rate;
            return (
              <TouchableOpacity key={p.title} style={[styles.pacePill, isSel && styles.pacePillActive]} onPress={() => { Haptics.selectionAsync(); setWeeklyPace(p.rate); }}>
                <Text style={styles.paceIcon}>{p.icon}</Text>
                <Text style={[styles.paceTitle, isSel && styles.paceTitleActive]}>{p.title}</Text>
                <Text style={styles.paceSub}>{p.sub}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.timelineCard}>
          <Text style={styles.timelineText}>📅 Estimated to reach {targetWeight.toFixed(1)} kg: {format(estDate, 'MMM d, yyyy')}</Text>
          <Text style={styles.timelineText}>{weeksToGoal} weeks from today</Text>
        </View>

        {isAggressive && (
          <Text style={styles.warningText}>⚠️ Aggressive pace — ensure you consult a nutritionist</Text>
        )}
      </ScrollView>
    );
  };

  const renderStep4 = () => {
    const curWeight = parseFloat(weight) || 70;
    const curHeight = parseFloat(height) || 170;
    const curAge = parseInt(age) || 30;

    const tdee = calculateTDEE({
      weightKg: curWeight,
      heightCm: curHeight,
      ageYears: curAge,
      gender,
      activityLevel: activity
    });

    const plan = generateDietPlan({
      tdee,
      goalType,
      weeklyTargetKg: weeklyPace,
      currentWeightKg: curWeight,
      goalWeightKg: targetWeight,
    });

    const isTrial = isTrialActive || userPlan?.startsWith('trial');
    const gradMap: Record<string, readonly [string, string]> = {
      lose: ['#0D2B1F','#035646'],
      gain: ['#0A1628','#1a3a7a'],
      bulk: ['#1A0A3E','#2D1F5A'],
      maintain: ['#14102B','#2D1F5A'],
    };
    const bgGradient = gradMap[goalType] || gradMap.maintain;

    return (
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={[styles.title, { textAlign: 'center' }]}>Your Wellora Plan is Ready! ✨</Text>
        
        <LinearGradient colors={bgGradient} style={styles.planCard}>
          <Text style={styles.planPhase}>{plan.phaseDescription}</Text>
          
          <View style={styles.gridRow}>
            <View style={styles.gridItem}>
              <Text style={styles.gridValue}>🔥 {plan.targetCalories}</Text>
              <Text style={styles.gridLabel}>Target Calories</Text>
            </View>
            <View style={styles.gridItem}>
              <Text style={styles.gridValue}>💪 {plan.proteinG}g</Text>
              <Text style={styles.gridLabel}>Protein</Text>
            </View>
          </View>
          <View style={styles.gridRow}>
            <View style={styles.gridItem}>
              <Text style={styles.gridValue}>🍞 {plan.carbsG}g</Text>
              <Text style={styles.gridLabel}>Carbs</Text>
            </View>
            <View style={styles.gridItem}>
              <Text style={styles.gridValue}>🧈 {plan.fatG}g</Text>
              <Text style={styles.gridLabel}>Fat</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <Text style={styles.extraTargets}>👟 {plan.stepGoalPerDay.toLocaleString()} steps/day</Text>
          <Text style={styles.extraTargets}>💧 {plan.waterGlassesPerDay} glasses water/day</Text>

          <View style={styles.divider} />
          
          <Text style={styles.timelineGoal}>🎯 Goal: {targetWeight} kg in {plan.weeksToGoal} weeks</Text>
          <Text style={styles.timelineGoal}>📅 Target date: {format(addWeeks(new Date(), plan.weeksToGoal), 'MMM d, yyyy')}</Text>
        </LinearGradient>

        {isTrial && (
          <View style={styles.upgradeNudge}>
            <Text style={styles.upgradeTitle}>🍽️ Track automatically with a subscription</Text>
            <Text style={styles.upgradeBody}>
              Right now you'll track manually — which works great!
              But with any Wellora subscription, your daily meals 
              are automatically counted toward your plan targets.
              No logging needed — your Aura Score updates itself.
            </Text>
            <TouchableOpacity onPress={() => navigation.navigate('PlanSelection')}>
              <LinearGradient colors={['#FF6010', '#D94A08']} style={styles.upgradeBtn}>
                <Text style={styles.upgradeBtnText}>See Plans →</Text>
              </LinearGradient>
            </TouchableOpacity>
            <Text style={styles.upgradeFooter}>No commitment · Cancel anytime</Text>
          </View>
        )}

        <TouchableOpacity onPress={() => handleSave({ ...plan, tdee, goalType, estimatedGoalDate: format(addWeeks(new Date(), plan.weeksToGoal), 'yyyy-MM-dd'), targetWeightKg: targetWeight, waterGlasses: plan.waterGlassesPerDay, stepGoal: plan.stepGoalPerDay })} disabled={loading}>
          <LinearGradient colors={['#035646', '#04825F']} style={styles.finalCta}>
            {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.finalCtaText}>Start Tracking →</Text>}
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>
    );
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={handleBack}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <View style={styles.progressBarWrapper}>
          <View style={[styles.progressBarFill, { width: `${(step / 4) * 100}%` }]} />
        </View>
      </View>

      {step === 1 && renderStep1()}
      {step === 2 && renderStep2()}
      {step === 3 && renderStep3()}
      {step === 4 && renderStep4()}

      {/* FIXED FOOTER for Steps 1-3 */}
      {step < 4 && (
        <View style={styles.footer}>
          <TouchableOpacity onPress={handleNext}>
            <LinearGradient colors={['#7C3AED', '#5B21B6']} style={styles.nextBtn}>
              <Text style={styles.nextBtnText}>Continue</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0618',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  backBtn: {
    marginRight: 16,
  },
  progressBarWrapper: {
    flex: 1,
    height: 4,
    backgroundColor: '#2D1F5A',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#7C3AED',
  },
  scrollContent: {
    padding: 24,
    paddingBottom: 120,
  },
  title: {
    fontFamily: 'PlayfairDisplay',
    fontSize: 26,
    color: '#FFF',
    marginBottom: 30,
  },
  
  // Step 1
  inputGroup: {
    backgroundColor: '#14102B',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2D1F5A',
    padding: 10,
    marginBottom: 20,
  },
  input: {
    color: '#FFF',
    fontFamily: 'Metropolis',
    fontSize: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#2D1F5A',
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  pillGroup: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 30,
  },
  pill: {
    flex: 1,
    backgroundColor: '#14102B',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2D1F5A',
  },
  pillActive: {
    backgroundColor: 'rgba(124, 58, 237, 0.2)',
    borderColor: '#7C3AED',
  },
  pillText: {
    color: '#7B6FA8',
    fontFamily: 'Metropolis',
    fontWeight: 'bold',
  },
  pillTextActive: {
    color: '#A78BFA',
  },
  sectionLabel: {
    color: '#FFF',
    fontFamily: 'PlayfairDisplay',
    fontSize: 18,
    marginBottom: 16,
  },
  activityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#14102B',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2D1F5A',
    marginBottom: 10,
  },
  activityCardActive: {
    backgroundColor: 'rgba(4, 130, 95, 0.1)',
    borderColor: '#04825F',
  },
  activityIcon: {
    fontSize: 32,
    marginRight: 16,
  },
  activityTitle: {
    color: '#FFF',
    fontFamily: 'Metropolis',
    fontSize: 16,
    fontWeight: 'bold',
  },
  activitySub: {
    color: '#7B6FA8',
    fontFamily: 'Metropolis',
    fontSize: 13,
    marginTop: 4,
  },

  // Step 2
  goalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#14102B',
    padding: 20,
    borderRadius: 16,
    marginBottom: 12,
  },
  goalCardActive: {
    borderWidth: 2,
    borderColor: '#04825F',
  },
  goalIcon: {
    fontSize: 48,
    marginRight: 16,
  },
  goalTitle: {
    fontFamily: 'PlayfairDisplay',
    fontSize: 18,
    color: '#FFF',
  },
  goalSub: {
    fontFamily: 'Metropolis',
    fontSize: 12,
    color: '#7B6FA8',
    marginTop: 4,
  },
  goalActiveTxt: {
    fontFamily: 'Metropolis',
    fontSize: 11,
    color: '#04825F',
    marginTop: 8,
  },
  emptyCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#2D1F5A',
  },

  // Step 3
  targetWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    marginBottom: 40,
  },
  targetInput: {
    fontFamily: 'PlayfairDisplay',
    fontSize: 48,
    color: '#FFF',
    minWidth: 100,
    textAlign: 'center',
  },
  targetUnit: {
    fontFamily: 'PlayfairDisplay',
    fontSize: 24,
    color: '#7B6FA8',
    marginBottom: 8,
    marginLeft: 8,
  },
  paceGroup: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  pacePill: {
    flex: 1,
    backgroundColor: '#14102B',
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2D1F5A',
  },
  pacePillActive: {
    backgroundColor: 'rgba(124, 58, 237, 0.2)',
    borderColor: '#7C3AED',
  },
  paceIcon: {
    fontSize: 24,
    marginBottom: 8,
  },
  paceTitle: {
    fontFamily: 'Metropolis',
    fontSize: 13,
    color: '#7B6FA8',
    fontWeight: 'bold',
  },
  paceTitleActive: {
    color: '#A78BFA',
  },
  paceSub: {
    fontFamily: 'Metropolis',
    fontSize: 10,
    color: '#7B6FA8',
    marginTop: 4,
    textAlign: 'center',
  },
  timelineCard: {
    backgroundColor: 'rgba(4, 130, 95, 0.1)',
    borderWidth: 1,
    borderColor: '#04825F',
    borderRadius: 12,
    padding: 16,
    marginTop: 40,
    alignItems: 'center',
  },
  timelineText: {
    fontFamily: 'Metropolis',
    fontWeight: '600',
    fontSize: 14,
    color: '#04825F',
    marginVertical: 2,
  },
  warningText: {
    color: '#EF4444',
    fontFamily: 'Metropolis',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 16,
  },

  // Step 4
  planCard: {
    borderRadius: 24,
    padding: 24,
    marginBottom: 30,
  },
  planPhase: {
    fontFamily: 'PlayfairDisplay',
    fontSize: 14,
    fontStyle: 'italic',
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    marginBottom: 24,
  },
  gridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  gridItem: {
    flex: 1,
    alignItems: 'center',
  },
  gridValue: {
    fontFamily: 'Metropolis',
    fontWeight: 'bold',
    fontSize: 18,
    color: '#FFF',
  },
  gridLabel: {
    fontFamily: 'Metropolis',
    fontSize: 12,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 4,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginVertical: 20,
  },
  extraTargets: {
    fontFamily: 'Metropolis',
    fontSize: 14,
    color: '#FFF',
    marginBottom: 8,
  },
  timelineGoal: {
    fontFamily: 'Metropolis',
    fontWeight: 'bold',
    fontSize: 14,
    color: '#FFF',
    marginBottom: 4,
  },
  upgradeNudge: {
    borderWidth: 2,
    borderColor: '#FF6010',
    borderStyle: 'dashed',
    borderRadius: 16,
    padding: 20,
    marginBottom: 30,
  },
  upgradeTitle: {
    fontFamily: 'PlayfairDisplay',
    fontSize: 16,
    color: '#FFF',
    marginBottom: 10,
  },
  upgradeBody: {
    fontFamily: 'Metropolis',
    fontSize: 13,
    color: '#B0A8C8',
    lineHeight: 20,
    marginBottom: 16,
  },
  upgradeBtn: {
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  upgradeBtnText: {
    fontFamily: 'Metropolis',
    fontWeight: 'bold',
    color: '#FFF',
  },
  upgradeFooter: {
    fontFamily: 'Metropolis',
    fontSize: 11,
    color: '#7B6FA8',
    textAlign: 'center',
  },
  finalCta: {
    height: 52,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  finalCtaText: {
    fontFamily: 'Metropolis',
    fontWeight: 'bold',
    fontSize: 16,
    color: '#FFF',
  },

  // Footer
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 24,
    paddingBottom: 40,
    backgroundColor: '#0A0618',
  },
  nextBtn: {
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nextBtnText: {
    fontFamily: 'Metropolis',
    fontWeight: 'bold',
    fontSize: 16,
    color: '#FFF',
  },
});
