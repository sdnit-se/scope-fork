/**
 * What the screens of the old program call things, as it told its types itself. A screen that asks Scope has its types from `scope`, so this
 * only grows smaller.
 */
export type Maybe<T> = T | null;

/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string };
  String: { input: string; output: string };
  Boolean: { input: boolean; output: boolean };
  Int: { input: number; output: number };
  Float: { input: number; output: number };
  ConnectionCursor: { input: any; output: any };
  DateTime: { input: string; output: string };
  JSON: { input: any; output: any };
  JSONObject: { input: any; output: any };
  UUID: { input: string; output: string };
  Upload: { input: any; output: any };
};

export type ApiKeyForRole = {
  __typename?: 'ApiKeyForRole';
  expiresAt: Scalars['DateTime']['output'];
  id: Scalars['UUID']['output'];
  name: Scalars['String']['output'];
  revokedAt?: Maybe<Scalars['DateTime']['output']>;
};

export type Application = {
  __typename?: 'Application';
  applicationRegistration?: Maybe<ApplicationRegistrationSummary>;
  applicationRegistrationId?: Maybe<Scalars['UUID']['output']>;
  applicationVariables: Array<ApplicationVariable>;
  autoUpgrade: Scalars['Boolean']['output'];
  availablePackages: Scalars['JSON']['output'];
  canBeUninstalled: Scalars['Boolean']['output'];
  commandMenuItems: Array<CommandMenuItem>;
  createdAt: Scalars['DateTime']['output'];
  defaultLogicFunctionRole?: Maybe<Role>;
  defaultRoleId?: Maybe<Scalars['String']['output']>;
  description?: Maybe<Scalars['String']['output']>;
  frontComponents: Array<FrontComponent>;
  healthCheckLogicFunctionId?: Maybe<Scalars['UUID']['output']>;
  id: Scalars['UUID']['output'];
  isUninstallBlockedByOtherWorkspaceInstallations: Scalars['Boolean']['output'];
  logicFunctions: Array<LogicFunction>;
  logoFileId?: Maybe<Scalars['UUID']['output']>;
  logoUrl?: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  objects: Array<Object>;
  packageJsonChecksum?: Maybe<Scalars['String']['output']>;
  packageJsonFileId?: Maybe<Scalars['UUID']['output']>;
  settingsCustomTabFrontComponentId?: Maybe<Scalars['UUID']['output']>;
  settingsMenuItems?: Maybe<Array<SettingsMenuItem>>;
  universalIdentifier: Scalars['String']['output'];
  version?: Maybe<Scalars['String']['output']>;
  yarnLockChecksum?: Maybe<Scalars['String']['output']>;
  yarnLockFileId?: Maybe<Scalars['UUID']['output']>;
};

export enum ApplicationRegistrationSourceType {
  LOCAL = 'LOCAL',
  NPM = 'NPM',
  OAUTH_ONLY = 'OAUTH_ONLY',
  TARBALL = 'TARBALL',
}

export type ApplicationRegistrationSummary = {
  __typename?: 'ApplicationRegistrationSummary';
  id: Scalars['UUID']['output'];
  latestAvailableVersion?: Maybe<Scalars['String']['output']>;
  logoUrl?: Maybe<Scalars['String']['output']>;
  sourceType: ApplicationRegistrationSourceType;
};

export type ApplicationTokenPair = {
  __typename?: 'ApplicationTokenPair';
  applicationAccessToken: AuthToken;
  applicationRefreshToken: AuthToken;
};

export type ApplicationVariable = {
  __typename?: 'ApplicationVariable';
  description: Scalars['String']['output'];
  id: Scalars['UUID']['output'];
  isDeprecated: Scalars['Boolean']['output'];
  isRequired: Scalars['Boolean']['output'];
  isSecret: Scalars['Boolean']['output'];
  key: Scalars['String']['output'];
  label: Scalars['String']['output'];
  options?: Maybe<Scalars['JSON']['output']>;
  scope: ApplicationVariableScope;
  type: Scalars['String']['output'];
  value: Scalars['String']['output'];
};

