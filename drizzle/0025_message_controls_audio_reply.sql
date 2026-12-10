CREATE TABLE message_conversation_user_state (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES message_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  is_pinned boolean NOT NULL DEFAULT false,
  is_archived boolean NOT NULL DEFAULT false,
  is_muted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT message_conversation_user_state_user_conversation_unique UNIQUE (user_id, conversation_id)
);
--> statement-breakpoint
CREATE INDEX message_conversation_user_state_user_flags_idx
  ON message_conversation_user_state(user_id, is_archived, is_pinned);
--> statement-breakpoint
ALTER TABLE chat_messages ADD COLUMN delivered_at timestamptz;
--> statement-breakpoint
ALTER TABLE chat_messages ADD COLUMN reply_to_message_id uuid;
--> statement-breakpoint
ALTER TABLE chat_messages ADD COLUMN audio_object_key text;
--> statement-breakpoint
ALTER TABLE chat_messages ADD COLUMN audio_mime_type varchar(100);
--> statement-breakpoint
ALTER TABLE chat_messages ADD COLUMN audio_duration_ms integer;
--> statement-breakpoint
ALTER TABLE chat_messages ADD COLUMN audio_size_bytes integer;
--> statement-breakpoint
ALTER TABLE chat_messages ADD COLUMN audio_waveform jsonb;
--> statement-breakpoint
ALTER TABLE chat_messages
  ADD CONSTRAINT chat_messages_reply_to_message_id_fk
  FOREIGN KEY (reply_to_message_id) REFERENCES chat_messages(id) ON DELETE SET NULL;
--> statement-breakpoint
CREATE INDEX chat_messages_reply_to_idx ON chat_messages(reply_to_message_id);
--> statement-breakpoint
ALTER TABLE chat_messages DROP CONSTRAINT IF EXISTS chat_messages_kind_check;
--> statement-breakpoint
ALTER TABLE chat_messages
  ADD CONSTRAINT chat_messages_kind_check CHECK (kind IN ('text', 'image', 'product', 'audio'));
--> statement-breakpoint
ALTER TABLE chat_messages
  ADD CONSTRAINT chat_messages_audio_metadata_check CHECK (
    (kind <> 'audio') OR (
      audio_object_key IS NOT NULL
      AND audio_mime_type IS NOT NULL
      AND audio_duration_ms BETWEEN 1 AND 120000
      AND audio_size_bytes BETWEEN 1 AND 5242880
    )
  );
