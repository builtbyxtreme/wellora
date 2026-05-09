import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

import { supabase } from '../../lib/supabase';
import { useAppStore } from '../../state/appStore';
import { useTheme } from '../../theme/useTheme';
import { rs, rf, FONT, SPACING, RADIUS, ICON, SCREEN_W } from '../../utils/responsive';
import { SkeletonCard } from '../../components/SkeletonCard';

const GRID_SPACING = 2;
const ITEM_SIZE = (SCREEN_W - (GRID_SPACING * 2)) / 3;

interface PublicProfileData {
  name: string;
  avatar_url: string | null;
  bio: string | null;
  follower_count: number;
  following_count: number;
}

export default function PublicProfileScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const currentUserId = useAppStore((s) => s.userId);
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const targetUserId = route.params?.userId;
  const isMe = currentUserId === targetUserId;

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<PublicProfileData | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  
  // Mock data for their reels grid since we only want to show the layout
  const mockReelsGrid = Array.from({ length: 12 }).map((_, i) => ({
    id: `grid-${i}`,
    thumb: `https://picsum.photos/seed/${targetUserId}-${i}/300/500`,
    views: Math.floor(Math.random() * 5000) + 100,
  }));

  useEffect(() => {
    const fetchProfile = async () => {
      if (!targetUserId) return;
      try {
        const { data, error } = await supabase
          .from('users_profile')
          .select('name, avatar_url, bio, follower_count, following_count')
          .eq('id', targetUserId)
          .single();

        if (error) {
          // If no profile found in Supabase (e.g. for mock users), fallback to generic data
          setProfile({
            name: route.params?.mockName || 'User',
            avatar_url: route.params?.mockAvatar || null,
            bio: 'Health enthusiast. Believes in consistency over intensity.',
            follower_count: 1420,
            following_count: 234,
          });
        } else {
          setProfile({
             name: data.name,
             avatar_url: data.avatar_url,
             bio: data.bio || 'No bio yet.',
             follower_count: data.follower_count || 0,
             following_count: data.following_count || 0,
          });
        }
        
        // Check follow status
        if (currentUserId && targetUserId && !isMe) {
          const { data: followData } = await supabase
            .from('follows')
            .select('id')
            .eq('follower_id', currentUserId)
            .eq('following_id', targetUserId)
            .maybeSingle();
          setIsFollowing(!!followData);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [targetUserId, currentUserId, isMe]);

  const handleAction = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (isMe) {
      navigation.navigate('EditProfile');
      return;
    }

    if (followLoading) return;
    setFollowLoading(true);

    const prevFollowing = isFollowing;
    const prevCount = profile?.follower_count || 0;

    // Optimistic UI Update
    setIsFollowing(!prevFollowing);
    setProfile(prev => prev ? { 
      ...prev, 
      follower_count: prevFollowing ? Math.max(0, prev.follower_count - 1) : prev.follower_count + 1 
    } : null);

    try {
      if (prevFollowing) {
        // Unfollow
        await supabase
          .from('follows')
          .delete()
          .eq('follower_id', currentUserId)
          .eq('following_id', targetUserId);
      } else {
        // Follow
        await supabase
          .from('follows')
          .insert({ follower_id: currentUserId, following_id: targetUserId });
      }
    } catch (err) {
      console.log('Follow action failed:', err);
      // Revert on fail
      setIsFollowing(prevFollowing);
      setProfile(prev => prev ? { ...prev, follower_count: prevCount } : null);
    } finally {
      setFollowLoading(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <StatusBar 
          backgroundColor={colors.background} 
          barStyle={isDark ? 'light-content' : 'dark-content'} 
          translucent={false}
        />
        <View style={styles.container}>
          <View style={styles.header}>
           <SkeletonCard width={rs(30)} height={rs(30)} borderRadius={15} />
        </View>
        <View style={{ alignItems: 'center', marginTop: 20 }}>
           <SkeletonCard width={rs(90)} height={rs(90)} borderRadius={rs(45)} style={{ marginBottom: 16 }} />
           <SkeletonCard width={rs(150)} height={24} borderRadius={12} style={{ marginBottom: 8 }} />
           <SkeletonCard width={rs(200)} height={16} borderRadius={8} />
        </View>
      </View>
    </SafeAreaView>
    );
  }

  if (!profile) return null;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <StatusBar 
        backgroundColor={colors.background} 
        barStyle={isDark ? 'light-content' : 'dark-content'} 
        translucent={false}
      />
      <View style={styles.container}>
        <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{profile.name}</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}>
        
        {/* Profile Info */}
        <View style={styles.profileSection}>
          <View style={styles.avatarContainer}>
             {profile.avatar_url && !profile.avatar_url.includes('api.dicebear.com') ? (
               <Image source={{ uri: profile.avatar_url }} style={styles.avatarImage} />
             ) : (
               <View style={[styles.avatarImage, { backgroundColor: colors.surfaceHigh, justifyContent: 'center', alignItems: 'center' }]}>
                 {profile.avatar_url ? (
                     <Text style={{fontSize: 40}}>{profile.avatar_url}</Text> // Emoji fallback if it's an emoji
                 ) : (
                     <Ionicons name="person" size={40} color={colors.textMuted} />
                 )}
               </View>
             )}
          </View>

          <Text style={styles.name}>{profile.name}</Text>
          <Text style={styles.bio}>{profile.bio}</Text>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>{profile.follower_count}</Text>
              <Text style={styles.statLabel}>Followers</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>{profile.following_count}</Text>
              <Text style={styles.statLabel}>Following</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>{mockReelsGrid.length}</Text>
              <Text style={styles.statLabel}>Reels</Text>
            </View>
          </View>

          <TouchableOpacity 
            style={[
              styles.actionBtn, 
              { backgroundColor: isMe ? colors.surface : (isFollowing ? 'transparent' : colors.primary) },
              (!isMe && isFollowing) && { borderColor: colors.primary, borderWidth: 1 }
            ]}
            onPress={handleAction}
            disabled={followLoading}
          >
            {followLoading ? (
              <ActivityIndicator color={isFollowing ? colors.primary : '#FFF'} size="small" />
            ) : (
              <Text style={[
                styles.actionBtnText, 
                { color: isMe ? colors.textPrimary : (isFollowing ? colors.primary : '#FFF') }
              ]}>
                {isMe ? 'Edit Profile' : (isFollowing ? 'Following' : 'Follow')}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Reels Grid */}
        <View style={styles.gridTabs}>
          <Ionicons name="grid-outline" size={24} color={colors.primary} />
        </View>
        
        <View style={styles.gridContainer}>
          {mockReelsGrid.map((item, idx) => (
            <TouchableOpacity key={item.id} style={styles.gridItem}>
              <Image source={{ uri: item.thumb }} style={styles.gridImage} />
              <View style={styles.viewCountBadge}>
                <Ionicons name="play" size={12} color="#FFF" />
                <Text style={styles.viewCountText}>
                  {item.views > 1000 ? `${(item.views/1000).toFixed(1)}k` : item.views}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (colors: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: rs(16),
    paddingBottom: rs(12),
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: rf(16),
    color: colors.textPrimary,
  },
  backBtn: {
    width: rs(40),
    height: rs(40),
    justifyContent: 'center',
  },
  profileSection: {
    alignItems: 'center',
    paddingHorizontal: rs(24),
    paddingTop: rs(24),
    paddingBottom: rs(16),
  },
  avatarContainer: {
    width: rs(90),
    height: rs(90),
    borderRadius: rs(45),
    borderWidth: 3,
    borderColor: colors.primary,
    padding: rs(2),
    marginBottom: rs(16),
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: rs(45),
  },
  name: {
    fontFamily: 'PlayfairDisplay',
    fontSize: rf(22),
    color: colors.textPrimary,
    marginBottom: rs(8),
  },
  bio: {
    fontFamily: 'Metropolis',
    fontSize: rf(14),
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: rs(20),
    lineHeight: rf(20),
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: rs(24),
  },
  statBox: {
    alignItems: 'center',
    flex: 1,
  },
  statVal: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: rf(18),
    color: colors.textPrimary,
    marginBottom: rs(4),
  },
  statLabel: {
    fontFamily: 'Metropolis',
    fontSize: rf(13),
    color: colors.textMuted,
  },
  actionBtn: {
    width: '100%',
    height: rs(44),
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: rs(8),
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionBtnText: {
    fontFamily: 'Metropolis-SemiBold',
    fontSize: rf(15),
  },
  gridTabs: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: rs(12),
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridItem: {
    width: ITEM_SIZE,
    height: ITEM_SIZE * 1.5,
    marginRight: GRID_SPACING,
    marginBottom: GRID_SPACING,
    position: 'relative',
  },
  gridImage: {
    width: '100%',
    height: '100%',
    backgroundColor: colors.surface,
  },
  viewCountBadge: {
    position: 'absolute',
    bottom: rs(8),
    left: rs(8),
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(4),
  },
  viewCountText: {
    color: '#FFF',
    fontFamily: 'Metropolis-SemiBold',
    fontSize: rf(11),
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
});
