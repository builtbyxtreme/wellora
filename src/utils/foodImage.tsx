import React, { useState } from 'react';
import { View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';

import { SkeletonCard } from '../components/SkeletonCard';

// ─── Fallback URL ─────────────────────────────────────────────────────────────
// Used when both image_url and Unsplash fail (network error, 404, etc.)
const STATIC_FALLBACK =
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&h=300&fit=crop&auto=format';

// ─── URL Resolver ─────────────────────────────────────────────────────────────

/**
 * Priority order:
 * 1. meal.image_url from Supabase Storage  (controlled, fastest)
 * 2. Unsplash search by meal name          (free, good quality)
 * 3. Static Unsplash fallback              (last resort — no broken images)
 */
export function getFoodImageUrl(meal: {
  image_url?: string | null;
  name: string;
  category?: string;
}): string {
  if (meal.image_url) return meal.image_url;

  // Unsplash random photo by search term — uses the stable /photo endpoint
  // to avoid the deprecated /source redirect (which now returns 404)
  const query = encodeURIComponent(`${meal.name} indian food healthy`);
  return `https://api.unsplash.com/photos/random?query=${query}&w=400&h=300&fit=crop&auto=format&client_id=DEMO_PLACEHOLDER`;
}

/**
 * A simpler, CDN-stable URL for embedding in <Image> without an API key.
 * Uses a curated Unsplash photo ID based on meal category.
 */
export function getFoodImageFallbackUrl(category?: string): string {
  const categoryMap: Record<string, string> = {
    Breakfast:       'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?w=400&h=300&fit=crop',
    Lunch:           'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=400&h=300&fit=crop',
    Dinner:          'https://images.unsplash.com/photo-1547592180-85f173990554?w=400&h=300&fit=crop',
    'Evening Snack': 'https://images.unsplash.com/photo-1544025162-d76694265947?w=400&h=300&fit=crop',
    Cheat:           'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&h=300&fit=crop',
  };
  return categoryMap[category || ''] ?? STATIC_FALLBACK;
}

// ─── FoodImage Component ──────────────────────────────────────────────────────

interface FoodImageProps {
  meal: {
    image_url?: string | null;
    name: string;
    category?: string;
  };
  width: number;
  height: number;
  borderRadius?: number;
  resizeMode?: 'cover' | 'contain' | 'stretch';
  style?: object;
}

/**
 * Optimised food image with:
 * - Skeleton shimmer while loading
 * - Fade-in on load complete
 * - Graceful error fallback (category-based static URL, no broken icon)
 */
export function FoodImage({
  meal,
  width,
  height,
  borderRadius = 0,
  resizeMode = 'cover',
  style,
}: FoodImageProps) {
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(false);
  const opacity = useSharedValue(0);

  const imageStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  const onLoad = () => {
    setLoading(false);
    opacity.value = withTiming(1, { duration: 300 });
  };

  const onError = () => {
    setError(true);
    setLoading(false);
    opacity.value = withTiming(1, { duration: 200 });
  };

  // Build source URI:
  // - If errored → stable category fallback (never a broken image)
  // - Otherwise  → Supabase URL if set, else Unsplash search
  const uri: string = error
    ? getFoodImageFallbackUrl(meal.category)
    : (meal.image_url ?? `https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=${width}&h=${height}&fit=crop`);

  return (
    <View style={[{ width, height, borderRadius, overflow: 'hidden' }, style]}>
      {loading && (
        <SkeletonCard
          width={width}
          height={height}
          borderRadius={0}
          style={{ position: 'absolute', top: 0, left: 0 }}
        />
      )}
      <Animated.Image
        source={{ uri }}
        style={[{ width, height }, imageStyle]}
        resizeMode={resizeMode}
        onLoad={onLoad}
        onError={onError}
      />
    </View>
  );
}
