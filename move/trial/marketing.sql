-- The old marketing service's own database to try things on, as far as `move` reads it, with the names, types and guards that it gave them.
CREATE SCHEMA marketing_delivery;
SET search_path = marketing_delivery;

CREATE TABLE intake_submission (id uuid PRIMARY KEY, key_id text NOT NULL, submission_id text NOT NULL, source_form_id text NOT NULL, payload jsonb NOT NULL, payload_hash text NOT NULL CHECK (payload_hash ~ '^[a-f0-9]{64}$'), received_at timestamptz NOT NULL DEFAULT clock_timestamp(), UNIQUE (key_id, submission_id));
CREATE FUNCTION protect_intake_evidence() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Immutable intake evidence'; END $$;
CREATE TRIGGER protect_intake_submission BEFORE UPDATE OR DELETE ON intake_submission FOR EACH ROW EXECUTE FUNCTION protect_intake_evidence();
CREATE TABLE intake_processing (submission uuid PRIMARY KEY REFERENCES intake_submission (id), state text NOT NULL CHECK (state IN ('pending', 'processed', 'held', 'spam')), reason text, form_id uuid, person_id uuid, resolution text CHECK (resolution IN ('matched', 'created', 'ambiguous', 'no-match')), outcome jsonb NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(), handled_at timestamptz, handled_by uuid, handled_by_name text, opportunity_id uuid, triage_state text NOT NULL DEFAULT 'open' CHECK (triage_state IN ('open', 'handled', 'spam')), triage_initialized boolean NOT NULL DEFAULT true);
CREATE UNIQUE INDEX intake_processing_application ON intake_processing ((outcome ->> 'applicationId')) WHERE outcome ? 'applicationId';
CREATE TABLE intake_owner_notice (submission uuid PRIMARY KEY REFERENCES intake_submission (id), recipient text NOT NULL, sent_at timestamptz NOT NULL DEFAULT clock_timestamp());
CREATE TABLE scope_notice_delivery (notice_id uuid NOT NULL, recipient text NOT NULL, state text NOT NULL DEFAULT 'attempting', changed_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (notice_id, recipient));
