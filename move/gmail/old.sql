-- What colleagues have connected of their own.
CREATE TABLE core."connectionProvider" (id uuid PRIMARY KEY, name varchar NOT NULL, "applicationId" uuid);
ALTER TABLE core.application ADD COLUMN "applicationRegistrationId" uuid;
CREATE TABLE core."applicationRegistrationVariable" (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), key text NOT NULL, "encryptedValue" text NOT NULL, "applicationRegistrationId" uuid NOT NULL);
CREATE TABLE core."connectedAccount" (id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), handle varchar NOT NULL, "externalAccountId" varchar, provider varchar NOT NULL DEFAULT 'google', "accessToken" varchar, "refreshToken" varchar, "lastCredentialsRefreshedAt" timestamptz, "accessTokenExpiresAt" timestamptz, "authFailedAt" timestamptz, "authFailedReason" varchar, "archivedAt" timestamptz,
  "handleAliases" varchar[], scopes varchar[], "connectionParameters" jsonb, "lastSignedInAt" timestamptz, "oidcTokenClaims" jsonb, "userWorkspaceId" uuid NOT NULL REFERENCES core."userWorkspace" ON DELETE CASCADE, "connectionProviderId" uuid REFERENCES core."connectionProvider" ON DELETE CASCADE, "applicationId" uuid, name varchar, scope varchar NOT NULL DEFAULT 'USER',
  visibility varchar NOT NULL DEFAULT 'user', "workspaceId" uuid, "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now());