export enum ApplicationVariableScope {
  USER = 'USER',
  WORKSPACE = 'WORKSPACE',
}

export type AuthToken = {
  __typename?: 'AuthToken';
  expiresAt: Scalars['DateTime']['output'];
  token: Scalars['String']['output'];
};

export type CommandMenuItem = {
  __typename?: 'CommandMenuItem';
  applicationId?: Maybe<Scalars['UUID']['output']>;
  availabilityObjectMetadataId?: Maybe<Scalars['UUID']['output']>;
  availabilityType: CommandMenuItemAvailabilityType;
  conditionalAvailabilityExpression?: Maybe<Scalars['String']['output']>;
  conditionalPinnedExpression?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['DateTime']['output'];
  engineComponentKey: EngineComponentKey;
  frontComponent?: Maybe<FrontComponent>;
  frontComponentId?: Maybe<Scalars['UUID']['output']>;
  hotKeys?: Maybe<Array<Scalars['String']['output']>>;
  icon?: Maybe<Scalars['String']['output']>;
  id: Scalars['UUID']['output'];
  isActive: Scalars['Boolean']['output'];
  isPinned: Scalars['Boolean']['output'];
  label: Scalars['String']['output'];
  navigationTargetObjectMetadataId?: Maybe<Scalars['UUID']['output']>;
  pageLayoutId?: Maybe<Scalars['UUID']['output']>;
  payload?: Maybe<CommandMenuItemPayload>;
  position: Scalars['Float']['output'];
  shortLabel?: Maybe<Scalars['String']['output']>;
  universalIdentifier?: Maybe<Scalars['UUID']['output']>;
  updatedAt: Scalars['DateTime']['output'];
};

export enum CommandMenuItemAvailabilityType {
  FALLBACK = 'FALLBACK',
  GLOBAL = 'GLOBAL',
  GLOBAL_OBJECT_CONTEXT = 'GLOBAL_OBJECT_CONTEXT',
  RECORD_SELECTION = 'RECORD_SELECTION',
}

export type CommandMenuItemPayload =
  ObjectMetadataCommandMenuItemPayload | PathCommandMenuItemPayload;

export type DeletedWorkspaceMember = {
  __typename?: 'DeletedWorkspaceMember';
  avatarUrl?: Maybe<Scalars['String']['output']>;
  id: Scalars['UUID']['output'];
  name: FullName;
  userEmail: Scalars['String']['output'];
  userWorkspaceId?: Maybe<Scalars['UUID']['output']>;
};

