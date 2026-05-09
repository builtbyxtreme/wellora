-- ══════════════════════════════════════════
-- BLOCK A: goal_attained tracking
-- ══════════════════════════════════════════

ALTER TABLE users_profile
  ADD COLUMN IF NOT EXISTS goal_attained_at TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS goal_attained_weight DECIMAL(5,2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS plan_cycle TEXT DEFAULT NULL;
  -- plan_cycle: 'weekly' | 'monthly'

-- ══════════════════════════════════════════
-- BLOCK B: add goal_attained to points base
-- (handled in app code, no DB change needed)
-- ══════════════════════════════════════════

-- Add to BASE_POINTS in pointsEngine.ts:
-- goal_attained: 80

-- ══════════════════════════════════════════
-- BLOCK C: streak bonus dedup tracking
-- ══════════════════════════════════════════

CREATE TABLE IF NOT EXISTS streak_bonus_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users_profile(id) ON DELETE CASCADE,
  milestone TEXT NOT NULL,   -- 'streak_3day' | 'streak_7day' | 'streak_14day'
  awarded_at TIMESTAMPTZ DEFAULT NOW(),
  streak_count INT,
  UNIQUE(user_id, milestone, streak_count)
  -- unique per streak cycle: if streak breaks and rebuilds, new streak_count
);

ALTER TABLE streak_bonus_log ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'streak_bonus_log' AND policyname = 'Users manage own streak log'
  ) THEN
    CREATE POLICY "Users manage own streak log"
      ON streak_bonus_log FOR ALL USING (auth.uid() = user_id);
  END IF;
END $$;

-- ══════════════════════════════════════════
-- BLOCK D: daily award dedup (prevent double points)
-- ══════════════════════════════════════════

CREATE TABLE IF NOT EXISTS daily_awards_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users_profile(id) ON DELETE CASCADE,
  award_date DATE NOT NULL DEFAULT CURRENT_DATE,
  action TEXT NOT NULL,
  awarded_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, award_date, action)
);

ALTER TABLE daily_awards_log ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'daily_awards_log' AND policyname = 'Users manage own daily awards'
  ) THEN
    CREATE POLICY "Users manage own daily awards"
      ON daily_awards_log FOR ALL USING (auth.uid() = user_id);
  END IF;
END $$;

-- ══════════════════════════════════════════
-- BLOCK E: total_points trigger (safe version)
-- ══════════════════════════════════════════

ALTER TABLE users_profile
  ADD COLUMN IF NOT EXISTS total_points INT DEFAULT 0;

CREATE OR REPLACE FUNCTION sync_user_total_points()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE users_profile
  SET total_points = (
    SELECT COALESCE(SUM(points), 0)
    FROM wellora_points
    WHERE user_id = NEW.user_id
  )
  WHERE id = NEW.user_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_sync_points ON wellora_points;
CREATE TRIGGER trigger_sync_points
  AFTER INSERT ON wellora_points
  FOR EACH ROW EXECUTE FUNCTION sync_user_total_points();

-- ══════════════════════════════════════════
-- BLOCK F: theme preference (stored server-side as backup)
-- (primary storage is AsyncStorage in app)
-- ══════════════════════════════════════════

ALTER TABLE users_profile
  ADD COLUMN IF NOT EXISTS theme_preference TEXT DEFAULT 'dark';
  -- 'dark' | 'light'
