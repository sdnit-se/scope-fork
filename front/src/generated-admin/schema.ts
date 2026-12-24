export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
  DateTime: { input: string; output: string; }
  JSON: { input: any; output: any; }
  UUID: { input: string; output: string; }
};

export type AdminApplicationRegistrationClaim = {
  __typename?: 'AdminApplicationRegistrationClaim';
  workspaceDisplayName?: Maybe<Scalars['String']['output']>;
  workspaceId: Scalars['String']['output'];
};

export type AdminPanelHealthServiceData = {
  __typename?: 'AdminPanelHealthServiceData';
  description: Scalars['String']['output'];
  details?: Maybe<Scalars['String']['output']>;
  errorMessage?: Maybe<Scalars['String']['output']>;
  id: HealthIndicatorId;
  label: Scalars['String']['output'];
  queues?: Maybe<Array<AdminPanelWorkerQueueHealth>>;
  status: AdminPanelHealthServiceStatus;
};

export enum AdminPanelHealthServiceStatus {
  OPERATIONAL = 'OPERATIONAL',
  OUTAGE = 'OUTAGE'
}

export type AdminPanelRecentUser = {
  __typename?: 'AdminPanelRecentUser';
  avatarUrl?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['DateTime']['output'];
  email: Scalars['String']['output'];
  firstName?: Maybe<Scalars['String']['output']>;
  id: Scalars['UUID']['output'];
  isAdmin?: Maybe<Scalars['Boolean']['output']>;
  lastName?: Maybe<Scalars['String']['output']>;
  workspaceId?: Maybe<Scalars['UUID']['output']>;
  workspaceLogo?: Maybe<Scalars['String']['output']>;
  workspaceName?: Maybe<Scalars['String']['output']>;
};

export type AdminPanelTopWorkspace = {
  __typename?: 'AdminPanelTopWorkspace';
  id: Scalars['UUID']['output'];
  logoUrl?: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  subdomain: Scalars['String']['output'];
  totalUsers: Scalars['Int']['output'];
};

export type AdminPanelWorkerQueueHealth = {
  __typename?: 'AdminPanelWorkerQueueHealth';
  id: Scalars['String']['output'];
  queueName: Scalars['String']['output'];
  status: AdminPanelHealthServiceStatus;
};

export type AdminUpdateApplicationRegistrationInput = {
  id: Scalars['String']['input'];
  update: AdminUpdateApplicationRegistrationPayload;
};

export type AdminUpdateApplicationRegistrationPayload = {
  isListed?: InputMaybe<Scalars['Boolean']['input']>;
  isPreInstalled?: InputMaybe<Scalars['Boolean']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  oAuthRedirectUris?: InputMaybe<Array<Scalars['String']['input']>>;
  oAuthScopes?: InputMaybe<Array<Scalars['String']['input']>>;
};

export type ApplicationRegistration = {
  __typename?: 'ApplicationRegistration';
  author?: Maybe<Scalars['String']['output']>;
  configurationIssues: Array<ApplicationRegistrationConfigurationIssue>;
  createdAt: Scalars['DateTime']['output'];
  galleryImagesUrls: Array<Scalars['String']['output']>;
  id: Scalars['UUID']['output'];
  installCount: Scalars['Int']['output'];
  isConfigured: Scalars['Boolean']['output'];
  isListed: Scalars['Boolean']['output'];
  isPreInstalled: Scalars['Boolean']['output'];
  latestAvailableVersion?: Maybe<Scalars['String']['output']>;
  logoUrl?: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  oAuthClientId: Scalars['String']['output'];
  oAuthRedirectUris: Array<Scalars['String']['output']>;
  oAuthScopes: Array<Scalars['String']['output']>;
  ownerWorkspaceId?: Maybe<Scalars['UUID']['output']>;
  sourcePackage?: Maybe<Scalars['String']['output']>;
  sourceType: ApplicationRegistrationSourceType;
  universalIdentifier: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
};

export enum ApplicationRegistrationConfigurationIssue {
  MISSING_OWNER_WORKSPACE = 'MISSING_OWNER_WORKSPACE',
  MISSING_REQUIRED_SERVER_VARIABLES = 'MISSING_REQUIRED_SERVER_VARIABLES',
  NOT_INSTALLED_ON_OWNER_WORKSPACE = 'NOT_INSTALLED_ON_OWNER_WORKSPACE'
}