export enum EngineComponentKey {
  ADD_TO_FAVORITES = 'ADD_TO_FAVORITES',
  ADD_TO_MESSAGE_LIST = 'ADD_TO_MESSAGE_LIST',
  ADD_VIEW_TO_MESSAGE_LIST = 'ADD_VIEW_TO_MESSAGE_LIST',
  CANCEL_DASHBOARD_LAYOUT = 'CANCEL_DASHBOARD_LAYOUT',
  CANCEL_MESSAGE_CAMPAIGN = 'CANCEL_MESSAGE_CAMPAIGN',
  COMPOSE_CAMPAIGN = 'COMPOSE_CAMPAIGN',
  COMPOSE_EMAIL = 'COMPOSE_EMAIL',
  CREATE_NEW_RECORD = 'CREATE_NEW_RECORD',
  CREATE_NEW_VIEW = 'CREATE_NEW_VIEW',
  DELETE_MULTIPLE_RECORDS = 'DELETE_MULTIPLE_RECORDS',
  DELETE_RECORDS = 'DELETE_RECORDS',
  DELETE_SINGLE_RECORD = 'DELETE_SINGLE_RECORD',
  DESTROY_MULTIPLE_RECORDS = 'DESTROY_MULTIPLE_RECORDS',
  DESTROY_RECORDS = 'DESTROY_RECORDS',
  DESTROY_SINGLE_RECORD = 'DESTROY_SINGLE_RECORD',
  DUPLICATE_DASHBOARD = 'DUPLICATE_DASHBOARD',
  DUPLICATE_MESSAGE_CAMPAIGN = 'DUPLICATE_MESSAGE_CAMPAIGN',
  DUPLICATE_MESSAGE_LIST = 'DUPLICATE_MESSAGE_LIST',
  EDIT_DASHBOARD_LAYOUT = 'EDIT_DASHBOARD_LAYOUT',
  EDIT_RECORD_PAGE_LAYOUT = 'EDIT_RECORD_PAGE_LAYOUT',
  EMAIL_BLOCK_SETTINGS = 'EMAIL_BLOCK_SETTINGS',
  EMAIL_PAGE_STYLE = 'EMAIL_PAGE_STYLE',
  EXPORT_FROM_RECORD_INDEX = 'EXPORT_FROM_RECORD_INDEX',
  EXPORT_FROM_RECORD_SHOW = 'EXPORT_FROM_RECORD_SHOW',
  EXPORT_MULTIPLE_RECORDS = 'EXPORT_MULTIPLE_RECORDS',
  EXPORT_RECORDS = 'EXPORT_RECORDS',
  EXPORT_VIEW = 'EXPORT_VIEW',
  FRONT_COMPONENT_RENDERER = 'FRONT_COMPONENT_RENDERER',
  GO_TO_COMPANIES = 'GO_TO_COMPANIES',
  GO_TO_DASHBOARDS = 'GO_TO_DASHBOARDS',
  GO_TO_NOTES = 'GO_TO_NOTES',
  GO_TO_OPPORTUNITIES = 'GO_TO_OPPORTUNITIES',
  GO_TO_PEOPLE = 'GO_TO_PEOPLE',
  GO_TO_SETTINGS = 'GO_TO_SETTINGS',
  GO_TO_TASKS = 'GO_TO_TASKS',
  HIDE_DELETED_RECORDS = 'HIDE_DELETED_RECORDS',
  IMPORT_RECORDS = 'IMPORT_RECORDS',
  MERGE_MULTIPLE_RECORDS = 'MERGE_MULTIPLE_RECORDS',
  MERGE_WITH_RECORD = 'MERGE_WITH_RECORD',
  NAVIGATE_TO_NEXT_RECORD = 'NAVIGATE_TO_NEXT_RECORD',
  NAVIGATE_TO_PREVIOUS_RECORD = 'NAVIGATE_TO_PREVIOUS_RECORD',
  NAVIGATION = 'NAVIGATION',
  REMOVE_FROM_FAVORITES = 'REMOVE_FROM_FAVORITES',
  REPLY_TO_EMAIL_THREAD = 'REPLY_TO_EMAIL_THREAD',
  RESTORE_MULTIPLE_RECORDS = 'RESTORE_MULTIPLE_RECORDS',
  RESTORE_RECORDS = 'RESTORE_RECORDS',
  RESTORE_SINGLE_RECORD = 'RESTORE_SINGLE_RECORD',
  SAVE_DASHBOARD_LAYOUT = 'SAVE_DASHBOARD_LAYOUT',
  SEARCH_RECORDS = 'SEARCH_RECORDS',
  SEARCH_RECORDS_FALLBACK = 'SEARCH_RECORDS_FALLBACK',
  SEE_DELETED_RECORDS = 'SEE_DELETED_RECORDS',
  SEND_MESSAGE_CAMPAIGN = 'SEND_MESSAGE_CAMPAIGN',
  SEND_MESSAGE_CAMPAIGN_TEST = 'SEND_MESSAGE_CAMPAIGN_TEST',
  SHARE_RECORD = 'SHARE_RECORD',
  UPDATE_MULTIPLE_RECORDS = 'UPDATE_MULTIPLE_RECORDS',
}

