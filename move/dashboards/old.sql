-- Dashboards, with what stands on them.
SELECT pg_temp.records('dashboard', 'title text, "pageLayoutId" uuid');
CREATE TABLE core."pageLayoutTab" (id uuid PRIMARY KEY, title varchar NOT NULL, icon varchar, position double precision NOT NULL DEFAULT 0, "pageLayoutId" uuid NOT NULL, "deletedAt" timestamptz, "isActive" boolean NOT NULL DEFAULT true);
CREATE TABLE core."pageLayoutWidget" (id uuid PRIMARY KEY, "pageLayoutTabId" uuid NOT NULL, title varchar NOT NULL, type text NOT NULL DEFAULT 'GRAPH', "objectMetadataId" uuid, "gridPosition" jsonb, position jsonb, configuration jsonb NOT NULL, "deletedAt" timestamptz, "isActive" boolean NOT NULL DEFAULT true);
ALTER TABLE core."fieldMetadata" ADD COLUMN IF NOT EXISTS "relationTargetObjectMetadataId" uuid;