export type ApplicationRegistrationInstalledWorkspaces = {
  __typename?: 'ApplicationRegistrationInstalledWorkspaces';
  hasMore: Scalars['Boolean']['output'];
  totalCount: Scalars['Int']['output'];
  workspaces: Array<InstalledWorkspace>;
};

export enum ApplicationRegistrationSourceType {
  LOCAL = 'LOCAL',
  NPM = 'NPM',
  OAUTH_ONLY = 'OAUTH_ONLY',
  TARBALL = 'TARBALL'
}

export type ApplicationRegistrationStats = {
  __typename?: 'ApplicationRegistrationStats';
  activeInstalls: Scalars['Int']['output'];
  autoUpdateEnabled: Scalars['Int']['output'];
  mostInstalledVersion?: Maybe<Scalars['String']['output']>;
  suspendedInstalls: Scalars['Int']['output'];
  versionDistribution: Array<VersionDistributionEntry>;
};

export type ApplicationRegistrationVariable = {
  __typename?: 'ApplicationRegistrationVariable';
  createdAt: Scalars['DateTime']['output'];
  description: Scalars['String']['output'];
  id: Scalars['UUID']['output'];
  isDeprecated: Scalars['Boolean']['output'];
  isFilled: Scalars['Boolean']['output'];
  isRequired: Scalars['Boolean']['output'];
  isSecret: Scalars['Boolean']['output'];
  key: Scalars['String']['output'];
  options?: Maybe<Scalars['JSON']['output']>;
  type: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
  value?: Maybe<Scalars['String']['output']>;
};

export enum ConfigSource {
  DATABASE = 'DATABASE',
  DEFAULT = 'DEFAULT',
  ENVIRONMENT = 'ENVIRONMENT'
}

export type ConfigVariable = {
  __typename?: 'ConfigVariable';
  description: Scalars['String']['output'];
  isEnvOnly: Scalars['Boolean']['output'];
  isSensitive: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  options?: Maybe<Scalars['JSON']['output']>;
  source: ConfigSource;
  type: ConfigVariableType;
  value?: Maybe<Scalars['JSON']['output']>;
};

export enum ConfigVariableType {
  ARRAY = 'ARRAY',
  BOOLEAN = 'BOOLEAN',
  ENUM = 'ENUM',
  JSON = 'JSON',
  NUMBER = 'NUMBER',
  STRING = 'STRING'
}

export type ConfigVariables = {
  __typename?: 'ConfigVariables';
  groups: Array<ConfigVariablesGroupData>;
};

export enum ConfigVariablesGroup {
  ADVANCED_SETTINGS = 'ADVANCED_SETTINGS',
  ANALYTICS_CONFIG = 'ANALYTICS_CONFIG',
  AWS_SES_SETTINGS = 'AWS_SES_SETTINGS',
  BILLING_CONFIG = 'BILLING_CONFIG',
  CAPTCHA_CONFIG = 'CAPTCHA_CONFIG',
  CLOUDFLARE_CONFIG = 'CLOUDFLARE_CONFIG',
  EMAIL_SETTINGS = 'EMAIL_SETTINGS',
  GOOGLE_AUTH = 'GOOGLE_AUTH',
  LOGGING = 'LOGGING',
  LOGIC_FUNCTION_CONFIG = 'LOGIC_FUNCTION_CONFIG',
  MICROSOFT_AUTH = 'MICROSOFT_AUTH',
  RATE_LIMITING = 'RATE_LIMITING',
  RESEND_SETTINGS = 'RESEND_SETTINGS',
  SERVER_CONFIG = 'SERVER_CONFIG',
  SSL = 'SSL',
  STORAGE_CONFIG = 'STORAGE_CONFIG',
  SUPPORT_CHAT_CONFIG = 'SUPPORT_CHAT_CONFIG',
  TOKENS_DURATION = 'TOKENS_DURATION'
}