export type Field = {
  __typename?: 'Field';
  applicationId: Scalars['UUID']['output'];
  createdAt: Scalars['DateTime']['output'];
  defaultValue?: Maybe<Scalars['JSON']['output']>;
  description?: Maybe<Scalars['String']['output']>;
  disabledFieldPermissionActions?: Maybe<Array<Scalars['String']['output']>>;
  icon?: Maybe<Scalars['String']['output']>;
  id: Scalars['UUID']['output'];
  isActive?: Maybe<Scalars['Boolean']['output']>;
  isAuditLogged?: Maybe<Scalars['Boolean']['output']>;
  isLabelSyncedWithName?: Maybe<Scalars['Boolean']['output']>;
  isNullable?: Maybe<Scalars['Boolean']['output']>;
  isSearchable?: Maybe<Scalars['Boolean']['output']>;
  isSystem?: Maybe<Scalars['Boolean']['output']>;
  isUIEditable?: Maybe<Scalars['Boolean']['output']>;
  /** @deprecated Use isUIEditable */
  isUIReadOnly?: Maybe<Scalars['Boolean']['output']>;
  isUnique?: Maybe<Scalars['Boolean']['output']>;
  label: Scalars['String']['output'];
  morphId?: Maybe<Scalars['UUID']['output']>;
  morphRelations?: Maybe<Array<Relation>>;
  name: Scalars['String']['output'];
  object?: Maybe<Object>;
  objectMetadataId: Scalars['UUID']['output'];
  options?: Maybe<Scalars['JSON']['output']>;
  relation?: Maybe<Relation>;
  settings?: Maybe<Scalars['JSON']['output']>;
  type: FieldMetadataType;
  universalIdentifier: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
  writability?: Maybe<MetadataWritability>;
};

export type FieldEdge = {
  __typename?: 'FieldEdge';
  /** Cursor for this node. */
  cursor: Scalars['ConnectionCursor']['output'];
  /** The node containing the Field */
  node: Field;
};

/** Type of the field */
export enum FieldMetadataType {
  ACTOR = 'ACTOR',
  ADDRESS = 'ADDRESS',
  ARRAY = 'ARRAY',
  BOOLEAN = 'BOOLEAN',
  CURRENCY = 'CURRENCY',
  DATE = 'DATE',
  DATE_TIME = 'DATE_TIME',
  EMAILS = 'EMAILS',
  FILES = 'FILES',
  FULL_NAME = 'FULL_NAME',
  LINKS = 'LINKS',
  MORPH_RELATION = 'MORPH_RELATION',
  MULTI_SELECT = 'MULTI_SELECT',
  NUMBER = 'NUMBER',
  NUMERIC = 'NUMERIC',
  PHONES = 'PHONES',
  POSITION = 'POSITION',
  RATING = 'RATING',
  RAW_JSON = 'RAW_JSON',
  RELATION = 'RELATION',
  RICH_TEXT = 'RICH_TEXT',
  SELECT = 'SELECT',
  TEXT = 'TEXT',
  TS_VECTOR = 'TS_VECTOR',
  UUID = 'UUID',
}

export type FieldPermission = {
  __typename?: 'FieldPermission';
  canReadFieldValue?: Maybe<Scalars['Boolean']['output']>;
  canUpdateFieldValue?: Maybe<Scalars['Boolean']['output']>;
  fieldMetadataId: Scalars['UUID']['output'];
  id: Scalars['UUID']['output'];
  objectMetadataId: Scalars['UUID']['output'];
  roleId: Scalars['UUID']['output'];
};

export type FrontComponent = {
  __typename?: 'FrontComponent';
  applicationGrantedCapabilities?: Maybe<Array<Scalars['String']['output']>>;
  applicationId: Scalars['UUID']['output'];
  applicationName?: Maybe<Scalars['String']['output']>;
  /** @deprecated Use generateFrontComponentApplicationTokenPair */
  applicationTokenPair?: Maybe<ApplicationTokenPair>;
  applicationVariables?: Maybe<Scalars['JSON']['output']>;
  builtComponentChecksum: Scalars['String']['output'];
  builtComponentPath: Scalars['String']['output'];
  componentName: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  description?: Maybe<Scalars['String']['output']>;
  frontComponentSharedDependenciesChecksum?: Maybe<Scalars['String']['output']>;
  id: Scalars['UUID']['output'];
  isHeadless: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  sourceComponentPath: Scalars['String']['output'];
  universalIdentifier?: Maybe<Scalars['UUID']['output']>;
  updatedAt: Scalars['DateTime']['output'];
  usesSdkClient: Scalars['Boolean']['output'];
  widgetAvailability: Array<FrontComponentWidgetAvailability>;
};

