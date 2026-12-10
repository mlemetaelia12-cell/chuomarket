ALTER TABLE users ADD COLUMN last_seen_at timestamptz;
--> statement-breakpoint
ALTER TABLE chat_messages ADD COLUMN deleted_at timestamptz;
--> statement-breakpoint
CREATE TABLE chat_message_user_states (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES chat_messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  deleted_for_me_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX chat_message_user_states_message_user_unique
  ON chat_message_user_states(message_id, user_id);
--> statement-breakpoint
CREATE INDEX chat_message_user_states_user_idx
  ON chat_message_user_states(user_id, deleted_for_me_at);
--> statement-breakpoint
CREATE TABLE chat_message_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES chat_messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  emoji varchar(16) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX chat_message_reactions_message_user_emoji_unique
  ON chat_message_reactions(message_id, user_id, emoji);
--> statement-breakpoint
CREATE INDEX chat_message_reactions_message_idx
  ON chat_message_reactions(message_id, created_at);
--> statement-breakpoint
CREATE TABLE message_typing_states (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES message_threads(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  typing_until timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX message_typing_states_thread_user_unique
  ON message_typing_states(thread_id, user_id);
--> statement-breakpoint
CREATE INDEX message_typing_states_thread_until_idx
  ON message_typing_states(thread_id, typing_until);
--> statement-breakpoint
CREATE TABLE user_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_blocks_no_self_check CHECK (blocker_id <> blocked_user_id)
);
--> statement-breakpoint
CREATE UNIQUE INDEX user_blocks_pair_unique ON user_blocks(blocker_id, blocked_user_id);
--> statement-breakpoint
CREATE INDEX user_blocks_blocked_user_idx ON user_blocks(blocked_user_id, created_at);
