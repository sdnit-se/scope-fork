-- An old database to try things on: the tables that `move` reads, with the names, types and links that the old program gave them, and an
-- invented company. What a choice may be is invented too, where the old program did not come with it.
CREATE EXTENSION "uuid-ossp";
CREATE EXTENSION citext;
CREATE SCHEMA core;
CREATE SCHEMA scope;
CREATE SCHEMA workspace_trial;
SET search_path = workspace_trial, core, public;

CREATE TYPE actor AS ENUM ('EMAIL', 'CALENDAR', 'WORKFLOW', 'AGENT', 'API', 'IMPORT', 'MANUAL', 'SYSTEM', 'WEBHOOK', 'APPLICATION');
CREATE FUNCTION pg_temp.records(name text, columns text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN
  EXECUTE format('CREATE TABLE %I (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now(), "deletedAt" timestamptz, position double precision NOT NULL DEFAULT 0,
    "createdBySource" actor NOT NULL DEFAULT ''MANUAL'', "createdByWorkspaceMemberId" uuid, "createdByName" text NOT NULL DEFAULT ''System'', "createdByContext" jsonb,
    "updatedBySource" actor NOT NULL DEFAULT ''MANUAL'', "updatedByWorkspaceMemberId" uuid, "updatedByName" text NOT NULL DEFAULT ''System'', "updatedByContext" jsonb, %s)', name, columns);
END $$;
CREATE FUNCTION pg_temp.choices(name text, list text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN
  EXECUTE format('CREATE TYPE %I AS ENUM (%s)', name, (SELECT string_agg(quote_literal(x), ',') FROM unnest(string_to_array(list, ' ')) x));
END $$;

CREATE TABLE core.workspace (id uuid PRIMARY KEY, "databaseSchema" varchar, "deletedAt" timestamptz, "trashRetentionDays" int NOT NULL DEFAULT 14);
CREATE TABLE core."user" (id uuid PRIMARY KEY, email citext NOT NULL, disabled boolean NOT NULL DEFAULT false, "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now(), "deletedAt" timestamptz);
CREATE TABLE core."userWorkspace" (id uuid PRIMARY KEY, "userId" uuid NOT NULL REFERENCES core."user" ON DELETE CASCADE, "workspaceId" uuid NOT NULL, "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now(), "deletedAt" timestamptz);
CREATE TABLE core."userSession" (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "tokenHash" text NOT NULL UNIQUE, "userId" uuid NOT NULL REFERENCES core."user" ON DELETE CASCADE, "workspaceId" uuid, "userWorkspaceId" uuid REFERENCES core."userWorkspace" ON DELETE CASCADE, "authProvider" text NOT NULL,
  "isImpersonating" boolean NOT NULL DEFAULT false, "impersonatorUserWorkspaceId" uuid, "impersonatedUserWorkspaceId" uuid, "userAgent" text, "ipAddress" text, "expiresAt" timestamptz NOT NULL, "lastActiveAt" timestamptz NOT NULL, "revokedAt" timestamptz, "revokedReason" text,
  "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now(), country text, region text, city text);
CREATE TABLE core.role (id uuid PRIMARY KEY, label varchar NOT NULL, "applicationId" uuid NOT NULL, "canReadAllObjectRecords" boolean NOT NULL DEFAULT false, "canUpdateAllObjectRecords" boolean NOT NULL DEFAULT false, "canSoftDeleteAllObjectRecords" boolean NOT NULL DEFAULT false, "canDestroyAllObjectRecords" boolean NOT NULL DEFAULT false, "createdAt" timestamptz NOT NULL DEFAULT now());
CREATE TABLE core."roleTarget" (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "workspaceId" uuid NOT NULL, "roleId" uuid NOT NULL REFERENCES core.role ON DELETE CASCADE, "userWorkspaceId" uuid, "agentId" uuid, "apiKeyId" uuid, "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now(),
  "universalIdentifier" uuid NOT NULL, "applicationId" uuid NOT NULL, UNIQUE ("workspaceId", "userWorkspaceId"));
CREATE TABLE core."objectMetadata" (id uuid PRIMARY KEY, "nameSingular" varchar NOT NULL, "labelSingular" varchar NOT NULL DEFAULT '', "labelPlural" varchar NOT NULL, description text, icon varchar, "openRecordIn" text NOT NULL DEFAULT 'USER_CHOICE', "isActive" boolean NOT NULL DEFAULT true, "isSystem" boolean NOT NULL DEFAULT false, overrides jsonb, "updatedAt" timestamptz NOT NULL DEFAULT now());
CREATE TABLE core."fieldMetadata" (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "objectMetadataId" uuid NOT NULL REFERENCES core."objectMetadata", type varchar NOT NULL, name varchar NOT NULL, label varchar NOT NULL, description text, icon varchar, "defaultValue" jsonb, options jsonb, settings jsonb, "isActive" boolean NOT NULL DEFAULT true, overrides jsonb, "updatedAt" timestamptz NOT NULL DEFAULT now());
CREATE TABLE core."objectPermission" (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "roleId" uuid NOT NULL, "objectMetadataId" uuid NOT NULL, "canReadObjectRecords" boolean, "canUpdateObjectRecords" boolean, "canSoftDeleteObjectRecords" boolean, "canDestroyObjectRecords" boolean);
CREATE TABLE core."fieldPermission" (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "roleId" uuid NOT NULL, "objectMetadataId" uuid NOT NULL, "fieldMetadataId" uuid NOT NULL, "canReadFieldValue" boolean, "canUpdateFieldValue" boolean);
-- Views, and their parts in tables of their own.
CREATE TABLE core.view (id uuid PRIMARY KEY, name text NOT NULL, "objectMetadataId" uuid NOT NULL REFERENCES core."objectMetadata", type text NOT NULL DEFAULT 'TABLE', key text, icon text NOT NULL DEFAULT 'IconList', position double precision NOT NULL DEFAULT 0, "isCompact" boolean NOT NULL DEFAULT false,
  "isCustom" boolean NOT NULL DEFAULT false, "openRecordIn" text NOT NULL DEFAULT 'SIDE_PANEL', "kanbanAggregateOperation" text, "kanbanAggregateOperationFieldMetadataId" uuid, "calendarLayout" text, "calendarFieldMetadataId" uuid, "calendarEndFieldMetadataId" uuid,
  "mainGroupByFieldMetadataId" uuid, "shouldHideEmptyGroups" boolean NOT NULL DEFAULT false, "kanbanColumnWidth" int, "groupLoadLimit" int NOT NULL DEFAULT 8, "anyFieldFilterValue" text, visibility text NOT NULL DEFAULT 'WORKSPACE', "isSystemSideEffect" boolean NOT NULL DEFAULT false, "isActive" boolean NOT NULL DEFAULT true,
  "createdByUserWorkspaceId" uuid, "workspaceId" uuid NOT NULL DEFAULT '00000000-0000-4000-8000-000000000001', "applicationId" uuid, "universalIdentifier" uuid, overrides jsonb, "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now(), "deletedAt" timestamptz);
CREATE TABLE core."viewField" (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "viewId" uuid NOT NULL REFERENCES core.view ON DELETE CASCADE, "fieldMetadataId" uuid NOT NULL REFERENCES core."fieldMetadata", "isVisible" boolean NOT NULL DEFAULT true, size int NOT NULL DEFAULT 150, position double precision NOT NULL DEFAULT 0, "aggregateOperation" text, "isActive" boolean NOT NULL DEFAULT true, overrides jsonb, "deletedAt" timestamptz);
CREATE TABLE core."viewFilterGroup" (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "viewId" uuid NOT NULL REFERENCES core.view ON DELETE CASCADE, "parentViewFilterGroupId" uuid, "logicalOperator" text NOT NULL DEFAULT 'AND', "positionInViewFilterGroup" double precision, "deletedAt" timestamptz);
CREATE TABLE core."viewFilter" (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "viewId" uuid NOT NULL REFERENCES core.view ON DELETE CASCADE, "fieldMetadataId" uuid NOT NULL REFERENCES core."fieldMetadata", operand text NOT NULL, value jsonb NOT NULL, "viewFilterGroupId" uuid, "positionInViewFilterGroup" double precision, "subFieldName" text, "relationTargetFieldMetadataId" uuid, "createdAt" timestamptz NOT NULL DEFAULT clock_timestamp(), "deletedAt" timestamptz);
CREATE TABLE core."viewGroup" (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "viewId" uuid NOT NULL REFERENCES core.view ON DELETE CASCADE, "isVisible" boolean NOT NULL DEFAULT true, "fieldValue" text NOT NULL, position double precision NOT NULL, "deletedAt" timestamptz);
CREATE TABLE core."viewSort" (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), "viewId" uuid NOT NULL REFERENCES core.view ON DELETE CASCADE, "fieldMetadataId" uuid NOT NULL REFERENCES core."fieldMetadata", direction text NOT NULL DEFAULT 'ASC', "createdAt" timestamptz NOT NULL DEFAULT clock_timestamp(), "deletedAt" timestamptz);
CREATE TABLE core.application (id uuid PRIMARY KEY, name text NOT NULL);
CREATE TABLE core."applicationVariable" (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), key text NOT NULL, value text, "applicationId" uuid, "updatedAt" timestamptz NOT NULL DEFAULT now());

SELECT pg_temp.records('workspaceMember', $$"nameFirstName" text, "nameLastName" text, "colorScheme" text NOT NULL DEFAULT 'System', "uiScale" text NOT NULL DEFAULT 'Default', "openRecordIn" text NOT NULL DEFAULT 'SIDE_PANEL', locale text NOT NULL DEFAULT 'en', "avatarUrl" text, "userEmail" text UNIQUE, "jobTitle" text,
  "calendarStartDay" double precision NOT NULL DEFAULT 7, "userId" uuid NOT NULL, "timeZone" text NOT NULL DEFAULT 'system', "dateFormat" text NOT NULL DEFAULT 'SYSTEM', "timeFormat" text NOT NULL DEFAULT 'SYSTEM', "numberFormat" text NOT NULL DEFAULT 'SYSTEM'$$);

SELECT pg_temp.choices('company_companyType_enum', 'PUBLIC PRIVATE TELECOM'), pg_temp.choices('company_customerRelationship_enum', 'DESIRED FORMER CURRENT'), pg_temp.choices('company_technologies_enum', 'SAILS OARS ANCHORS'), pg_temp.choices('company_interestAreas_enum', 'HULLS RIGGING'),
  pg_temp.choices('company_ongoingDiscussions_enum', 'HULLS RIGGING'), pg_temp.choices('company_buys_enum', 'BOATS REPAIRS');
SELECT pg_temp.records('company', $$name text, "domainNamePrimaryLinkLabel" text, "domainNamePrimaryLinkUrl" text UNIQUE, "domainNameSecondaryLinks" jsonb, "addressAddressStreet1" text, "addressAddressStreet2" text, "addressAddressCity" text, "addressAddressPostcode" text, "addressAddressState" text, "addressAddressCountry" text,
  "addressAddressLat" numeric, "addressAddressLng" numeric, "linkedinLinkPrimaryLinkLabel" text, "linkedinLinkPrimaryLinkUrl" text, "linkedinLinkSecondaryLinks" jsonb, "annualRevenueAmountMicros" numeric, "annualRevenueCurrencyCode" text,
  "accountOwnerId" uuid REFERENCES "workspaceMember" ON DELETE SET NULL, "customerRelationship" "company_customerRelationship_enum", "companyType" "company_companyType_enum", "masterAccountId" uuid REFERENCES company ON DELETE CASCADE, "sourceOwner" text,
  technologies "company_technologies_enum"[], "interestAreas" "company_interestAreas_enum"[], "ongoingDiscussions" "company_ongoingDiscussions_enum"[], "accountDealCount" double precision, "lastActivityAt" timestamptz, "lastInvoiceAt" date, buys "company_buys_enum"[],
  "invoicedThisYearAmountMicros" numeric, "invoicedThisYearCurrencyCode" text, "invoicedLastYearAmountMicros" numeric, "invoicedLastYearCurrencyCode" text, "invoicedLastThreeMonthsAmountMicros" numeric, "invoicedLastThreeMonthsCurrencyCode" text,
  "brokeredThisYearAmountMicros" numeric, "brokeredThisYearCurrencyCode" text, "brokeredLastYearAmountMicros" numeric, "brokeredLastYearCurrencyCode" text, "brokeredFor" text, "invoicedVia" text, "kleerCustomerState" text, "kleerClientIds" text, overdue text, unpaid text, "paysAfterDays" double precision, "invoiceTrend" double precision$$);

SELECT pg_temp.choices('person_contactTypes_enum', 'RECRUITMENT CUSTOMER CONSULTANT_BROKER'), pg_temp.choices('person_subcontractor_enum', 'YES NO'), pg_temp.choices('person_businessRole_enum', 'IT_MANAGER CEO PURCHASING_MANAGER CONSULTANT CFO CIO SALES_MANAGER'),
  pg_temp.choices('person_candidateStatus_enum', 'WARM_UP NOT_READY HOT_LEAD DISQUALIFIED'), pg_temp.choices('person_candidateSource_enum', 'FRIEND FAIR'), pg_temp.choices('person_talentPoolStatus_enum', 'IN_POOL CONSENT_EXPIRED PURPOSE_REVIEW'), pg_temp.choices('person_automatedEmailBlock_enum', 'BLOCKED'),
  pg_temp.choices('person_skills_enum', 'KNOTS TIDES');
SELECT pg_temp.records('person', $$"nameFirstName" text, "nameLastName" text, "emailsPrimaryEmail" text UNIQUE, "emailsAdditionalEmails" jsonb, "linkedinLinkPrimaryLinkLabel" text, "linkedinLinkPrimaryLinkUrl" text, "linkedinLinkSecondaryLinks" jsonb, "jobTitle" text,
  "phonesPrimaryPhoneNumber" text, "phonesPrimaryPhoneCountryCode" text, "phonesPrimaryPhoneCallingCode" text, "phonesAdditionalPhones" jsonb, "avatarUrl" text, "avatarFile" jsonb, "companyId" uuid REFERENCES company ON DELETE SET NULL, "accountId" uuid REFERENCES company ON DELETE CASCADE,
  "contactTypes" "person_contactTypes_enum"[], subcontractor person_subcontractor_enum, "isSubcontractor" boolean NOT NULL DEFAULT false, "businessRole" "person_businessRole_enum", "interestAreas" "company_interestAreas_enum"[], "consultantSkills" person_skills_enum[], "consultantCompetencies" person_skills_enum[],
  "candidateStatus" "person_candidateStatus_enum", "candidateSource" "person_candidateSource_enum", "talentPoolStatus" "person_talentPoolStatus_enum", "talentPoolExpiresAt" timestamptz, "talentPoolConsentEvidence" text, "talentPoolConsentAt" timestamptz,
  "emailTrackingDeclined" boolean, "automatedEmailBlock" "person_automatedEmailBlock_enum", "automatedEmailBlockedAt" timestamptz, "automatedEmailBlockReason" text, "sourceOwner" text, "lastActivityAt" timestamptz, "lastOrderedAt" date,
  "responsibleFromAccountId" uuid, "responsibleId" uuid REFERENCES "workspaceMember" ON DELETE CASCADE$$);

SELECT pg_temp.choices('opportunity_stage_enum', 'NEW SCREENING MEETING PROPOSAL CUSTOMER'), pg_temp.choices('opportunity_engagementType_enum', 'CONSULTING RECRUITMENT OTHER'), pg_temp.choices('opportunity_salesStage_enum', 'QUALIFICATION MEETING_SCHEDULED PROPOSAL NEGOTIATION CLOSED_WON CLOSED_LOST');
SELECT pg_temp.records('opportunity', $$name text, "amountAmountMicros" numeric, "amountCurrencyCode" text, "closeDate" timestamptz, stage opportunity_stage_enum NOT NULL DEFAULT 'NEW', "companyId" uuid REFERENCES company ON DELETE SET NULL, "pointOfContactId" uuid REFERENCES person ON DELETE SET NULL, "ownerId" uuid REFERENCES "workspaceMember" ON DELETE SET NULL,
  "engagementType" "opportunity_engagementType_enum", "winProbability" double precision, "weightedAmountSekAmountMicros" numeric, "weightedAmountSekCurrencyCode" text, "accountId" uuid REFERENCES company ON DELETE CASCADE, "sourceOwner" text, "lastActivityAt" timestamptz, "salesStage" "opportunity_salesStage_enum",
  "monthsSinceWon" double precision, "invoicedSinceWonAmountMicros" numeric, "invoicedSinceWonCurrencyCode" text$$);

SELECT pg_temp.choices('task_status_enum', 'TODO IN_PROGRESS DONE'), pg_temp.choices('note_activityType_enum', 'CALL MEETING EMAIL NOTE'), pg_temp.choices('note_emailDirection_enum', 'INBOUND OUTBOUND INTERNAL'), pg_temp.choices('note_emailSendStatus_enum', 'SENDING SENT UNCERTAIN NOT_SENT');
SELECT pg_temp.records('task', $$title text, "bodyV2Blocknote" text, "bodyV2Markdown" text, "bodyV2Tiptap" text, "dueAt" timestamptz, status task_status_enum DEFAULT 'TODO', "assigneeId" uuid REFERENCES "workspaceMember" ON DELETE SET NULL, "sourceId" text, "originalAuthor" text$$);
SELECT pg_temp.records('note', $$title text, "bodyV2Blocknote" text, "bodyV2Markdown" text, "bodyV2Tiptap" text, "emailSendStatus" "note_emailSendStatus_enum", "originalAuthor" text, "emailThreadKey" text, "occurredAt" timestamptz, "emailDirection" "note_emailDirection_enum", "sourceId" text, "emailMessageId" text UNIQUE,
  "emailFrom" text, "activityType" "note_activityType_enum", "emailSentAt" timestamptz$$);

SELECT pg_temp.choices('job_status_enum', 'DRAFT OPEN CLOSED'), pg_temp.choices('job_stage_enum', 'APPLICATION INTERVIEW SECOND_INTERVIEW TECHNICAL_INTERVIEW REFERENCE OFFER HIRED LOST ON_HOLD'), pg_temp.choices('job_lostReason_enum', 'NOT_A_FIT NOT_NOW DECLINED');
SELECT pg_temp.records('_recruitingJob', $$name text NOT NULL DEFAULT '', status job_status_enum, "companyId" uuid REFERENCES company ON DELETE CASCADE, "ownerId" uuid REFERENCES "workspaceMember" ON DELETE CASCADE$$);
SELECT pg_temp.records('_jobApplication', $$name text NOT NULL DEFAULT '', stage job_stage_enum, "nextReviewAt" timestamptz, "lostReason" "job_lostReason_enum", "followUpTaskId" uuid, "personId" uuid REFERENCES person ON DELETE CASCADE, "recruitingJobId" uuid REFERENCES "_recruitingJob" ON DELETE CASCADE, "ownerId" uuid REFERENCES "workspaceMember" ON DELETE CASCADE,
  "sourceOwner" text, "reviewedClosedAt" timestamptz, "retentionHold" boolean NOT NULL DEFAULT false, "retentionHoldReason" text, "retentionVerified" boolean NOT NULL DEFAULT false, "closedAt" timestamptz, "retentionStatus" text, "retentionDeleteAfter" timestamptz, "retentionReason" text$$);
SELECT pg_temp.choices('_applicationStageChange_fromStage_enum', x), pg_temp.choices('_applicationStageChange_toStage_enum', x) FROM (VALUES ('APPLICATION INTERVIEW SECOND_INTERVIEW TECHNICAL_INTERVIEW REFERENCE OFFER HIRED LOST ON_HOLD')) y (x);
SELECT pg_temp.records('_applicationStageChange', $$name text NOT NULL DEFAULT '', "jobApplicationId" uuid REFERENCES "_jobApplication" ON DELETE CASCADE, "fromStage" "_applicationStageChange_fromStage_enum", "toStage" "_applicationStageChange_toStage_enum", "changedAt" timestamptz NOT NULL DEFAULT now(), "changedById" uuid REFERENCES "workspaceMember" ON DELETE SET NULL$$);
SELECT pg_temp.choices('form_source_enum', 'HUBSPOT_PUBLISHED WIX_DETECTED SITE'), pg_temp.choices('form_kind_enum', 'CONTACT_REQUEST DEMO_REQUEST DOWNLOAD NEWSLETTER_SIGNUP EVENT_REGISTRATION RECRUITMENT OTHER'), pg_temp.choices('form_status_enum', 'DRAFT ACTIVE RETIRED'),
  pg_temp.choices('form_repeat_enum', 'EVERY_RECEIPT ONCE_PER_CONTACT'), pg_temp.choices('form_purpose_enum', 'TRANSACTIONAL MARKETING');
SELECT pg_temp.records('_websiteForm', $$name text NOT NULL DEFAULT '', "sourceFormId" text, "definitionSource" form_source_enum, kind form_kind_enum, status form_status_enum, "followUpDueDays" double precision, "createOpportunity" boolean, "salesStage" "opportunity_salesStage_enum", "applicationStage" job_stage_enum, "allowPersonCreation" boolean,
  "replySender" text, "replySenderName" text, "replyTo" text, "replyRepeat" form_repeat_enum, "replyPurpose" form_purpose_enum, "replyExclusionListIds" text, "eventStartsAt" timestamptz, "eventReminderAt" timestamptz, "repeatRegistration" boolean, "newsletterConsentField" text, "consentStatement" text,
  "followUpOwnerId" uuid REFERENCES "workspaceMember" ON DELETE SET NULL, "recruitingJobId" uuid REFERENCES "_recruitingJob" ON DELETE SET NULL, "replyCampaignId" uuid, "reminderCampaignId" uuid, "cancellationCampaignId" uuid$$);
SELECT pg_temp.records(name, '"of" text') FROM unnest(ARRAY['_kleerAssignment', '_kleerMonth', '_candidateNote', '_menuChoice', '_backgroundLease']) name;

SELECT pg_temp.records('messageList', $$name text, description text, "sourceViewId" uuid$$);
SELECT pg_temp.records('messageListMember', $$"listId" uuid REFERENCES "messageList" ON DELETE CASCADE, "personId" uuid REFERENCES person ON DELETE CASCADE$$);
CREATE UNIQUE INDEX ON "messageListMember" ("personId", "listId") WHERE "deletedAt" IS NULL;

SELECT pg_temp.records(item || 'Target', format('%I uuid REFERENCES %I ON DELETE CASCADE, "targetCompanyId" uuid REFERENCES company ON DELETE CASCADE, "targetPersonId" uuid REFERENCES person ON DELETE CASCADE, "targetOpportunityId" uuid REFERENCES opportunity ON DELETE CASCADE, "targetJobApplicationId" uuid REFERENCES "_jobApplication" ON DELETE SET NULL,
  "targetRecruitingJobId" uuid REFERENCES "_recruitingJob" ON DELETE SET NULL, "targetWebsiteFormId" uuid, "targetApplicationStageChangeId" uuid, "targetKleerAssignmentId" uuid, "targetKleerMonthId" uuid, "targetCandidateNoteId" uuid, "targetMenuChoiceId" uuid, "targetBackgroundLeaseId" uuid', item || 'Id', item)) FROM unnest(ARRAY['note', 'task']) item;
DO $$ DECLARE item text; about text; BEGIN FOREACH item IN ARRAY ARRAY['note', 'task'] LOOP FOREACH about IN ARRAY ARRAY['Company', 'Person', 'Opportunity'] LOOP
  EXECUTE format('CREATE UNIQUE INDEX ON %I (%I, %I) WHERE "deletedAt" IS NULL', item || 'Target', item || 'Id', 'target' || about || 'Id'); END LOOP; END LOOP; END $$;

SELECT pg_temp.records('timelineActivity', $$"happensAt" timestamptz NOT NULL DEFAULT now(), "timelineActivityTypeId" uuid, "timelineActivityTypeSnapshot" jsonb, properties jsonb, "linkedRecordCachedName" text, "linkedRecordId" uuid, "linkedObjectMetadataId" uuid, "targetCompanyId" uuid REFERENCES company ON DELETE CASCADE, "targetPersonId" uuid REFERENCES person ON DELETE CASCADE,
  "targetOpportunityId" uuid REFERENCES opportunity ON DELETE SET NULL, "targetNoteId" uuid REFERENCES note ON DELETE SET NULL, "targetTaskId" uuid REFERENCES task ON DELETE SET NULL, "targetJobApplicationId" uuid REFERENCES "_jobApplication" ON DELETE SET NULL, "targetRecruitingJobId" uuid REFERENCES "_recruitingJob" ON DELETE SET NULL,
  "targetMessageListId" uuid REFERENCES "messageList" ON DELETE SET NULL, "workspaceMemberId" uuid REFERENCES "workspaceMember" ON DELETE CASCADE, "targetDashboardId" uuid, "targetMessageCampaignId" uuid, "targetWebsiteFormId" uuid, "targetApplicationStageChangeId" uuid, "targetKleerAssignmentId" uuid, "targetKleerMonthId" uuid,
  "targetCandidateNoteId" uuid, "targetMenuChoiceId" uuid, "targetBackgroundLeaseId" uuid$$);
CREATE TABLE scope.history (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), txid xid8 NOT NULL DEFAULT pg_current_xact_id(), object text NOT NULL, record_id uuid NOT NULL, action text NOT NULL, via text NOT NULL, actor_source text, actor_member uuid, actor_name text, actor_context jsonb, request uuid, before jsonb, after jsonb);
CREATE TABLE scope.event (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, txid xid8 NOT NULL DEFAULT pg_current_xact_id(), history_id bigint, object text, record_id uuid, action text, old_row jsonb, new_row jsonb, bridged_at timestamptz);

CREATE TABLE scope.inbox_state (workspace_id uuid NOT NULL, member_id uuid NOT NULL, item_key text NOT NULL, read_at timestamptz, snoozed_until timestamptz, dismissed_at timestamptz, dismissed_fingerprint text, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (workspace_id, member_id, item_key));
-- The company. A record has a number, and its id is that number: `n(3)` is 00000000-0000-4000-8000-000000000003.
CREATE FUNCTION public.n(nr int) RETURNS uuid LANGUAGE sql AS $$ SELECT ('00000000-0000-4000-8000-' || lpad(nr::text, 12, '0'))::uuid $$;
INSERT INTO core.workspace (id, "databaseSchema") VALUES (n(1), 'workspace_trial');
INSERT INTO core.application VALUES (n(2), 'Shipshape');
INSERT INTO core."user" (id, email) SELECT n(10 + x), name || '@skeppet.example.test' FROM (VALUES (1, 'olga'), (2, 'sven'), (3, 'tove')) y (x, name);
INSERT INTO core."userWorkspace" (id, "userId", "workspaceId") SELECT n(20 + x), n(10 + x), n(1) FROM generate_series(1, 3) x;
INSERT INTO "workspaceMember" (id, "nameFirstName", "nameLastName", "userEmail", "userId", "timeZone", "colorScheme") VALUES
  (n(31), 'Olga', 'Owner', 'olga@skeppet.example.test', n(11), 'Europe/Stockholm', 'Dark'), (n(32), 'Sven', 'Seller', 'Sven@Skeppet.example.test', n(12), 'system', 'System'), (n(33), 'Tove', 'Trainee', 'tove@skeppet.example.test', n(13), 'system', 'System');
INSERT INTO core.role (id, label, "applicationId", "canReadAllObjectRecords", "canUpdateAllObjectRecords", "canSoftDeleteAllObjectRecords", "canDestroyAllObjectRecords") VALUES
  (n(41), 'Owner', n(2), true, true, true, true), (n(42), 'Member', n(2), true, true, true, true), (n(43), 'Recruitment operator', n(2), false, false, false, false), (n(44), 'Robot', n(2), false, false, false, false);
INSERT INTO core."roleTarget" (id, "workspaceId", "roleId", "userWorkspaceId", "universalIdentifier", "applicationId") VALUES (n(51), n(1), n(41), n(21), n(51), n(2)), (n(52), n(1), n(42), n(22), n(52), n(2));
INSERT INTO core."objectMetadata" (id, "nameSingular", "labelPlural", "isSystem") VALUES (n(61), 'company', 'Companies', false), (n(62), 'person', 'People', false), (n(63), 'opportunity', 'Opportunities', false), (n(64), 'note', 'Notes', false), (n(65), 'task', 'Tasks', false),
  (n(66), 'jobApplication', 'Applications', false), (n(67), 'recruitingJob', 'Jobs', false), (n(68), 'messageList', 'Lists', true);
INSERT INTO core."fieldMetadata" ("objectMetadataId", type, name, label, options) VALUES
  (n(61), 'MULTI_SELECT', 'technologies', 'Technologies', '[{"value": "OARS", "label": "Oars", "color": "red", "position": 1}, {"value": "SAILS", "label": "Sails", "color": "blue", "position": 0}]'),
  (n(61), 'CURRENCY', 'annualRevenue', 'Revenue', NULL), (n(61), 'CURRENCY', 'invoicedThisYear', 'Invoiced this year', NULL), (n(61), 'TEXT', 'sourceOwner', 'Earlier owner', NULL),
  (n(63), 'SELECT', 'salesStage', 'Sales stage', '[{"value": "QUALIFICATION", "label": "First look", "color": "sky", "position": 0}, {"value": "MEETING_SCHEDULED", "label": "On board", "color": "blue", "position": 1}, {"value": "CLOSED_WON", "label": "Won", "color": "green", "position": 2}, {"value": "CLOSED_LOST", "label": "Lost", "color": "red", "position": 3}]');

-- Dashboards, with what stands on them.
SELECT pg_temp.records('dashboard', 'title text, "pageLayoutId" uuid');
CREATE TABLE core."pageLayoutTab" (id uuid PRIMARY KEY, title varchar NOT NULL, icon varchar, position double precision NOT NULL DEFAULT 0, "pageLayoutId" uuid NOT NULL, "deletedAt" timestamptz, "isActive" boolean NOT NULL DEFAULT true);
CREATE TABLE core."pageLayoutWidget" (id uuid PRIMARY KEY, "pageLayoutTabId" uuid NOT NULL, title varchar NOT NULL, type text NOT NULL DEFAULT 'GRAPH', "objectMetadataId" uuid, "gridPosition" jsonb, position jsonb, configuration jsonb NOT NULL, "deletedAt" timestamptz, "isActive" boolean NOT NULL DEFAULT true);
ALTER TABLE core."fieldMetadata" ADD COLUMN IF NOT EXISTS "relationTargetObjectMetadataId" uuid;

-- Files: what each is on, and where its bytes lie. Those that somebody has sent belong to a program too.
ALTER TABLE core.application ADD COLUMN "universalIdentifier" uuid NOT NULL DEFAULT uuid_generate_v4(), ADD COLUMN "createdAt" timestamptz NOT NULL DEFAULT now();
CREATE TYPE core.file_status_enum AS ENUM ('PENDING', 'UPLOADED');
CREATE TABLE core.file (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), size bigint NOT NULL, "workspaceId" uuid, "createdAt" timestamptz NOT NULL DEFAULT now(), "applicationId" uuid, path varchar NOT NULL, "updatedAt" timestamptz NOT NULL DEFAULT now(), "deletedAt" timestamptz,
  "isStaticAsset" boolean NOT NULL DEFAULT false, settings jsonb, "mimeType" varchar NOT NULL DEFAULT 'application/octet-stream', status core.file_status_enum NOT NULL DEFAULT 'UPLOADED', "applicationRegistrationId" uuid, "contentSha256" varchar);
CREATE TYPE "attachment_fileCategory_enum" AS ENUM ('TEXT_DOCUMENT', 'IMAGE', 'OTHER');
SELECT pg_temp.records('messageCampaign', 'name text');
SELECT pg_temp.records('attachment', 'name text, file jsonb, "fullPath" text, "fileCategory" "attachment_fileCategory_enum" NOT NULL DEFAULT ''OTHER'', "searchVector" tsvector, "targetTaskId" uuid, "targetNoteId" uuid, "targetPersonId" uuid, "targetCompanyId" uuid, "targetOpportunityId" uuid, "targetDashboardId" uuid,
  "targetBackgroundLeaseId" uuid, "targetJobApplicationId" uuid, "targetCandidateNoteId" uuid, "targetApplicationStageChangeId" uuid, "targetRecruitingJobId" uuid, "targetWebsiteFormId" uuid, "targetMessageListId" uuid, "targetMessageCampaignId" uuid, "targetMenuChoiceId" uuid, "targetKleerAssignmentId" uuid, "targetKleerMonthId" uuid');

-- What colleagues have connected of their own.
CREATE TABLE core."connectionProvider" (id uuid PRIMARY KEY, name varchar NOT NULL);
CREATE TABLE core."connectedAccount" (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), handle varchar NOT NULL, "externalAccountId" varchar, provider varchar NOT NULL DEFAULT 'google', "accessToken" varchar, "refreshToken" varchar, "lastCredentialsRefreshedAt" timestamptz, "accessTokenExpiresAt" timestamptz, "authFailedAt" timestamptz, "authFailedReason" varchar, "archivedAt" timestamptz,
  "handleAliases" varchar[], scopes varchar[], "connectionParameters" jsonb, "lastSignedInAt" timestamptz, "oidcTokenClaims" jsonb, "userWorkspaceId" uuid NOT NULL REFERENCES core."userWorkspace" ON DELETE CASCADE, "connectionProviderId" uuid REFERENCES core."connectionProvider" ON DELETE CASCADE, "applicationId" uuid, name varchar, scope varchar NOT NULL DEFAULT 'USER',
  visibility varchar NOT NULL DEFAULT 'user', "workspaceId" uuid, "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now());
CREATE TABLE scope.sortera (member uuid PRIMARY KEY REFERENCES core."userWorkspace" (id) ON DELETE CASCADE, connection text NOT NULL);
CREATE TABLE scope.sortera_label (member uuid REFERENCES scope.sortera ON DELETE CASCADE, message_id text NOT NULL, label_id text NOT NULL, history_id text NOT NULL, undoable boolean NOT NULL DEFAULT true, PRIMARY KEY (member, message_id));
CREATE TABLE scope.sortera_activity (member uuid REFERENCES scope.sortera ON DELETE CASCADE, id bigint GENERATED ALWAYS AS IDENTITY, message_id text NOT NULL, sorted_at timestamptz NOT NULL DEFAULT now(), detail text NOT NULL, undone boolean, pending_since text, PRIMARY KEY (member, id));