export type FrontComponentWidgetAvailability = {
  __typename?: 'FrontComponentWidgetAvailability';
  objectMetadataId?: Maybe<Scalars['UUID']['output']>;
  pageLayoutType: PageLayoutType;
};

export type FullName = {
  __typename?: 'FullName';
  firstName: Scalars['String']['output'];
  lastName: Scalars['String']['output'];
};

export type Index = {
  __typename?: 'Index';
  applicationId: Scalars['UUID']['output'];
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['UUID']['output'];
  indexFieldMetadataList: Array<IndexField>;
  indexType: IndexType;
  indexWhereClause?: Maybe<Scalars['String']['output']>;
  /** @deprecated Derived from applicationId and removed in 2.54: compare applicationId with the workspace custom application instead. */
  isCustom?: Maybe<Scalars['Boolean']['output']>;
  isSystemSideEffect: Scalars['Boolean']['output'];
  isUnique: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
};

export type IndexEdge = {
  __typename?: 'IndexEdge';
  /** Cursor for this node. */
  cursor: Scalars['ConnectionCursor']['output'];
  /** The node containing the Index */
  node: Index;
};

export type IndexField = {
  __typename?: 'IndexField';
  createdAt: Scalars['DateTime']['output'];
  fieldMetadataId: Scalars['UUID']['output'];
  id: Scalars['UUID']['output'];
  order: Scalars['Float']['output'];
  subFieldName?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['DateTime']['output'];
};

/** Type of the index */
export enum IndexType {
  BTREE = 'BTREE',
  GIN = 'GIN',
}

export type LogicFunction = {
  __typename?: 'LogicFunction';
  applicationId?: Maybe<Scalars['UUID']['output']>;
  canRunOnDemand?: Maybe<Scalars['Boolean']['output']>;
  createdAt: Scalars['DateTime']['output'];
  cronTriggerSettings?: Maybe<Scalars['JSON']['output']>;
  databaseEventTriggerSettings?: Maybe<Scalars['JSON']['output']>;
  description?: Maybe<Scalars['String']['output']>;
  executionMode: LogicFunctionExecutionMode;
  handlerName: Scalars['String']['output'];
  httpRouteTriggerSettings?: Maybe<Scalars['JSON']['output']>;
  id: Scalars['UUID']['output'];
  name: Scalars['String']['output'];
  runtime: Scalars['String']['output'];
  sourceHandlerPath: Scalars['String']['output'];
  timeoutSeconds: Scalars['Float']['output'];
  universalIdentifier?: Maybe<Scalars['UUID']['output']>;
  updatedAt: Scalars['DateTime']['output'];
};

export enum LogicFunctionExecutionMode {
  LIVE = 'LIVE',
  PREBUILT = 'PREBUILT',
}

export enum MetadataReadability {
  APPLICATION = 'APPLICATION',
  INHERITED = 'INHERITED',
  OPEN = 'OPEN',
  PRIVATE = 'PRIVATE',
  SYSTEM = 'SYSTEM',
}

export enum MetadataWritability {
  APPLICATION = 'APPLICATION',
  OPEN = 'OPEN',
  SYSTEM = 'SYSTEM',
}