export type ConfigVariablesGroupData = {
  __typename?: 'ConfigVariablesGroupData';
  description: Scalars['String']['output'];
  isHiddenOnLoad: Scalars['Boolean']['output'];
  name: ConfigVariablesGroup;
  variables: Array<ConfigVariable>;
};

export type DeleteJobsResponse = {
  __typename?: 'DeleteJobsResponse';
  deletedCount: Scalars['Int']['output'];
  results: Array<JobOperationResult>;
};

export type FeatureFlag = {
  __typename?: 'FeatureFlag';
  key: FeatureFlagKey;
  value: Scalars['Boolean']['output'];
};

export enum FeatureFlagKey {
  IS_AI_CHAT_INBOX_ENABLED = 'IS_AI_CHAT_INBOX_ENABLED',
  IS_APP_PREFERENCES_ENABLED = 'IS_APP_PREFERENCES_ENABLED',
  IS_CALENDAR_EVENT_SHARED_ACROSS_CHANNELS_ENABLED = 'IS_CALENDAR_EVENT_SHARED_ACROSS_CHANNELS_ENABLED',
  IS_CONFIGURABLE_SEARCH_FIELDS_ENABLED = 'IS_CONFIGURABLE_SEARCH_FIELDS_ENABLED',
  IS_MCP_SERVERS_ENABLED = 'IS_MCP_SERVERS_ENABLED',
  IS_RECORD_CREATION_FORM_ENABLED = 'IS_RECORD_CREATION_FORM_ENABLED',
  IS_RECORD_LEVEL_SHARING_ENABLED = 'IS_RECORD_LEVEL_SHARING_ENABLED',
  IS_RELATED_RECORD_PATHS_ENABLED = 'IS_RELATED_RECORD_PATHS_ENABLED',
  IS_REST_METADATA_API_NEW_FORMAT_DIRECT = 'IS_REST_METADATA_API_NEW_FORMAT_DIRECT'
}

export type FindApplicationRegistrationInstalledWorkspacesInput = {
  id: Scalars['String']['input'];
  limit?: Scalars['Int']['input'];
  offset?: Scalars['Int']['input'];
  searchTerm?: InputMaybe<Scalars['String']['input']>;
};

export enum HealthIndicatorId {
  app = 'app',
  connectedAccount = 'connectedAccount',
  database = 'database',
  redis = 'redis',
  worker = 'worker'
}

export type InstalledWorkspace = {
  __typename?: 'InstalledWorkspace';
  displayName?: Maybe<Scalars['String']['output']>;
  id: Scalars['UUID']['output'];
  logo?: Maybe<Scalars['String']['output']>;
  version?: Maybe<Scalars['String']['output']>;
};

export type InstanceAndAllWorkspacesUpgradeStatus = {
  __typename?: 'InstanceAndAllWorkspacesUpgradeStatus';
  computedAt: Scalars['DateTime']['output'];
  instanceUpgradeStatus: InstanceUpgradeStatus;
  upToDateWorkspaceCount: Scalars['Int']['output'];
  workspacesBehind: Array<WorkspaceUpgradeRef>;
  workspacesFailed: Array<WorkspaceUpgradeRef>;
};

export type InstanceUpgradeStatus = {
  __typename?: 'InstanceUpgradeStatus';
  health: UpgradeHealth;
  inferredVersion?: Maybe<Scalars['String']['output']>;
  latestCommand?: Maybe<LatestUpgradeCommand>;
};

export type JobOperationResult = {
  __typename?: 'JobOperationResult';
  error?: Maybe<Scalars['String']['output']>;
  jobId: Scalars['String']['output'];
  success: Scalars['Boolean']['output'];
};

/** Job state in the queue */
export enum JobState {
  ACTIVE = 'ACTIVE',
  COMPLETED = 'COMPLETED',
  DELAYED = 'DELAYED',
  FAILED = 'FAILED',
  PRIORITIZED = 'PRIORITIZED',
  WAITING = 'WAITING',
  WAITING_CHILDREN = 'WAITING_CHILDREN'
}

export type LatestUpgradeCommand = {
  __typename?: 'LatestUpgradeCommand';
  createdAt: Scalars['DateTime']['output'];
  errorMessage?: Maybe<Scalars['String']['output']>;
  executedByVersion: Scalars['String']['output'];
  name: Scalars['String']['output'];
  status: Scalars['String']['output'];
};

