-- RPC function to check and refresh chatbot tokens in a 24-hour cycle.
-- This should be run in the Supabase SQL Editor.

CREATE OR REPLACE FUNCTION check_and_refresh_tokens(
  p_user_id UUID, 
  p_plan_type TEXT, 
  p_message_tokens INT DEFAULT 1
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_plan_limit INT;
  v_last_reset TIMESTAMP WITH TIME ZONE;
  v_tokens_used INT;
  v_resets_in_seconds INT;
  v_allowed BOOLEAN;
  v_remaining INT;
  v_now TIMESTAMP WITH TIME ZONE := NOW();
BEGIN
  -- 1. Determine plan limits
  IF p_plan_type = 'premiumPlus' THEN
    RETURN jsonb_build_object(
      'allowed', true,
      'remaining', 999999,
      'resets_in_seconds', 0
    );
  ELSIF p_plan_type = 'premium' THEN
    v_plan_limit := 300;
  ELSIF p_plan_type = 'basic' THEN
    v_plan_limit := 150;
  ELSIF p_plan_type IN ('trial7day', 'trial3day') THEN
    v_plan_limit := 50;
  ELSE
    v_plan_limit := 0;
  END IF;

  -- 2. Fetch current usage (or create if not exists)
  SELECT last_reset, tokens_used 
  INTO v_last_reset, v_tokens_used
  FROM chat_usage 
  WHERE user_id = p_user_id;

  IF NOT FOUND THEN
    -- First time user is sending a message
    INSERT INTO chat_usage (user_id, tokens_used, last_reset)
    VALUES (p_user_id, p_message_tokens, v_now);
    
    RETURN jsonb_build_object(
      'allowed', true,
      'remaining', GREATEST(0, v_plan_limit - p_message_tokens),
      'resets_in_seconds', 86400
    );
  END IF;

  -- 3. Check if 24 hours have passed
  IF EXTRACT(EPOCH FROM (v_now - v_last_reset)) >= 86400 THEN
    -- 24 hours passed, reset cycle
    v_tokens_used := p_message_tokens;
    v_last_reset := v_now;
    v_allowed := true;
    v_resets_in_seconds := 86400;

    UPDATE chat_usage 
    SET tokens_used = v_tokens_used, last_reset = v_last_reset
    WHERE user_id = p_user_id;

  ELSE
    -- Under 24 hours, check limits
    IF v_tokens_used >= v_plan_limit THEN
      v_allowed := false;
      v_resets_in_seconds := 86400 - EXTRACT(EPOCH FROM (v_now - v_last_reset))::INT;
      v_remaining := 0;
    ELSE
      v_allowed := true;
      v_tokens_used := v_tokens_used + p_message_tokens;
      v_resets_in_seconds := 86400 - EXTRACT(EPOCH FROM (v_now - v_last_reset))::INT;
      
      UPDATE chat_usage 
      SET tokens_used = v_tokens_used
      WHERE user_id = p_user_id;
    END IF;
  END IF;

  v_remaining := GREATEST(0, v_plan_limit - v_tokens_used);

  RETURN jsonb_build_object(
    'allowed', v_allowed,
    'remaining', v_remaining,
    'resets_in_seconds', v_resets_in_seconds
  );
END;
$$;