export type Object = {
  __typename?: 'Object';
  applicationId: Scalars['UUID']['output'];
  color?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['DateTime']['output'];
  description?: Maybe<Scalars['String']['output']>;
  disabledObjectPermissionActions?: Maybe<Array<Scalars['String']['output']>>;
  duplicateCriteria?: Maybe<Array<Array<Scalars['String']['output']>>>;
  fields: ObjectFieldsConnection;
  fieldsList: Array<Field>;
  icon?: Maybe<Scalars['String']['output']>;
  id: Scalars['UUID']['output'];
  imageIdentifierFieldMetadataId?: Maybe<Scalars['UUID']['output']>;
  indexMetadataList: Array<Index>;
  indexMetadatas: ObjectIndexMetadatasConnection;
  isActive: Scalars['Boolean']['output'];
  isAuditLogged: Scalars['Boolean']['output'];
  isLabelSyncedWithName: Scalars['Boolean']['output'];
  isRemote: Scalars['Boolean']['output'];
  isSearchable: Scalars['Boolean']['output'];
  isSystem: Scalars['Boolean']['output'];
  isUICreatable: Scalars['Boolean']['output'];
  isUIEditable: Scalars['Boolean']['output'];
  /** @deprecated Use isUIEditable */
  isUIReadOnly: Scalars['Boolean']['output'];
  labelIdentifierFieldMetadataId?: Maybe<Scalars['UUID']['output']>;
  labelPlural: Scalars['String']['output'];
  labelSingular: Scalars['String']['output'];
  namePlural: Scalars['String']['output'];
  nameSingular: Scalars['String']['output'];
  openRecordIn: ObjectOpenRecordIn;
  readability: MetadataReadability;
  readabilityParentFieldUniversalIdentifiers?: Maybe<
    Array<Scalars['UUID']['output']>
  >;
  searchFieldMetadataList: Array<SearchField>;
  sharingReach: ObjectSharingReach;
  shortcut?: Maybe<Scalars['String']['output']>;
  universalIdentifier: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
  writability: MetadataWritability;
};

export type ObjectFieldsConnection = {
  __typename?: 'ObjectFieldsConnection';
  /** Array of edges. */
  edges: Array<FieldEdge>;
  /** Paging information */
  pageInfo: PageInfo;
};

export type ObjectIndexMetadatasConnection = {
  __typename?: 'ObjectIndexMetadatasConnection';
  /** Array of edges. */
  edges: Array<IndexEdge>;
  /** Paging information */
  pageInfo: PageInfo;
};

export type ObjectMetadataCommandMenuItemPayload = {
  __typename?: 'ObjectMetadataCommandMenuItemPayload';
  /** @deprecated Never returned anymore: navigation targets moved to CommandMenuItem.navigationTargetObjectMetadataId. This variant only remains one release so frontends deployed after the server keep validating; it will be removed in the next release. */
  objectMetadataItemId: Scalars['UUID']['output'];
};

export enum ObjectOpenRecordIn {
  RECORD_PAGE = 'RECORD_PAGE',
  SIDE_PANEL = 'SIDE_PANEL',
  USER_CHOICE = 'USER_CHOICE',
}

export type ObjectPermission = {
  __typename?: 'ObjectPermission';
  canDestroyObjectRecords?: Maybe<Scalars['Boolean']['output']>;
  canReadObjectRecords?: Maybe<Scalars['Boolean']['output']>;
  canSoftDeleteObjectRecords?: Maybe<Scalars['Boolean']['output']>;
  canUpdateObjectRecords?: Maybe<Scalars['Boolean']['output']>;
  objectMetadataId: Scalars['UUID']['output'];
  restrictedFields?: Maybe<Scalars['JSON']['output']>;
};

export enum ObjectSharingReach {
  ROLE_ACCESS = 'ROLE_ACCESS',
  WORKSPACE = 'WORKSPACE',
}

export enum OpenRecordIn {
  RECORD_PAGE = 'RECORD_PAGE',
  SIDE_PANEL = 'SIDE_PANEL',
}

export type PageInfo = {
  __typename?: 'PageInfo';
  /** The cursor of the last returned record. */
  endCursor?: Maybe<Scalars['ConnectionCursor']['output']>;
  /** true if paging forward and there are more records. */
  hasNextPage?: Maybe<Scalars['Boolean']['output']>;
  /** true if paging backwards and there are more records. */
  hasPreviousPage?: Maybe<Scalars['Boolean']['output']>;
  /** The cursor of the first returned record. */
  startCursor?: Maybe<Scalars['ConnectionCursor']['output']>;
};

export enum PageLayoutType {
  DASHBOARD = 'DASHBOARD',
  RECORD_FORM = 'RECORD_FORM',
  RECORD_INDEX = 'RECORD_INDEX',
  RECORD_PAGE = 'RECORD_PAGE',
  STANDALONE_PAGE = 'STANDALONE_PAGE',
}

