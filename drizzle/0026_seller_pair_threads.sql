CREATE TABLE message_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_low_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  participant_high_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT message_threads_pair_unique UNIQUE (participant_low_id, participant_high_id),
  CONSTRAINT message_threads_distinct_participants_check CHECK (participant_low_id < participant_high_id)
);
--> statement-breakpoint
CREATE INDEX message_threads_low_participant_idx ON message_threads(participant_low_id, updated_at);
--> statement-breakpoint
CREATE INDEX message_threads_high_participant_idx ON message_threads(participant_high_id, updated_at);
--> statement-breakpoint
CREATE TABLE message_thread_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES message_threads(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES message_conversations(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT message_thread_conversations_conversation_unique UNIQUE (conversation_id),
  CONSTRAINT message_thread_conversations_pair_unique UNIQUE (thread_id, conversation_id)
);
--> statement-breakpoint
CREATE INDEX message_thread_conversations_thread_idx ON message_thread_conversations(thread_id, created_at);
--> statement-breakpoint
CREATE TABLE message_thread_user_state (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES message_threads(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  is_pinned boolean NOT NULL DEFAULT false,
  is_archived boolean NOT NULL DEFAULT false,
  is_muted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT message_thread_user_state_user_thread_unique UNIQUE (user_id, thread_id)
);
--> statement-breakpoint
CREATE INDEX message_thread_user_state_user_flags_idx ON message_thread_user_state(user_id, is_archived, is_pinned);
--> statement-breakpoint
INSERT INTO message_threads (participant_low_id, participant_high_id)
SELECT DISTINCT LEAST(buyer_id, seller_id), GREATEST(buyer_id, seller_id)
FROM message_conversations
ON CONFLICT (participant_low_id, participant_high_id) DO NOTHING;
--> statement-breakpoint
INSERT INTO message_thread_conversations (thread_id, conversation_id)
SELECT t.id, c.id
FROM message_conversations c
JOIN message_threads t
  ON t.participant_low_id = LEAST(c.buyer_id, c.seller_id)
 AND t.participant_high_id = GREATEST(c.buyer_id, c.seller_id)
ON CONFLICT (conversation_id) DO NOTHING;
--> statement-breakpoint
INSERT INTO message_thread_user_state (thread_id, user_id, is_pinned, is_archived, is_muted)
SELECT mtc.thread_id, state.user_id, bool_or(state.is_pinned), bool_and(state.is_archived), bool_or(state.is_muted)
FROM message_conversation_user_state state
JOIN message_thread_conversations mtc ON mtc.conversation_id = state.conversation_id
GROUP BY mtc.thread_id, state.user_id
ON CONFLICT (user_id, thread_id) DO UPDATE SET
  is_pinned = EXCLUDED.is_pinned,
  is_archived = EXCLUDED.is_archived,
  is_muted = EXCLUDED.is_muted,
  updated_at = now();
