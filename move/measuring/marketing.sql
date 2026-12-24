SET search_path = marketing_delivery;
-- Who opened and clicked: in a mailing, and in what a seller wrote to somebody who had agreed.
CREATE TABLE campaign_tracking (run_id uuid PRIMARY KEY, clicks boolean NOT NULL, opens boolean NOT NULL, recorded_at timestamptz NOT NULL DEFAULT clock_timestamp());
CREATE TABLE campaign_copy_tracking (intent_id uuid PRIMARY KEY REFERENCES intent (id), links boolean NOT NULL, image boolean NOT NULL);
CREATE TABLE campaign_open (id uuid PRIMARY KEY, intent_id uuid NOT NULL REFERENCES intent (id), received_at timestamptz NOT NULL DEFAULT clock_timestamp(), excluded text);
CREATE TABLE engagement_click (id uuid PRIMARY KEY, intent_id uuid NOT NULL REFERENCES intent (id), url text NOT NULL, person_id uuid, campaign_id uuid, received_at timestamptz NOT NULL DEFAULT clock_timestamp(), scanner_signal text, landing_confirmed_at timestamptz, visitor_id text, qualification text CHECK (qualification IN ('qualified', 'unqualified')), reason text);
CREATE TABLE sales_mail_choice (id uuid PRIMARY KEY, person_id uuid NOT NULL, address_key text NOT NULL, invitation uuid, invited_at timestamptz NOT NULL DEFAULT now(), state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'granted', 'declined', 'withdrawn')), wording text, decided_at timestamptz, withdrawn_at timestamptz, UNIQUE (person_id, address_key));
CREATE TABLE sales_mail (id uuid PRIMARY KEY, choice_id uuid NOT NULL REFERENCES sales_mail_choice (id), note_id uuid UNIQUE NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), opened_at timestamptz, clicked_at timestamptz);
