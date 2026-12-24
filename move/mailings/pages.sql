SET search_path = mail;
CREATE TABLE sends (id uuid PRIMARY KEY, email_id uuid NOT NULL REFERENCES emails (id), revision bigint NOT NULL, sent_by uuid NOT NULL, list_id uuid NOT NULL, list_name text NOT NULL, sender text NOT NULL, goes_at timestamptz NOT NULL, people integer NOT NULL, reached integer NOT NULL DEFAULT 0, ended text CHECK (ended IN ('sent', 'stopped')),
  first_name text NOT NULL, first_email text NOT NULL, subject text NOT NULL, html text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