export type MaintenanceMode = {
  __typename?: 'MaintenanceMode';
  endAt: Scalars['DateTime']['output'];
  link?: Maybe<Scalars['String']['output']>;
  startAt: Scalars['DateTime']['output'];
};

export type Mutation = {
  __typename?: 'Mutation';
  clearMaintenanceMode: Scalars['Boolean']['output'];
  createDatabaseConfigVariable: Scalars['Boolean']['output'];
  createWorkspaceDataExport: WorkspaceDataExport;
  deleteDatabaseConfigVariable: Scalars['Boolean']['output'];
  deleteJobs: DeleteJobsResponse;
  generateTwoFactorAuthenticationRecoveryCodeAsServerAdmin: TwoFactorAuthenticationRecoveryCode;
  refreshUpgradeStatus: InstanceAndAllWorkspacesUpgradeStatus;
  retryJobs: RetryJobsResponse;
  revokeSigningKey: SigningKeyDto;
  setMaintenanceMode: Scalars['Boolean']['output'];
  syncMarketplaceCatalog: Scalars['Boolean']['output'];
  updateAdminApplicationRegistration: ApplicationRegistration;
  updateAdminApplicationRegistrationVariable: ApplicationRegistrationVariable;
  updateDatabaseConfigVariable: Scalars['Boolean']['output'];
  updateServerAdminAccess: ServerAdmin;
  updateWorkspaceFeatureFlag: Scalars['Boolean']['output'];
};


export type MutationCreateDatabaseConfigVariableArgs = {
  key: Scalars['String']['input'];
  value: Scalars['JSON']['input'];
};


export type MutationCreateWorkspaceDataExportArgs = {
  workspaceId: Scalars['UUID']['input'];
};


export type MutationDeleteDatabaseConfigVariableArgs = {
  key: Scalars['String']['input'];
};


export type MutationDeleteJobsArgs = {
  jobIds: Array<Scalars['String']['input']>;
  queueName: Scalars['String']['input'];
};


export type MutationGenerateTwoFactorAuthenticationRecoveryCodeAsServerAdminArgs = {
  otp?: InputMaybe<Scalars['String']['input']>;
  userId: Scalars['UUID']['input'];
  workspaceId: Scalars['UUID']['input'];
};


export type MutationRetryJobsArgs = {
  jobIds: Array<Scalars['String']['input']>;
  queueName: Scalars['String']['input'];
};


export type MutationRevokeSigningKeyArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationSetMaintenanceModeArgs = {
  endAt: Scalars['DateTime']['input'];
  link?: InputMaybe<Scalars['String']['input']>;
  startAt: Scalars['DateTime']['input'];
};


export type MutationUpdateAdminApplicationRegistrationArgs = {
  input: AdminUpdateApplicationRegistrationInput;
};


export type MutationUpdateAdminApplicationRegistrationVariableArgs = {
  input: UpdateApplicationRegistrationVariableInput;
};


export type MutationUpdateDatabaseConfigVariableArgs = {
  key: Scalars['String']['input'];
  value: Scalars['JSON']['input'];
};


export type MutationUpdateServerAdminAccessArgs = {
  canAccessFullAdminPanel?: InputMaybe<Scalars['Boolean']['input']>;
  canImpersonate?: InputMaybe<Scalars['Boolean']['input']>;
  otp?: InputMaybe<Scalars['String']['input']>;
  userId: Scalars['UUID']['input'];
};


export type MutationUpdateWorkspaceFeatureFlagArgs = {
  featureFlag: Scalars['String']['input'];
  value: Scalars['Boolean']['input'];
  workspaceId: Scalars['UUID']['input'];
};

export type PaginatedApplicationRegistrations = {
  __typename?: 'PaginatedApplicationRegistrations';
  hasMore: Scalars['Boolean']['output'];
  registrations: Array<ApplicationRegistration>;
  totalCount: Scalars['Int']['output'];
};