export type PathCommandMenuItemPayload = {
  __typename?: 'PathCommandMenuItemPayload';
  path: Scalars['String']['output'];
};

export enum PermissionFlagType {
  API_KEYS_AND_WEBHOOKS = 'API_KEYS_AND_WEBHOOKS',
  APPLICATIONS = 'APPLICATIONS',
  BILLING = 'BILLING',
  CONNECTED_ACCOUNTS = 'CONNECTED_ACCOUNTS',
  CREATE_CALENDAR_EVENT_TOOL = 'CREATE_CALENDAR_EVENT_TOOL',
  DATA_MODEL = 'DATA_MODEL',
  DOWNLOAD_FILE = 'DOWNLOAD_FILE',
  EXPORT_CSV = 'EXPORT_CSV',
  IMPERSONATE = 'IMPERSONATE',
  IMPORT_CSV = 'IMPORT_CSV',
  LAYOUTS = 'LAYOUTS',
  MARKETPLACE_APPS = 'MARKETPLACE_APPS',
  PROFILE_INFORMATION = 'PROFILE_INFORMATION',
  ROLES = 'ROLES',
  SECURITY = 'SECURITY',
  SEND_EMAIL_TOOL = 'SEND_EMAIL_TOOL',
  SSO_BYPASS = 'SSO_BYPASS',
  UPLOAD_FILE = 'UPLOAD_FILE',
  VIEWS = 'VIEWS',
  WORKSPACE = 'WORKSPACE',
  WORKSPACE_MEMBERS = 'WORKSPACE_MEMBERS',
}

export type Relation = {
  __typename?: 'Relation';
  sourceFieldMetadata: Field;
  sourceObjectMetadata: Object;
  targetFieldMetadata: Field;
  targetObjectMetadata: Object;
  type: RelationType;
};

/** Relation type */
export enum RelationType {
  MANY_TO_ONE = 'MANY_TO_ONE',
  ONE_TO_MANY = 'ONE_TO_MANY',
}

export type Role = {
  __typename?: 'Role';
  apiKeys: Array<ApiKeyForRole>;
  applicationId: Scalars['UUID']['output'];
  canAccessAllTools: Scalars['Boolean']['output'];
  canBeAssignedToApiKeys: Scalars['Boolean']['output'];
  canBeAssignedToUsers: Scalars['Boolean']['output'];
  canDestroyAllObjectRecords: Scalars['Boolean']['output'];
  canReadAllObjectRecords: Scalars['Boolean']['output'];
  canSoftDeleteAllObjectRecords: Scalars['Boolean']['output'];
  canUpdateAllObjectRecords: Scalars['Boolean']['output'];
  canUpdateAllSettings: Scalars['Boolean']['output'];
  description?: Maybe<Scalars['String']['output']>;
  fieldPermissions?: Maybe<Array<FieldPermission>>;
  icon?: Maybe<Scalars['String']['output']>;
  id: Scalars['UUID']['output'];
  isEditable: Scalars['Boolean']['output'];
  label: Scalars['String']['output'];
  objectPermissions?: Maybe<Array<ObjectPermission>>;
  permissionFlags?: Maybe<Array<RolePermissionFlag>>;
  universalIdentifier?: Maybe<Scalars['UUID']['output']>;
  workspaceMembers: Array<WorkspaceMember>;
};

export type RolePermissionFlag = {
  __typename?: 'RolePermissionFlag';
  flag: Scalars['String']['output'];
  id: Scalars['UUID']['output'];
  roleId: Scalars['UUID']['output'];
};

export type SearchField = {
  __typename?: 'SearchField';
  createdAt: Scalars['DateTime']['output'];
  fieldMetadataId: Scalars['UUID']['output'];
  id: Scalars['UUID']['output'];
  position: Scalars['Float']['output'];
  tsVectorFieldMetadataId: Scalars['UUID']['output'];
  updatedAt: Scalars['DateTime']['output'];
};

