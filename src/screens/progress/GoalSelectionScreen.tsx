import React, { useState, useRef, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  Animated,
  ActivityIndicator,
  ScrollView,
  Dimensions
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import Slider from '@react-native-community/slider';

import { supabase } from '../../lib/supabase';
import { useAppStore } from '../../state/appStore';

const PRESETS = [
  { label: '5K', value: 5000 },
  { label: '8K', value: 8000 },
  { label: '10K', value: 10000 },
  { label: '15K', value: 15000 },
];

export default function GoalSelectionScreen() {
  const navigation = useNavigation<any>();
  const { userId, stepGoal: currentStepGoal } = useAppStore();

  const [stepGoal, setStepGoal] = useState(currentStepGoal || 8000);
  const [weightTarget, setWeightTarget] = useState(-0.5);
  
  const [loading, setLoading] = useState(false);
  const [snackbar, setSnackbar] = useState('');
  
  const btnScale = useRef(new Animated.Value(1)).current;

  // Attempt to fetch existing weight goal from DB
  useEffect(() => {
    const fetchGoals = async () => {
      if (!userId) return;
      try {
        const { data } = await supabase.from('goals').select('*').eq('user_id', userId).single();
        if (data) {
          if (data.step_goal) setStepGoal(data.step_goal);
          if (data.weight_change_per_week !== undefined) setWeightTarget(data.weight_change_per_week);
        }
      } catch (e) {
        // Silent catch
      }
    };
    fetchGoals();
  }, [userId]);

  const handlePresetTap = (val: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setStepGoal(val);
  };

  const formatWeightTarget = () => {
    if (weightTarget > 0) return `+${weightTarget.toFixed(1)} kg/week`;
    if (weightTarget < 0) return `${weightTarget.toFixed(1)} kg/week`;
    return `0.0 kg/week (Maintain)`;
  };

  const handleSave = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLoading(true);

    try {
      if (userId) {
        // Upsert logic if 'goals' table has unique constraint on user_id
        const { error } = await supabase.from('goals').upsert({
          user_id: userId,
          step_goal: stepGoal,
          weight_change_per_week: weightTarget,
          updated_at: new Date().toISOString()
        }, { onConflict: 'user_id' });
        
        if (error) throw error;
      }

      // Update local store via setState if bound (zustand pattern)
      try {
        (useAppStore as any).setState({ stepGoal });
      } catch (e) {
        // Fallback if setState is hidden
      }

      setSnackbar('Goals updated! 🎯');
      setTimeout(() => {
        setSnackbar('');
        navigation.goBack();
      }, 1500);

    } catch (e) {
      console.log(e);
      setLoading(false);
    }
  };

  const animateBtnIn = () => {
    Animated.spring(btnScale, { toValue: 0.97, useNativeDriver: true }).start();
  };
  const animateBtnOut = () => {
    Animated.spring(btnScale, { toValue: 1, friction: 4, tension: 40, useNativeDriver: true }).start();
  };

  return (
    <View style={styles.container}>
      {/* AMBIENT GLOWS */}
      <View style={styles.glowTopLeft} />
      <View style={styles.glowBottomRight} />

      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.goBack(); }}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Set Your Goals 🎯</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* CARD 1 - STEP GOAL */}
        <View style={[styles.card, { borderColor: '#7C3AED' }]}>
          <Text style={[styles.cardTitle, { color: '#A78BFA' }]}>Daily Step Goal 👣</Text>
          <Text style={styles.stepDisplay}>{stepGoal.toLocaleString()}</Text>
          
          <Slider
            style={styles.slider}
            minimumValue={2000}
            maximumValue={20000}
            step={500}
            value={stepGoal}
            onValueChange={setStepGoal}
            minimumTrackTintColor="#7C3AED"
            maximumTrackTintColor="#2D1F5A"
            thumbTintColor="#A78BFA"
          />

          <View style={styles.presetsGrid}>
            {PRESETS.map((p) => {
              const isSel = stepGoal === p.value;
              return (
                <TouchableOpacity 
                  key={p.label}
                  style={[styles.presetBtn, isSel && styles.presetBtnActive]}
                  onPress={() => handlePresetTap(p.value)}
                >
                  <Text style={[styles.presetText, isSel && styles.presetTextActive]}>{p.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* CARD 2 - WEIGHT TARGET */}
        <View style={[styles.card, { borderColor: '#04825F' }]}>
          <Text style={[styles.cardTitle, { color: '#10B981' }]}>Weekly Weight Change ⚖️</Text>
          
          <View style={styles.weightPillWrapper}>
            <View style={styles.weightPill}>
              <Text style={styles.weightPillText}>{formatWeightTarget()}</Text>
            </View>
          </View>

          <Slider
            style={styles.slider}
            minimumValue={-1.0}
            maximumValue={1.0}
            step={0.1}
            value={weightTarget}
            onValueChange={setWeightTarget}
            minimumTrackTintColor="#04825F"
            maximumTrackTintColor="#2D1F5A"
            thumbTintColor="#10B981"
          />

          <View style={styles.sliderLabels}>
            <Text style={styles.sliderLabelText}>Lose 1kg/wk</Text>
            <Text style={styles.sliderLabelText}>Gain 1kg/wk</Text>
          </View>
        </View>

      </ScrollView>

      {/* SAVE BUTTON */}
      <View style={styles.footer}>
        <Animated.View style={{ transform: [{ scale: btnScale }] }}>
          <TouchableOpacity 
            style={styles.saveBtnWrapper}
            onPress={handleSave}
            onPressIn={animateBtnIn}
            onPressOut={animateBtnOut}
            disabled={loading}
            activeOpacity={0.9}
          >
            <LinearGradient colors={['#035646', '#04825F']} style={styles.saveBtn}>
              {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveBtnText}>Save Goals 🎯</Text>}
            </LinearGradient>
          </TouchableOpacity>
        </Animated.View>
      </View>

      {/* SNACKBAR */}
      {snackbar !== '' && (
        <View style={styles.snackbar}>
          <Text style={styles.snackbarText}>{snackbar}</Text>
        </View>
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0618',
  },
  glowTopLeft: {
    position: 'absolute',
    top: -50,
    left: -50,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: '#035646',
    opacity: 0.15,
  },
  glowBottomRight: {
    position: 'absolute',
    bottom: -50,
    right: -50,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: '#FF6010',
    opacity: 0.15,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(20, 16, 43, 0.5)',
  },
  backBtn: {
    marginRight: 16,
  },
  headerTitle: {
    color: '#FFF',
    fontFamily: 'PlayfairDisplay',
    fontSize: 26,
    fontWeight: 'bold',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 120,
  },
  card: {
    backgroundColor: '#14102B',
    borderWidth: 1,
    borderRadius: 20,
    padding: 24,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  cardTitle: {
    fontFamily: 'PlayfairDisplay',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
  },
  
  // Card 1
  stepDisplay: {
    color: '#FFF',
    fontFamily: 'PlayfairDisplay',
    fontSize: 52,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20,
  },
  slider: {
    width: '100%',
    height: 40,
  },
  presetsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  presetBtn: {
    width: '48%',
    backgroundColor: '#1E1445',
    borderWidth: 1,
    borderColor: '#2D1F5A',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  presetBtnActive: {
    backgroundColor: '#7C3AED',
    borderColor: '#7C3AED',
    shadowColor: '#7C3AED',
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 5,
  },
  presetText: {
    color: '#B0A8C8',
    fontFamily: 'Metropolis',
    fontSize: 15,
    fontWeight: 'bold',
  },
  presetTextActive: {
    color: '#FFF',
  },

  // Card 2
  weightPillWrapper: {
    alignItems: 'center',
    marginBottom: 20,
  },
  weightPill: {
    backgroundColor: 'rgba(4, 130, 95, 0.1)',
    borderWidth: 1,
    borderColor: '#04825F',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    shadowColor: '#04825F',
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },
  weightPillText: {
    color: '#10B981',
    fontFamily: 'Metropolis',
    fontSize: 18,
    fontWeight: 'bold',
  },
  sliderLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    marginTop: -5,
  },
  sliderLabelText: {
    color: '#7B6FA8',
    fontFamily: 'Metropolis',
    fontSize: 11,
  },

  // Footer
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 20,
    paddingBottom: 40,
    backgroundColor: 'rgba(10, 6, 24, 0.9)',
  },
  saveBtnWrapper: {
    height: 56,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#04825F',
    shadowOpacity: 0.6,
    shadowRadius: 10,
    elevation: 8,
  },
  saveBtn: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFF',
    fontFamily: 'Metropolis',
    fontSize: 16,
    fontWeight: 'bold',
  },
  snackbar: {
    position: 'absolute',
    bottom: 110,
    alignSelf: 'center',
    backgroundColor: '#04825F',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 6,
  },
  snackbarText: {
    color: '#FFF',
    fontFamily: 'Metropolis',
    fontSize: 14,
    fontWeight: 'bold',
  },
});
