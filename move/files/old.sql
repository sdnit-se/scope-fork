-- Files: what each is on, and where its bytes lie. Those that somebody has sent belong to a program too.
ALTER TABLE core.application ADD COLUMN "universalIdentifier" uuid NOT NULL DEFAULT uuid_generate_v4(), ADD COLUMN "createdAt" timestamptz NOT NULL DEFAULT now();
CREATE TYPE core.file_status_enum AS ENUM ('PENDING', 'UPLOADED');
CREATE TABLE core.file (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), size bigint NOT NULL, "workspaceId" uuid, "createdAt" timestamptz NOT NULL DEFAULT now(), "applicationId" uuid, path varchar NOT NULL, "updatedAt" timestamptz NOT NULL DEFAULT now(), "deletedAt" timestamptz,
  "isStaticAsset" boolean NOT NULL DEFAULT false, settings jsonb, "mimeType" varchar NOT NULL DEFAULT 'application/octet-stream', status core.file_status_enum NOT NULL DEFAULT 'UPLOADED', "applicationRegistrationId" uuid, "contentSha256" varchar);
CREATE TYPE "attachment_fileCategory_enum" AS ENUM ('TEXT_DOCUMENT', 'IMAGE', 'OTHER');
SELECT pg_temp.records('attachment', 'name text, file jsonb, "fullPath" text, "fileCategory" "attachment_fileCategory_enum" NOT NULL DEFAULT ''OTHER'', "searchVector" tsvector, "targetTaskId" uuid, "targetNoteId" uuid, "targetPersonId" uuid, "targetCompanyId" uuid, "targetOpportunityId" uuid, "targetDashboardId" uuid,
  "targetBackgroundLeaseId" uuid, "targetJobApplicationId" uuid, "targetCandidateNoteId" uuid, "targetApplicationStageChangeId" uuid, "targetRecruitingJobId" uuid, "targetWebsiteFormId" uuid, "targetMessageListId" uuid, "targetMessageCampaignId" uuid, "targetMenuChoiceId" uuid, "targetKleerAssignmentId" uuid, "targetKleerMonthId" uuid');
ALTER TABLE core.workspace ADD COLUMN "logoFileId" uuid, ADD COLUMN "displayName" varchar;