export type SettingsMenuItem = {
  __typename?: 'SettingsMenuItem';
  applicationId: Scalars['UUID']['output'];
  createdAt: Scalars['DateTime']['output'];
  frontComponentId: Scalars['UUID']['output'];
  icon?: Maybe<Scalars['String']['output']>;
  id: Scalars['UUID']['output'];
  position: Scalars['Float']['output'];
  scope: SettingsMenuItemScope;
  title: Scalars['String']['output'];
  universalIdentifier: Scalars['UUID']['output'];
  updatedAt: Scalars['DateTime']['output'];
};

export enum SettingsMenuItemScope {
  USER = 'USER',
  WORKSPACE = 'WORKSPACE',
}

export enum ViewCalendarLayout {
  DAY = 'DAY',
  MONTH = 'MONTH',
  WEEK = 'WEEK',
}

export enum ViewKey {
  INDEX = 'INDEX',
}

export enum ViewSortDirection {
  ASC = 'ASC',
  DESC = 'DESC',
}

export enum ViewType {
  CALENDAR = 'CALENDAR',
  CALENDAR_WIDGET = 'CALENDAR_WIDGET',
  FIELDS_WIDGET = 'FIELDS_WIDGET',
  KANBAN = 'KANBAN',
  KANBAN_WIDGET = 'KANBAN_WIDGET',
  LIST = 'LIST',
  LIST_WIDGET = 'LIST_WIDGET',
  TABLE = 'TABLE',
  TABLE_WIDGET = 'TABLE_WIDGET',
}

export enum ViewVisibility {
  UNLISTED = 'UNLISTED',
  WORKSPACE = 'WORKSPACE',
}

export type WorkspaceMember = {
  __typename?: 'WorkspaceMember';
  avatarUrl?: Maybe<Scalars['String']['output']>;
  calendarStartDay?: Maybe<Scalars['Int']['output']>;
  colorScheme: Scalars['String']['output'];
  dateFormat?: Maybe<WorkspaceMemberDateFormatEnum>;
  id: Scalars['UUID']['output'];
  locale?: Maybe<Scalars['String']['output']>;
  name: FullName;
  numberFormat?: Maybe<WorkspaceMemberNumberFormatEnum>;
  openRecordIn: OpenRecordIn;
  roles?: Maybe<Array<Role>>;
  timeFormat?: Maybe<WorkspaceMemberTimeFormatEnum>;
  timeZone?: Maybe<Scalars['String']['output']>;
  uiScale: Scalars['String']['output'];
  userEmail: Scalars['String']['output'];
  userId: Scalars['UUID']['output'];
  userWorkspaceId?: Maybe<Scalars['UUID']['output']>;
};

/** Date format as Month first, Day first, Year first or system as default */
export enum WorkspaceMemberDateFormatEnum {
  DAY_FIRST = 'DAY_FIRST',
  MONTH_FIRST = 'MONTH_FIRST',
  SYSTEM = 'SYSTEM',
  YEAR_FIRST = 'YEAR_FIRST',
}

/** Number format for displaying numbers */
export enum WorkspaceMemberNumberFormatEnum {
  APOSTROPHE_AND_DOT = 'APOSTROPHE_AND_DOT',
  COMMAS_AND_DOT = 'COMMAS_AND_DOT',
  DOTS_AND_COMMA = 'DOTS_AND_COMMA',
  SPACES_AND_COMMA = 'SPACES_AND_COMMA',
  SYSTEM = 'SYSTEM',
}

/** Time time as Military, Standard or system as default */
export enum WorkspaceMemberTimeFormatEnum {
  HOUR_12 = 'HOUR_12',
  HOUR_24 = 'HOUR_24',
  SYSTEM = 'SYSTEM',
}

export type SearchRecord = {
  __typename?: 'SearchRecord';
  imageUrl?: Maybe<Scalars['String']['output']>;
  label: Scalars['String']['output'];
  objectLabelSingular: Scalars['String']['output'];
  objectNameSingular: Scalars['String']['output'];
  recordId: Scalars['UUID']['output'];
  tsRank: Scalars['Float']['output'];
  tsRankCD: Scalars['Float']['output'];
};

export enum ViewFilterGroupLogicalOperator {
  AND = 'AND',
  NOT = 'NOT',
  OR = 'OR',
}
