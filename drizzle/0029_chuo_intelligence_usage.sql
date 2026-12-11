CREATE TABLE ai_usage_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  provider varchar(16) NOT NULL,
  model varchar(120) NOT NULL,
  feature varchar(40) NOT NULL,
  status varchar(16) NOT NULL,
  input_tokens integer NOT NULL DEFAULT 0,
  output_tokens integer NOT NULL DEFAULT 0,
  total_tokens integer NOT NULL DEFAULT 0,
  latency_ms integer NOT NULL DEFAULT 0,
  error_code varchar(80),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ai_usage_events_provider_check CHECK (provider IN ('groq', 'openai')),
  CONSTRAINT ai_usage_events_feature_check CHECK (feature IN ('generate_listing', 'improve_title', 'improve_description', 'search_products')),
  CONSTRAINT ai_usage_events_status_check CHECK (status IN ('success', 'error')),
  CONSTRAINT ai_usage_events_tokens_check CHECK (input_tokens >= 0 AND output_tokens >= 0 AND total_tokens >= 0),
  CONSTRAINT ai_usage_events_latency_check CHECK (latency_ms >= 0)
);
--> statement-breakpoint
CREATE INDEX ai_usage_events_created_idx ON ai_usage_events (created_at DESC);
--> statement-breakpoint
CREATE INDEX ai_usage_events_provider_created_idx ON ai_usage_events (provider, created_at DESC);
--> statement-breakpoint
CREATE INDEX ai_usage_events_feature_created_idx ON ai_usage_events (feature, created_at DESC);
