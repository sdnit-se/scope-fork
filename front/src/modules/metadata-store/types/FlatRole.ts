import { type Role } from '~/generated-metadata/graphql';

export type FlatRole = Omit<
  Role,
  | 'apiKeys'
  | 'workspaceMembers'
  | 'fieldPermissions'
  | 'objectPermissions'
  | 'permissionFlags'
>;