export type Query = {
  __typename?: 'Query';
  adminPanelRecentUsers: Array<AdminPanelRecentUser>;
  adminPanelTopWorkspaces: Array<AdminPanelTopWorkspace>;
  findAdminApplicationRegistrationClaims: Array<AdminApplicationRegistrationClaim>;
  findAdminApplicationRegistrationInstalledWorkspaces: ApplicationRegistrationInstalledWorkspaces;
  findAdminApplicationRegistrationStats: ApplicationRegistrationStats;
  findAdminApplicationRegistrationVariables: Array<ApplicationRegistrationVariable>;
  findAllApplicationRegistrations: PaginatedApplicationRegistrations;
  findOneAdminApplicationRegistration: ApplicationRegistration;
  getConfigVariablesGrouped: ConfigVariables;
  getDatabaseConfigVariable: ConfigVariable;
  getIndicatorHealthStatus: AdminPanelHealthServiceData;
  getInstanceAndAllWorkspacesUpgradeStatus: InstanceAndAllWorkspacesUpgradeStatus;
  getMaintenanceMode?: Maybe<MaintenanceMode>;
  getQueueJobs: QueueJobsResponse;
  getQueueMetrics: QueueMetricsData;
  getServerAdmins: Array<ServerAdmin>;
  getSigningKeys: SigningKeysAdminPanelDto;
  getSystemHealthStatus: SystemHealth;
  getUpgradeStatus: Array<WorkspaceUpgradeStatus>;
  userLookupAdminPanel: UserLookup;
  versionInfo: VersionInfo;
  workspaceDataExports: Array<WorkspaceDataExport>;
  workspaceLookupAdminPanel: UserLookup;
};


export type QueryAdminPanelRecentUsersArgs = {
  searchTerm?: InputMaybe<Scalars['String']['input']>;
};


export type QueryAdminPanelTopWorkspacesArgs = {
  searchTerm?: InputMaybe<Scalars['String']['input']>;
};


export type QueryFindAdminApplicationRegistrationClaimsArgs = {
  applicationRegistrationId: Scalars['String']['input'];
};


export type QueryFindAdminApplicationRegistrationInstalledWorkspacesArgs = {
  input: FindApplicationRegistrationInstalledWorkspacesInput;
};


export type QueryFindAdminApplicationRegistrationStatsArgs = {
  id: Scalars['String']['input'];
};


export type QueryFindAdminApplicationRegistrationVariablesArgs = {
  applicationRegistrationId: Scalars['String']['input'];
};


export type QueryFindAllApplicationRegistrationsArgs = {
  isConfigured?: InputMaybe<Scalars['Boolean']['input']>;
  isListed?: InputMaybe<Scalars['Boolean']['input']>;
  isPreInstalledOnly?: InputMaybe<Scalars['Boolean']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  searchTerm?: InputMaybe<Scalars['String']['input']>;
  sourceTypes?: InputMaybe<Array<ApplicationRegistrationSourceType>>;
};


export type QueryFindOneAdminApplicationRegistrationArgs = {
  id: Scalars['String']['input'];
};


export type QueryGetDatabaseConfigVariableArgs = {
  key: Scalars['String']['input'];
};


export type QueryGetIndicatorHealthStatusArgs = {
  indicatorId: HealthIndicatorId;
};


export type QueryGetQueueJobsArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  queueName: Scalars['String']['input'];
  state: JobState;
};


export type QueryGetQueueMetricsArgs = {
  queueName: Scalars['String']['input'];
  timeRange?: InputMaybe<QueueMetricsTimeRange>;
};


export type QueryGetUpgradeStatusArgs = {
  workspaceIds: Array<Scalars['UUID']['input']>;
};


export type QueryUserLookupAdminPanelArgs = {
  userIdentifier: Scalars['String']['input'];
};


export type QueryWorkspaceDataExportsArgs = {
  workspaceId: Scalars['UUID']['input'];
};


export type QueryWorkspaceLookupAdminPanelArgs = {
  workspaceId: Scalars['UUID']['input'];
};

