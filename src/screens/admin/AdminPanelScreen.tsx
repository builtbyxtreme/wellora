import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TextInput, 
  TouchableOpacity, 
  ScrollView, 
  ActivityIndicator,
  Alert,
  Switch,
  FlatList,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';

import { supabase } from '../../lib/supabase';
import { useAppStore } from '../../state/appStore';

const TABS = ['Add Meal', 'All Meals', 'Subscribers', 'Orders', 'Events', 'Announce'];
const CATEGORIES = ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Cheat'];
const ORDER_STATUSES = ['Scheduled', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled'];

export default function AdminPanelScreen() {
  const navigation = useNavigation<any>();
  const { userId, userName } = useAppStore();

  const [role, setRole] = useState<string | null>(null);
  const [loadingAccess, setLoadingAccess] = useState(true);
  const [activeTab, setActiveTab] = useState('Add Meal');
  const [snackbar, setSnackbar] = useState('');

  // Tab 1: Add Meal Form
  const [mealForm, setMealForm] = useState({
    name: '', description: '', image_url: '', category: 'Lunch',
    calories: '', protein: '', carbs: '', fat: '', fibre: '', price: '',
    is_active: true, is_cheat: false, is_dietitian_pick: false
  });

  // Tab Data
  const [allMeals, setAllMeals] = useState<any[]>([]);
  const [subscribers, setSubscribers] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);

  // Sub Forms
  const [eventForm, setEventForm] = useState({ title: '', description: '', date: '', location: '', link: '' });
  const [annForm, setAnnForm] = useState({ title: '', body: '', isUrgent: false });

  useEffect(() => {
    const checkAdmin = async () => {
      if (!userId) { setLoadingAccess(false); return; }
      try {
        const { data } = await supabase.from('users_profile').select('role').eq('id', userId).single();
        if (data) setRole(data.role);
        // Fallback for testing UI if role missing but we want to view it (uncomment below if needed)
        // setRole('admin'); 
      } catch (e) {
        console.log(e);
      } finally {
        setLoadingAccess(false);
      }
    };
    checkAdmin();
  }, [userId]);

  useEffect(() => {
    if (role === 'admin') {
      if (activeTab === 'All Meals') fetchMeals();
      if (activeTab === 'Subscribers') fetchSubscribers();
      if (activeTab === 'Orders') fetchOrders();
      if (activeTab === 'Events') fetchEvents();
      if (activeTab === 'Announce') fetchAnnouncements();
    }
  }, [activeTab, role]);

  const triggerHaptic = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  const showSnack = (msg: string) => { setSnackbar(msg); setTimeout(() => setSnackbar(''), 3000); };

  // --- FETCHERS ---
  const fetchMeals = async () => {
    try {
      const { data } = await supabase.from('meals').select('*').order('created_at', { ascending: false });
      if (data) setAllMeals(data);
    } catch(e) { console.log(e); }
  };
  const fetchSubscribers = async () => {
    try {
      const { data } = await supabase.from('users_profile').select('*').neq('subscription_plan', 'none');
      if (data) setSubscribers(data);
    } catch(e) { console.log(e); }
  };
  const fetchOrders = async () => {
    try {
      const start = new Date(); start.setHours(0,0,0,0);
      const end = new Date(); end.setHours(23,59,59,999);
      const { data } = await supabase.from('orders').select('*, users_profile(full_name, email)').gte('created_at', start.toISOString()).lte('created_at', end.toISOString());
      if (data) setOrders(data);
    } catch(e) { console.log(e); }
  };
  const fetchEvents = async () => {
    try { const { data } = await supabase.from('events').select('*').order('date', { ascending: false }); if(data) setEvents(data); } catch(e){}
  };
  const fetchAnnouncements = async () => {
    try { const { data } = await supabase.from('announcements').select('*').order('created_at', { ascending: false }); if(data) setAnnouncements(data); } catch(e){}
  };

  // --- ACTIONS ---
  const handleAddMeal = async () => {
    triggerHaptic();
    try {
      const payload = {
        name: mealForm.name, description: mealForm.description, image_url: mealForm.image_url, category: mealForm.category,
        calories: Number(mealForm.calories), protein: Number(mealForm.protein), carbs: Number(mealForm.carbs), 
        fat: Number(mealForm.fat), fibre: Number(mealForm.fibre), price: Number(mealForm.price),
        is_active: mealForm.is_active, is_cheat: mealForm.is_cheat, is_dietitian_pick: mealForm.is_dietitian_pick
      };
      await supabase.from('meals').insert([payload]);
      showSnack('Meal Added! ✅');
      setMealForm({ name: '', description: '', image_url: '', category: 'Lunch', calories: '', protein: '', carbs: '', fat: '', fibre: '', price: '', is_active: true, is_cheat: false, is_dietitian_pick: false });
    } catch (e) { Alert.alert("Error", "Could not add meal"); }
  };

  const toggleMealActive = async (id: string, current: boolean) => {
    triggerHaptic();
    setAllMeals(prev => prev.map(m => m.id === id ? { ...m, is_active: !current } : m));
    await supabase.from('meals').update({ is_active: !current }).eq('id', id);
  };

  const deleteMeal = (id: string) => {
    Alert.alert("Delete Meal", "Are you sure?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => {
        setAllMeals(prev => prev.filter(m => m.id !== id));
        await supabase.from('meals').delete().eq('id', id);
        showSnack('Meal Deleted 🗑️');
      }}
    ]);
  };

  const handleUpdateOrderStatus = async (id: string, newStatus: string) => {
    triggerHaptic();
    setOrders(prev => prev.map(o => o.id === id ? { ...o, status: newStatus } : o));
    await supabase.from('orders').update({ status: newStatus }).eq('id', id);
  };

  const handleAddEvent = async () => {
    triggerHaptic();
    try {
      await supabase.from('events').insert([eventForm]);
      showSnack('Event Created! 🎉');
      setEventForm({ title: '', description: '', date: '', location: '', link: '' });
      fetchEvents();
    } catch(e) {}
  };

  const handleAddAnn = async () => {
    triggerHaptic();
    try {
      await supabase.from('announcements').insert([{ title: annForm.title, body: annForm.body, type: annForm.isUrgent ? 'urgent' : 'normal' }]);
      showSnack('Announcement Posted! 📢');
      setAnnForm({ title: '', body: '', isUrgent: false });
      fetchAnnouncements();
    } catch(e) {}
  };


  if (loadingAccess) return <View style={styles.center}><ActivityIndicator color="#04825F" /></View>;

  if (role !== 'admin') {
    return (
      <View style={styles.deniedContainer}>
        <Ionicons name="lock-closed" size={60} color="#EF4444" style={{marginBottom: 20}} />
        <Text style={styles.deniedTitle}>Access Denied</Text>
        <Text style={styles.deniedSub}>You do not have administrator privileges to view this portal.</Text>
        <TouchableOpacity style={styles.deniedBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.deniedBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => { triggerHaptic(); navigation.goBack(); }}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <View style={{flex: 1}}>
          <Text style={styles.headerTitle}>Wellora Admin Panel ⚙️</Text>
          <View style={styles.adminBadgeRow}>
            <Text style={styles.adminName}>{userName}</Text>
            <View style={styles.adminPill}><Text style={styles.adminPillText}>Admin</Text></View>
          </View>
        </View>
      </View>

      {/* TABS */}
      <View style={styles.tabsWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsContainer}>
          {TABS.map(tab => (
            <TouchableOpacity 
              key={tab} 
              onPress={() => { triggerHaptic(); setActiveTab(tab); }}
              style={[styles.tabBtn, activeTab === tab && styles.tabBtnActive]}
            >
              <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>{tab}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* TAB 1: ADD MEAL */}
        {activeTab === 'Add Meal' && (
          <View style={styles.formCard}>
            <Text style={styles.inputLabel}>Meal Name</Text>
            <TextInput style={styles.input} placeholderTextColor="#7B6FA8" value={mealForm.name} onChangeText={t => setMealForm({...mealForm, name: t})} />
            
            <Text style={styles.inputLabel}>Description</Text>
            <TextInput style={[styles.input, { height: 80 }]} multiline placeholderTextColor="#7B6FA8" value={mealForm.description} onChangeText={t => setMealForm({...mealForm, description: t})} />
            
            <Text style={styles.inputLabel}>Image URL</Text>
            <TextInput style={styles.input} placeholderTextColor="#7B6FA8" value={mealForm.image_url} onChangeText={t => setMealForm({...mealForm, image_url: t})} />

            <View style={styles.rowGrid}>
              <View style={styles.halfCol}><Text style={styles.inputLabel}>Calories</Text><TextInput style={styles.input} keyboardType="numeric" value={mealForm.calories} onChangeText={t => setMealForm({...mealForm, calories: t})} /></View>
              <View style={styles.halfCol}><Text style={styles.inputLabel}>Price (₹)</Text><TextInput style={styles.input} keyboardType="numeric" value={mealForm.price} onChangeText={t => setMealForm({...mealForm, price: t})} /></View>
            </View>
            <View style={styles.rowGrid}>
              <View style={styles.quarterCol}><Text style={styles.inputLabel}>Prot (g)</Text><TextInput style={styles.input} keyboardType="numeric" value={mealForm.protein} onChangeText={t => setMealForm({...mealForm, protein: t})} /></View>
              <View style={styles.quarterCol}><Text style={styles.inputLabel}>Carbs (g)</Text><TextInput style={styles.input} keyboardType="numeric" value={mealForm.carbs} onChangeText={t => setMealForm({...mealForm, carbs: t})} /></View>
              <View style={styles.quarterCol}><Text style={styles.inputLabel}>Fat (g)</Text><TextInput style={styles.input} keyboardType="numeric" value={mealForm.fat} onChangeText={t => setMealForm({...mealForm, fat: t})} /></View>
              <View style={styles.quarterCol}><Text style={styles.inputLabel}>Fibre (g)</Text><TextInput style={styles.input} keyboardType="numeric" value={mealForm.fibre} onChangeText={t => setMealForm({...mealForm, fibre: t})} /></View>
            </View>

            <Text style={styles.inputLabel}>Category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom: 20}}>
              {CATEGORIES.map(c => (
                <TouchableOpacity key={c} onPress={() => setMealForm({...mealForm, category: c})} style={[styles.catChip, mealForm.category === c && styles.catChipActive]}>
                  <Text style={[styles.catChipText, mealForm.category === c && {color: '#FFF'}]}>{c}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>Is Active (Visible)</Text>
              <Switch value={mealForm.is_active} onValueChange={v => setMealForm({...mealForm, is_active: v})} trackColor={{ true: '#04825F', false: '#2D1F5A' }} />
            </View>
            <View style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>Is Cheat Meal</Text>
              <Switch value={mealForm.is_cheat} onValueChange={v => setMealForm({...mealForm, is_cheat: v})} trackColor={{ true: '#FF6010', false: '#2D1F5A' }} />
            </View>
            <View style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>Dietitian Pick</Text>
              <Switch value={mealForm.is_dietitian_pick} onValueChange={v => setMealForm({...mealForm, is_dietitian_pick: v})} trackColor={{ true: '#7C3AED', false: '#2D1F5A' }} />
            </View>

            <TouchableOpacity style={styles.submitBtn} onPress={handleAddMeal}>
              <LinearGradient colors={['#035646', '#04825F']} style={styles.submitBtnGradient}>
                <Text style={styles.submitBtnText}>Add Meal</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}

        {/* TAB 2: ALL MEALS */}
        {activeTab === 'All Meals' && (
          allMeals.map(m => (
            <View key={m.id} style={styles.listItem}>
              <View style={{flex: 1}}>
                <Text style={styles.itemTitle}>{m.name}</Text>
                <View style={{flexDirection: 'row', gap: 8, marginTop: 4}}>
                  <View style={styles.smallBadge}><Text style={styles.smallBadgeText}>{m.category}</Text></View>
                  <Text style={styles.itemMeta}>{m.calories} kcal • ₹{m.price}</Text>
                </View>
              </View>
              <Switch value={m.is_active} onValueChange={() => toggleMealActive(m.id, m.is_active)} trackColor={{ true: '#04825F', false: '#2D1F5A' }} />
              <TouchableOpacity style={styles.delBtn} onPress={() => deleteMeal(m.id)}>
                <Ionicons name="trash" size={20} color="#EF4444" />
              </TouchableOpacity>
            </View>
          ))
        )}

        {/* TAB 3: SUBSCRIBERS */}
        {activeTab === 'Subscribers' && (
          <View>
            <View style={styles.statsRowGrid}>
              <View style={[styles.statBlock, { borderColor: '#04825F' }]}>
                <Text style={styles.statNum}>{subscribers.length}</Text>
                <Text style={styles.statDesc}>Total Active</Text>
              </View>
              <View style={[styles.statBlock, { borderColor: '#7C3AED' }]}>
                <Text style={styles.statNum}>{subscribers.filter(s => s.subscription_plan === 'premiumPlus').length}</Text>
                <Text style={styles.statDesc}>Prem Plus</Text>
              </View>
            </View>
            
            {subscribers.map(sub => (
              <View key={sub.id} style={styles.listItem}>
                <View style={{flex: 1}}>
                  <Text style={styles.itemTitle}>{sub.full_name || 'User'}</Text>
                  <Text style={styles.itemMeta}>{sub.email}</Text>
                </View>
                <View style={[styles.smallBadge, { backgroundColor: '#1E1445' }]}><Text style={styles.smallBadgeText}>{sub.subscription_plan}</Text></View>
              </View>
            ))}
          </View>
        )}

        {/* TAB 4: ORDERS */}
        {activeTab === 'Orders' && (
          orders.map(o => (
            <View key={o.id} style={[styles.listItem, { flexDirection: 'column', alignItems: 'flex-start' }]}>
              <View style={{flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginBottom: 10}}>
                <View>
                  <Text style={styles.itemTitle}>{o.meal_name || `Order #${o.id.substring(0, 5)}`}</Text>
                  <Text style={styles.itemMeta}>{o.users_profile?.email || 'user@example.com'}</Text>
                </View>
                <Text style={styles.itemTitle}>₹{o.total_price}</Text>
              </View>
              
              <Text style={styles.inputLabel}>Update Status:</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {ORDER_STATUSES.map(s => (
                  <TouchableOpacity key={s} onPress={() => handleUpdateOrderStatus(o.id, s)} style={[styles.catChip, o.status === s && styles.catChipActive]}>
                    <Text style={[styles.catChipText, o.status === s && {color: '#FFF'}]}>{s}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          ))
        )}

        {/* TAB 5: EVENTS */}
        {activeTab === 'Events' && (
          <View>
            <View style={styles.formCard}>
              <Text style={styles.inputLabel}>Event Title</Text>
              <TextInput style={styles.input} value={eventForm.title} onChangeText={t => setEventForm({...eventForm, title: t})} />
              <Text style={styles.inputLabel}>Date & Time</Text>
              <TextInput style={styles.input} value={eventForm.date} onChangeText={t => setEventForm({...eventForm, date: t})} placeholder="e.g. Oct 25, 6:00 PM" placeholderTextColor="#7B6FA8" />
              <Text style={styles.inputLabel}>Location</Text>
              <TextInput style={styles.input} value={eventForm.location} onChangeText={t => setEventForm({...eventForm, location: t})} />
              <Text style={styles.inputLabel}>Description</Text>
              <TextInput style={[styles.input, {height: 80}]} multiline value={eventForm.description} onChangeText={t => setEventForm({...eventForm, description: t})} />
              <TouchableOpacity style={styles.submitBtn} onPress={handleAddEvent}>
                <LinearGradient colors={['#7C3AED', '#A78BFA']} style={styles.submitBtnGradient}>
                  <Text style={styles.submitBtnText}>Create Event</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>

            {events.map(ev => (
              <View key={ev.id} style={styles.listItem}>
                <View style={{flex: 1}}>
                  <Text style={styles.itemTitle}>{ev.title}</Text>
                  <Text style={styles.itemMeta}>{ev.date} • {ev.location}</Text>
                </View>
                <TouchableOpacity style={styles.delBtn} onPress={async () => { await supabase.from('events').delete().eq('id', ev.id); fetchEvents(); }}>
                  <Ionicons name="trash" size={20} color="#EF4444" />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {/* TAB 6: ANNOUNCE */}
        {activeTab === 'Announce' && (
          <View>
            <View style={styles.formCard}>
              <Text style={styles.inputLabel}>Announcement Title</Text>
              <TextInput style={styles.input} value={annForm.title} onChangeText={t => setAnnForm({...annForm, title: t})} />
              <Text style={styles.inputLabel}>Message Body</Text>
              <TextInput style={[styles.input, {height: 80}]} multiline value={annForm.body} onChangeText={t => setAnnForm({...annForm, body: t})} />
              
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>🚨 Mark as Urgent</Text>
                <Switch value={annForm.isUrgent} onValueChange={v => setAnnForm({...annForm, isUrgent: v})} trackColor={{ true: '#EF4444', false: '#2D1F5A' }} />
              </View>

              <TouchableOpacity style={styles.submitBtn} onPress={handleAddAnn}>
                <LinearGradient colors={['#FF6010', '#FF7A30']} style={styles.submitBtnGradient}>
                  <Text style={styles.submitBtnText}>Post Announcement</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>

            {announcements.map(ann => (
              <View key={ann.id} style={[styles.listItem, { borderLeftWidth: 4, borderLeftColor: ann.type === 'urgent' ? '#EF4444' : '#FF6010' }]}>
                <View style={{flex: 1}}>
                  <Text style={styles.itemTitle}>{ann.title}</Text>
                  <Text style={styles.itemMeta} numberOfLines={1}>{ann.body}</Text>
                </View>
                <TouchableOpacity style={styles.delBtn} onPress={async () => { await supabase.from('announcements').delete().eq('id', ann.id); fetchAnnouncements(); }}>
                  <Ionicons name="trash" size={20} color="#EF4444" />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

      </ScrollView>

      {/* SNACKBAR */}
      {snackbar !== '' && (
        <View style={styles.snackbar}>
          <Text style={styles.snackbarText}>{snackbar}</Text>
        </View>
      )}

    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0618' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0A0618' },
  deniedContainer: { flex: 1, backgroundColor: '#0A0618', justifyContent: 'center', alignItems: 'center', padding: 30 },
  deniedTitle: { color: '#FFF', fontFamily: 'PlayfairDisplay', fontSize: 24, fontWeight: 'bold', marginBottom: 10 },
  deniedSub: { color: '#B0A8C8', fontFamily: 'Metropolis', fontSize: 15, textAlign: 'center', marginBottom: 30 },
  deniedBtn: { backgroundColor: '#14102B', borderWidth: 1, borderColor: '#2D1F5A', paddingHorizontal: 30, paddingVertical: 14, borderRadius: 16 },
  deniedBtnText: { color: '#FFF', fontFamily: 'Metropolis', fontSize: 16, fontWeight: 'bold' },
  
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 60, paddingHorizontal: 20, paddingBottom: 20, borderBottomWidth: 1, borderBottomColor: '#14102B' },
  backBtn: { marginRight: 16 },
  headerTitle: { color: '#FFF', fontFamily: 'PlayfairDisplay', fontSize: 22, fontWeight: 'bold', marginBottom: 4 },
  adminBadgeRow: { flexDirection: 'row', alignItems: 'center' },
  adminName: { color: '#B0A8C8', fontFamily: 'Metropolis', fontSize: 13, marginRight: 8 },
  adminPill: { backgroundColor: 'rgba(124, 58, 237, 0.2)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, borderWidth: 1, borderColor: '#7C3AED' },
  adminPillText: { color: '#A78BFA', fontFamily: 'Metropolis', fontSize: 10, fontWeight: 'bold' },

  tabsWrapper: { borderBottomWidth: 1, borderBottomColor: '#1E1445', marginBottom: 20 },
  tabsContainer: { paddingHorizontal: 16 },
  tabBtn: { paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabBtnActive: { borderBottomColor: '#04825F' },
  tabText: { color: '#7B6FA8', fontFamily: 'Metropolis', fontSize: 14, fontWeight: '600' },
  tabTextActive: { color: '#04825F', fontWeight: 'bold' },

  scrollContent: { paddingHorizontal: 20, paddingBottom: 100 },
  
  formCard: { backgroundColor: '#14102B', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#04825F', marginBottom: 24 },
  inputLabel: { color: '#B0A8C8', fontFamily: 'Metropolis', fontSize: 13, marginBottom: 8 },
  input: { backgroundColor: '#0A0618', borderWidth: 1, borderColor: '#2D1F5A', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, color: '#FFF', fontFamily: 'Metropolis', fontSize: 14, marginBottom: 16 },
  
  rowGrid: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  halfCol: { flex: 1 },
  quarterCol: { flex: 1 },

  catChip: { backgroundColor: '#1E1445', borderWidth: 1, borderColor: '#2D1F5A', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, marginRight: 10 },
  catChipActive: { backgroundColor: '#04825F', borderColor: '#04825F' },
  catChipText: { color: '#B0A8C8', fontFamily: 'Metropolis', fontSize: 13, fontWeight: 'bold' },

  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  toggleLabel: { color: '#FFF', fontFamily: 'Metropolis', fontSize: 15 },

  submitBtn: { borderRadius: 16, overflow: 'hidden', marginTop: 10 },
  submitBtnGradient: { paddingVertical: 16, alignItems: 'center' },
  submitBtnText: { color: '#FFF', fontFamily: 'Metropolis', fontSize: 16, fontWeight: 'bold' },

  listItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#14102B', padding: 16, borderRadius: 16, marginBottom: 10, borderWidth: 1, borderColor: '#2D1F5A' },
  itemTitle: { color: '#FFF', fontFamily: 'PlayfairDisplay', fontSize: 16, fontWeight: 'bold' },
  itemMeta: { color: '#B0A8C8', fontFamily: 'Metropolis', fontSize: 12 },
  smallBadge: { backgroundColor: 'rgba(4, 130, 95, 0.2)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, alignSelf: 'flex-start' },
  smallBadgeText: { color: '#04825F', fontFamily: 'Metropolis', fontSize: 10, fontWeight: 'bold' },
  delBtn: { backgroundColor: 'rgba(239, 68, 68, 0.1)', width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center', marginLeft: 12 },

  statsRowGrid: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  statBlock: { flex: 1, backgroundColor: '#14102B', padding: 16, borderRadius: 16, borderWidth: 1, marginHorizontal: 4, alignItems: 'center' },
  statNum: { color: '#FFF', fontFamily: 'PlayfairDisplay', fontSize: 28, fontWeight: 'bold' },
  statDesc: { color: '#B0A8C8', fontFamily: 'Metropolis', fontSize: 11 },

  snackbar: { position: 'absolute', bottom: 40, alignSelf: 'center', backgroundColor: '#1E1445', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 20, borderWidth: 1, borderColor: '#04825F' },
  snackbarText: { color: '#04825F', fontFamily: 'Metropolis', fontSize: 14, fontWeight: 'bold' },
});
