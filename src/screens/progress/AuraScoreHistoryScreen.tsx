import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView,
  Dimensions,
  ActivityIndicator
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { LineChart } from 'react-native-chart-kit';
import { format, subDays, parseISO } from 'date-fns';

import { supabase } from '../../lib/supabase';
import { useAppStore } from '../../state/appStore';

const { width } = Dimensions.get('window');

type Period = 'Week' | 'Month' | '3 Months';

interface DayRecord {
  date: string;
  score: number;
  expanded: boolean;
  // Breakdown (mocked for past days since DB only stores total score right now)
  diet: number;
  steps: number;
  meals: number;
  water: number;
  streak: number;
}

export default function AuraScoreHistoryScreen() {
  const navigation = useNavigation<any>();
  const { userId, auraState } = useAppStore();
  
  const [period, setPeriod] = useState<Period>('Week');
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<DayRecord[]>([]);

  useEffect(() => {
    fetchHistory();
  }, [period]);

  const fetchHistory = async () => {
    if (!userId) return;
    setLoading(true);
    
    const daysToFetch = period === 'Week' ? 7 : period === 'Month' ? 30 : 90;
    const startDate = subDays(new Date(), daysToFetch - 1).toISOString().split('T')[0];

    try {
      const { data, error } = await supabase
        .from('aura_scores')
        .select('*')
        .eq('user_id', userId)
        .gte('date', startDate)
        .order('date', { ascending: false });

      const recordsMap = new Map<string, number>();
      if (data) {
        data.forEach(d => recordsMap.set(d.date, d.score));
      }

      // Fill in all dates in the range, defaulting to 0 if no record
      const fullHistory: DayRecord[] = [];
      for (let i = 0; i < daysToFetch; i++) {
        const dStr = format(subDays(new Date(), i), 'yyyy-MM-dd');
        const score = recordsMap.get(dStr) || 0;
        
        // Distribute points roughly proportionally for the mockup detail view
        const baseScore = score;
        fullHistory.push({
          date: dStr,
          score: baseScore,
          expanded: false,
          diet: Math.round(baseScore * 0.4),
          steps: Math.round(baseScore * 0.2),
          meals: Math.round(baseScore * 0.2),
          water: Math.round(baseScore * 0.1),
          streak: Math.round(baseScore * 0.1),
        });
      }
      
      setHistory(fullHistory);
    } catch (e) {
      console.log('Error fetching aura history', e);
    } finally {
      setLoading(false);
    }
  };

  const toggleExpand = (index: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setHistory(prev => {
      const next = [...prev];
      next[index].expanded = !next[index].expanded;
      return next;
    });
  };

  const avgScore = history.length > 0 ? Math.round(history.reduce((sum, r) => sum + r.score, 0) / history.length) : 0;
  const bestDay = history.length > 0 ? Math.max(...history.map(r => r.score)) : 0;

  // Chart Data (reversed so oldest is first for X-axis)
  const chartLabels = history.slice(0, 7).reverse().map(r => format(parseISO(r.date), 'EEE'));
  const chartData = history.slice(0, 7).reverse().map(r => r.score);

  const getBarColor = (s: number) => {
    if (s >= 80) return '#A78BFA';
    if (s >= 60) return '#04825F';
    if (s >= 40) return '#FF6010';
    return '#EF4444';
  };

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>✨ Aura Score History</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* PERIOD TOGGLE */}
        <View style={styles.toggleContainer}>
          {(['Week', 'Month', '3 Months'] as Period[]).map(p => (
            <TouchableOpacity 
              key={p} 
              style={[styles.toggleBtn, period === p && styles.toggleBtnActive]}
              onPress={() => { Haptics.selectionAsync(); setPeriod(p); }}
            >
              <Text style={[styles.toggleBtnTxt, period === p && styles.toggleBtnTxtActive]}>{p}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {loading ? (
          <ActivityIndicator color="#A78BFA" style={{ marginTop: 40 }} />
        ) : (
          <>
            {/* CHART */}
            <View style={styles.chartWrapper}>
              <LineChart
                data={{
                  labels: chartLabels.length > 0 ? chartLabels : ['M','T','W','T','F','S','S'],
                  datasets: [{ data: chartData.length > 0 ? chartData : [0,0,0,0,0,0,0] }]
                }}
                width={width - 32}
                height={220}
                yAxisLabel=""
                yAxisSuffix=""
                withDots={true}
                withInnerLines={false}
                withOuterLines={false}
                chartConfig={{
                  backgroundColor: '#0A0618',
                  backgroundGradientFrom: '#0A0618',
                  backgroundGradientTo: '#0A0618',
                  decimalPlaces: 0,
                  color: (opacity = 1) => `rgba(167, 139, 250, ${opacity})`,
                  labelColor: (opacity = 1) => `rgba(255, 255, 255, ${opacity})`,
                  style: { borderRadius: 16 },
                  propsForDots: {
                    r: "4",
                    strokeWidth: "2",
                    stroke: "#0A0618"
                  }
                }}
                bezier
                style={{ borderRadius: 16 }}
              />
            </View>

            {/* AVERAGE CARD */}
            <View style={styles.statsCard}>
              <View style={styles.statCol}>
                <Text style={styles.statLabel}>Average Score</Text>
                <Text style={styles.statValue}>{avgScore}<Text style={styles.statMax}>/100</Text></Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCol}>
                <Text style={styles.statLabel}>Best Day</Text>
                <Text style={styles.statValue}>{bestDay}<Text style={styles.statMax}>/100</Text></Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCol}>
                <Text style={styles.statLabel}>Streak</Text>
                <Text style={styles.statValue}>{auraState?.streakDays || 0} <Text style={styles.statMax}>days</Text></Text>
              </View>
            </View>

            {/* DAILY BREAKDOWN LIST */}
            <Text style={styles.sectionTitle}>Daily Breakdown</Text>
            
            {history.map((day, i) => (
              <TouchableOpacity key={day.date} style={styles.dayRow} activeOpacity={0.8} onPress={() => toggleExpand(i)}>
                <View style={styles.dayRowMain}>
                  <Text style={styles.dayDate}>{i === 0 ? 'Today' : i === 1 ? 'Yesterday' : format(parseISO(day.date), 'MMM d')}</Text>
                  
                  <View style={styles.dayBarWrapper}>
                    <View style={[styles.dayBarFill, { width: `${Math.max(2, day.score)}%`, backgroundColor: getBarColor(day.score) }]} />
                  </View>
                  
                  <Text style={styles.dayScore}>{day.score}</Text>
                  <Ionicons name={day.expanded ? "chevron-up" : "chevron-down"} size={16} color="#7B6FA8" style={{marginLeft: 8}} />
                </View>

                {day.expanded && (
                  <View style={styles.dayExpanded}>
                    <View style={styles.expItem}>
                      <Text style={styles.expLabel}>🍽️ Diet adherence</Text>
                      <Text style={styles.expVal}>{day.diet}/40</Text>
                    </View>
                    <View style={styles.expItem}>
                      <Text style={styles.expLabel}>👟 Steps</Text>
                      <Text style={styles.expVal}>{day.steps}/20</Text>
                    </View>
                    <View style={styles.expItem}>
                      <Text style={styles.expLabel}>📝 Meal logging</Text>
                      <Text style={styles.expVal}>{day.meals}/20</Text>
                    </View>
                    <View style={styles.expItem}>
                      <Text style={styles.expLabel}>💧 Hydration</Text>
                      <Text style={styles.expVal}>{day.water}/10</Text>
                    </View>
                    <View style={styles.expItem}>
                      <Text style={styles.expLabel}>🔥 Streak</Text>
                      <Text style={styles.expVal}>{day.streak}/10</Text>
                    </View>
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0618' },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 60, paddingHorizontal: 20, paddingBottom: 20 },
  backBtn: { marginRight: 16 },
  headerTitle: { fontFamily: 'PlayfairDisplay', fontSize: 26, color: '#FFF' },
  scrollContent: { padding: 16, paddingBottom: 60 },
  
  toggleContainer: { flexDirection: 'row', backgroundColor: '#14102B', borderRadius: 12, padding: 4, marginBottom: 24 },
  toggleBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 8 },
  toggleBtnActive: { backgroundColor: '#2D1F5A' },
  toggleBtnTxt: { fontFamily: 'Metropolis-SemiBold', fontSize: 13, color: '#7B6FA8' },
  toggleBtnTxtActive: { color: '#FFF' },

  chartWrapper: { alignItems: 'center', marginBottom: 24, marginLeft: -10 }, // chart-kit offset fix
  
  statsCard: { flexDirection: 'row', backgroundColor: '#14102B', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#2D1F5A', marginBottom: 30 },
  statCol: { flex: 1, alignItems: 'center' },
  statDivider: { width: 1, backgroundColor: '#2D1F5A', marginVertical: 4 },
  statLabel: { fontFamily: 'Metropolis', fontSize: 11, color: '#7B6FA8', marginBottom: 6 },
  statValue: { fontFamily: 'PlayfairDisplay', fontSize: 24, color: '#FFF' },
  statMax: { fontFamily: 'Metropolis', fontSize: 12, color: '#7B6FA8' },

  sectionTitle: { fontFamily: 'PlayfairDisplay', fontSize: 20, color: '#FFF', marginBottom: 16 },
  
  dayRow: { backgroundColor: '#14102B', borderRadius: 16, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: '#1E1445' },
  dayRowMain: { flexDirection: 'row', alignItems: 'center' },
  dayDate: { width: 70, fontFamily: 'Metropolis-SemiBold', fontSize: 13, color: '#FFF' },
  dayBarWrapper: { flex: 1, height: 8, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 4, marginHorizontal: 12, overflow: 'hidden' },
  dayBarFill: { height: '100%', borderRadius: 4 },
  dayScore: { fontFamily: 'Metropolis-SemiBold', fontSize: 14, color: '#FFF', width: 30, textAlign: 'right' },
  
  dayExpanded: { marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)', gap: 10 },
  expItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  expLabel: { fontFamily: 'Metropolis', fontSize: 13, color: '#B0A8C8' },
  expVal: { fontFamily: 'Metropolis-SemiBold', fontSize: 13, color: '#FFF' },
});
