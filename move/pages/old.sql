-- The pages of records, beside the dashboards' that stand in the same tables, and the groups of fields on them.
CREATE TABLE core."pageLayout" (id uuid PRIMARY KEY, name varchar NOT NULL, type text NOT NULL DEFAULT 'RECORD_PAGE', "objectMetadataId" uuid REFERENCES core."objectMetadata", "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now(), "deletedAt" timestamptz,
  "defaultTabToFocusOnMobileAndSidePanelId" uuid, "isFirstTabPinned" boolean NOT NULL DEFAULT true, "isSystemSideEffect" boolean NOT NULL DEFAULT true, "universalIdentifier" uuid NOT NULL DEFAULT uuid_generate_v4());
ALTER TABLE core."pageLayoutTab" ADD COLUMN overrides jsonb;
ALTER TABLE core."pageLayoutWidget" ADD COLUMN overrides jsonb, ADD COLUMN "conditionalAvailabilityExpression" text;
CREATE TABLE core."viewFieldGroup" (id uuid PRIMARY KEY, name text NOT NULL, position double precision NOT NULL DEFAULT 0, "isVisible" boolean NOT NULL DEFAULT true, "viewId" uuid NOT NULL REFERENCES core.view ON DELETE CASCADE, "isActive" boolean NOT NULL DEFAULT true, overrides jsonb, "deletedAt" timestamptz);
ALTER TABLE core."viewField" ADD COLUMN "viewFieldGroupId" uuid;
CREATE TABLE core."featureFlag" (key text NOT NULL, value boolean NOT NULL);
