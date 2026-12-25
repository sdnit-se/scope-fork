SET search_path = marketing_delivery;
-- What was sent, and what became of it. A reply from the shared inbox is one of the queues.
CREATE TABLE campaign_run (id uuid PRIMARY KEY, campaign_id uuid NOT NULL, member_id uuid NOT NULL, payload jsonb NOT NULL, state text NOT NULL DEFAULT 'operator-required' CHECK (state IN ('operator-required', 'released', 'cancelled')), created_at timestamptz NOT NULL DEFAULT now(), released_at timestamptz, cancelled_by uuid, cancelled_at timestamptz);
CREATE TABLE campaign_content (run_id uuid PRIMARY KEY REFERENCES campaign_run (id), payload jsonb NOT NULL);
CREATE TABLE campaign_preview (id uuid PRIMARY KEY, campaign_id uuid NOT NULL, member_id uuid NOT NULL, payload jsonb NOT NULL, expires_at timestamptz NOT NULL);
CREATE TABLE intent (id uuid PRIMARY KEY, contact_id uuid NOT NULL REFERENCES contact (id), queue_name text NOT NULL, payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'), scheduled_for timestamptz, state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'attempting', 'accepted', 'uncertain', 'suppressed', 'cancelled', 'held')), attempt_id uuid, client_message_id text, smtp_response text, reason text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), content_run_id uuid GENERATED ALWAYS AS ((payload ->> 'contentRef')::uuid) STORED REFERENCES campaign_content (run_id),
  CHECK ((state IN ('attempting', 'accepted', 'uncertain')) = (attempt_id IS NOT NULL)), CHECK ((state = 'accepted') = (client_message_id IS NOT NULL)), CHECK ((state = 'accepted') = (smtp_response IS NOT NULL)), CHECK ((payload ->> 'id')::uuid IS NOT DISTINCT FROM id), CHECK ((payload ->> 'contactId')::uuid IS NOT DISTINCT FROM contact_id),
  CHECK (payload ->> 'queue' IS NOT DISTINCT FROM queue_name), CHECK ((payload ->> 'scheduledFor')::timestamptz IS NOT DISTINCT FROM scheduled_for));
CREATE TABLE ses_message (provider_message_id text PRIMARY KEY, intent_id uuid NOT NULL REFERENCES intent (id), attempt_id uuid NOT NULL, UNIQUE (intent_id, attempt_id));
CREATE TABLE ses_feedback_pending (body_hash text PRIMARY KEY, received_at timestamptz NOT NULL DEFAULT clock_timestamp());
CREATE TABLE ses_feedback (event_key text PRIMARY KEY CHECK (event_key ~ '^[a-f0-9]{64}$'), provider_message_id text NOT NULL REFERENCES ses_message (provider_message_id), kind text NOT NULL CHECK (kind IN ('delivery', 'permanent_bounce', 'transient_bounce', 'undetermined_bounce', 'complaint', 'send', 'reject', 'rendering_failure', 'delivery_delay')),
  recipient text NOT NULL, occurred_at timestamptz NOT NULL, feedback_id text, recorded_at timestamptz NOT NULL DEFAULT clock_timestamp());
CREATE FUNCTION protect_intent() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Immutable send intent'; END $$;
CREATE TRIGGER protect_campaign_run BEFORE UPDATE ON campaign_run FOR EACH ROW EXECUTE FUNCTION protect_intent();
CREATE TRIGGER protect_intent BEFORE UPDATE ON intent FOR EACH ROW EXECUTE FUNCTION protect_intent();
CREATE TRIGGER protect_ses_feedback BEFORE UPDATE OR DELETE ON ses_feedback FOR EACH ROW EXECUTE FUNCTION protect_intent();
CREATE TRIGGER protect_ses_message BEFORE UPDATE OR DELETE ON ses_message FOR EACH ROW EXECUTE FUNCTION protect_intent();
CREATE TABLE replacement_switch (flow text PRIMARY KEY, mode text NOT NULL CHECK (mode IN ('off', 'test', 'on')), changed_by text NOT NULL, changed_at timestamptz NOT NULL);
CREATE TABLE replacement_switch_change (id bigserial PRIMARY KEY, flow text NOT NULL, mode text NOT NULL, changed_by text NOT NULL, waiting text, waiting_count integer NOT NULL, changed_at timestamptz NOT NULL DEFAULT clock_timestamp());