export type QueueJob = {
  __typename?: 'QueueJob';
  attemptsMade: Scalars['Float']['output'];
  data?: Maybe<Scalars['JSON']['output']>;
  failedReason?: Maybe<Scalars['String']['output']>;
  finishedOn?: Maybe<Scalars['Float']['output']>;
  id: Scalars['String']['output'];
  logs?: Maybe<Array<Scalars['String']['output']>>;
  name: Scalars['String']['output'];
  processedOn?: Maybe<Scalars['Float']['output']>;
  returnValue?: Maybe<Scalars['JSON']['output']>;
  stackTrace?: Maybe<Array<Scalars['String']['output']>>;
  state: JobState;
  timestamp?: Maybe<Scalars['Float']['output']>;
};

export type QueueJobsResponse = {
  __typename?: 'QueueJobsResponse';
  count: Scalars['Float']['output'];
  hasMore: Scalars['Boolean']['output'];
  jobs: Array<QueueJob>;
  retentionConfig: QueueRetentionConfig;
  totalCount: Scalars['Float']['output'];
};

export type QueueMetricsData = {
  __typename?: 'QueueMetricsData';
  data: Array<QueueMetricsSeries>;
  details?: Maybe<WorkerQueueMetrics>;
  queueName: Scalars['String']['output'];
  timeRange: QueueMetricsTimeRange;
  workers: Scalars['Float']['output'];
};

export type QueueMetricsDataPoint = {
  __typename?: 'QueueMetricsDataPoint';
  x: Scalars['Float']['output'];
  y: Scalars['Float']['output'];
};

export type QueueMetricsSeries = {
  __typename?: 'QueueMetricsSeries';
  data: Array<QueueMetricsDataPoint>;
  id: Scalars['String']['output'];
};

export enum QueueMetricsTimeRange {
  FourHours = 'FourHours',
  OneDay = 'OneDay',
  OneHour = 'OneHour',
  SevenDays = 'SevenDays',
  TwelveHours = 'TwelveHours'
}

export type QueueRetentionConfig = {
  __typename?: 'QueueRetentionConfig';
  completedMaxAge: Scalars['Float']['output'];
  completedMaxCount: Scalars['Float']['output'];
  failedMaxAge: Scalars['Float']['output'];
  failedMaxCount: Scalars['Float']['output'];
};

export type RetryJobsResponse = {
  __typename?: 'RetryJobsResponse';
  results: Array<JobOperationResult>;
  retriedCount: Scalars['Int']['output'];
};

export type ServerAdmin = {
  __typename?: 'ServerAdmin';
  canAccessFullAdminPanel: Scalars['Boolean']['output'];
  canImpersonate: Scalars['Boolean']['output'];
  email: Scalars['String']['output'];
  firstName: Scalars['String']['output'];
  id: Scalars['UUID']['output'];
  lastName: Scalars['String']['output'];
};

export type SigningKeyDto = {
  __typename?: 'SigningKeyDTO';
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['UUID']['output'];
  isCurrent: Scalars['Boolean']['output'];
  publicKey: Scalars['String']['output'];
  revokedAt?: Maybe<Scalars['DateTime']['output']>;
  verifyCountInWindow: Scalars['Int']['output'];
};

export type SigningKeysAdminPanelDto = {
  __typename?: 'SigningKeysAdminPanelDTO';
  legacyVerifyCountInWindow: Scalars['Int']['output'];
  signingKeys: Array<SigningKeyDto>;
  verifyWindowDays: Scalars['Int']['output'];
};

export type SystemHealth = {
  __typename?: 'SystemHealth';
  services: Array<SystemHealthService>;
};

export type SystemHealthService = {
  __typename?: 'SystemHealthService';
  id: HealthIndicatorId;
  label: Scalars['String']['output'];
  status: AdminPanelHealthServiceStatus;
};

export type TwoFactorAuthenticationRecoveryCode = {
  __typename?: 'TwoFactorAuthenticationRecoveryCode';
  expiresAt: Scalars['DateTime']['output'];
  recoveryCode: Scalars['String']['output'];
};

export type UpdateApplicationRegistrationVariableInput = {
  id: Scalars['String']['input'];
  update: UpdateApplicationRegistrationVariablePayload;
};

export type UpdateApplicationRegistrationVariablePayload = {
  description?: InputMaybe<Scalars['String']['input']>;
  resetValue?: InputMaybe<Scalars['Boolean']['input']>;
  value?: InputMaybe<Scalars['String']['input']>;
};

export enum UpgradeHealth {
  BEHIND = 'BEHIND',
  FAILED = 'FAILED',
  UP_TO_DATE = 'UP_TO_DATE'
}

export type UserInfo = {
  __typename?: 'UserInfo';
  avatarUrl?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['DateTime']['output'];
  email: Scalars['String']['output'];
  firstName?: Maybe<Scalars['String']['output']>;
  id: Scalars['UUID']['output'];
  isAdmin?: Maybe<Scalars['Boolean']['output']>;
  lastName?: Maybe<Scalars['String']['output']>;
};

export type UserLookup = {
  __typename?: 'UserLookup';
  user?: Maybe<UserInfo>;
  workspaces: Array<WorkspaceInfo>;
};

export type VersionDistributionEntry = {
  __typename?: 'VersionDistributionEntry';
  count: Scalars['Int']['output'];
  version: Scalars['String']['output'];
};

export type VersionInfo = {
  __typename?: 'VersionInfo';
  currentVersion?: Maybe<Scalars['String']['output']>;
  latestVersion?: Maybe<Scalars['String']['output']>;
};

export type WorkerQueueMetrics = {
  __typename?: 'WorkerQueueMetrics';
  active: Scalars['Float']['output'];
  completed: Scalars['Float']['output'];
  completedData?: Maybe<Array<Scalars['Float']['output']>>;
  delayed: Scalars['Float']['output'];
  failed: Scalars['Float']['output'];
  failedData?: Maybe<Array<Scalars['Float']['output']>>;
  failureRate: Scalars['Float']['output'];
  waiting: Scalars['Float']['output'];
};

export enum WorkspaceActivationStatus {
  ACTIVE = 'ACTIVE',
  CREATED = 'CREATED',
  INACTIVE = 'INACTIVE',
  ONGOING_CREATION = 'ONGOING_CREATION',
  PENDING_CREATION = 'PENDING_CREATION',
  SUSPENDED = 'SUSPENDED'
}

export type WorkspaceDataExport = {
  __typename?: 'WorkspaceDataExport';
  createdAt: Scalars['DateTime']['output'];
  downloadUrl?: Maybe<Scalars['String']['output']>;
  id: Scalars['UUID']['output'];
  objects: Array<WorkspaceDataExportObject>;
  sizeInBytes: Scalars['Float']['output'];
  status: WorkspaceDataExportStatus;
  workspaceId: Scalars['UUID']['output'];
};

export type WorkspaceDataExportObject = {
  __typename?: 'WorkspaceDataExportObject';
  fieldCount: Scalars['Int']['output'];
  isExported: Scalars['Boolean']['output'];
  labelSingular: Scalars['String']['output'];
  nameSingular: Scalars['String']['output'];
  recordCount: Scalars['Int']['output'];
};

export enum WorkspaceDataExportStatus {
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  PENDING = 'PENDING'
}

export type WorkspaceInfo = {
  __typename?: 'WorkspaceInfo';
  activationStatus: WorkspaceActivationStatus;
  allowImpersonation: Scalars['Boolean']['output'];
  createdAt: Scalars['DateTime']['output'];
  featureFlags: Array<FeatureFlag>;
  id: Scalars['UUID']['output'];
  logo?: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  totalUsers: Scalars['Float']['output'];
  users: Array<UserInfo>;
  workspaceUrls: WorkspaceUrls;
};

export type WorkspaceUpgradeRef = {
  __typename?: 'WorkspaceUpgradeRef';
  id: Scalars['UUID']['output'];
  name?: Maybe<Scalars['String']['output']>;
};

export type WorkspaceUpgradeStatus = {
  __typename?: 'WorkspaceUpgradeStatus';
  displayName?: Maybe<Scalars['String']['output']>;
  health: UpgradeHealth;
  inferredVersion?: Maybe<Scalars['String']['output']>;
  latestCommand?: Maybe<LatestUpgradeCommand>;
  workspaceId: Scalars['UUID']['output'];
};

export type WorkspaceUrls = {
  __typename?: 'WorkspaceUrls';
  customUrl?: Maybe<Scalars['String']['output']>;
  subdomainUrl: Scalars['String']['output'];
};
