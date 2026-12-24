// What the panel runner shares with the panels' own library, twenty-sdk.
import { type AppLocale } from 'twenty-shared/translations';
import {
  type AppPath,
  type EnqueueSnackbarParams,
  type NavigateOptions,
  type RecordGqlOperationFilter,
  type SidePanelPages,
} from 'twenty-shared/types';
import { type getAppPath } from 'twenty-shared/utils';

export const FRONT_COMPONENT_CONTEXT_KEY = '__twentySdkExecutionContext__';

export const FRONT_COMPONENT_HOST_COMMUNICATION_API_KEY =
  'frontComponentHostCommunicationApi';

export const FRONT_COMPONENT_LISTENERS_KEY = '__twentySdkContextListeners__';

export type FrontComponentLocation = {
  pathname: string;
  search: string;
  hash: string;
  origin: string;
};

export type FrontComponentSelectedObjectMetadata = {
  id: string;
  nameSingular: string;
  namePlural: string;
};

export type FrontComponentStorageType = 'localStorage' | 'sessionStorage';

// Mirrors the chat runtime's tool part states, approval states included
export type FrontComponentToolCallStatus =
  | 'input-streaming'
  | 'input-available'
  | 'approval-requested'
  | 'approval-responded'
  | 'output-available'
  | 'output-denied'
  | 'output-error';

export type FrontComponentToolCall = {
  toolCallId: string;
  toolName: string;
  status: FrontComponentToolCallStatus;
  // What the agent proposed. Absent while the model is still streaming it.
  input?: Record<string, unknown>;
  // What the tool returned. Absent until the call has run.
  output?: Record<string, unknown>;
  errorText?: string;
};

export type FrontComponentExecutionContext = {
  frontComponentId: string;
  userId: string | null;
  /**
   * @deprecated Use `selectedRecordIds` instead. Derive single record as `selectedRecordIds.length === 1 ? selectedRecordIds[0] : null`.
   */
  recordId: string | null;
  /** All selected record IDs */
  selectedRecordIds: string[];
  /**
   * Filter matching exactly the selected records. Under Select all,
   * `selectedRecordIds` is empty and only this filter describes the selection.
   */
  selectedRecordsFilter?: RecordGqlOperationFilter | null;
  selectedObjectMetadata?: FrontComponentSelectedObjectMetadata | null;
  timelineActivityId: string | null;
  /** Resolved color scheme of the host UI ('System' is already resolved) */
  colorScheme: 'light' | 'dark';
  locale?: AppLocale;
  location?: FrontComponentLocation;
  /** Set when the component renders an AI chat tool call */
  toolCall?: FrontComponentToolCall;
};

export type NavigateFunction = <T extends AppPath>(
  to: T,
  params?: Parameters<typeof getAppPath<T>>[1],
  queryParams?: Record<string, any>,
  options?: NavigateOptions,
) => Promise<void>;

type OpenRoutedSidePanelPageParams<T extends AppPath> = {
  to: T;
  queryParams?: Record<string, any>;
  hash?: string;
  pageTitle?: string;
  resetNavigationStack?: boolean;
} & (T extends `${string}:${string}`
  ? { params: NonNullable<Parameters<typeof getAppPath<T>>[1]> }
  : { params?: Parameters<typeof getAppPath<T>>[1] });

type OpenPurposeBuiltSidePanelPageParams =
  | {
      // Deprecated: use `to: AppPath.RecordShowPage` with typed `params`.
      page: SidePanelPages.ViewRecord;
      recordId: string;
      objectNameSingular: string;
      tab?: string;
      resetNavigationStack?: boolean;
    }
  | {
      page: SidePanelPages.EditRichText;
      recordId: string;
      objectNameSingular: string;
      fieldName?: string;
    }
  | {
      page: SidePanelPages.ComposeEmail;
      connectedAccountId: string;
      threadId?: string;
      defaultTo?: string;
      defaultSubject?: string;
      defaultInReplyTo?: string;
      pageTitle?: string;
      pageIcon?: string;
    }
  | {
      page: SidePanelPages.ViewFrontComponent;
      frontComponentId: string;
      recordId?: string;
      selectedRecordIds?: string[];
      objectNameSingular?: string;
      pageTitle: string;
      pageIcon?: string;
      resetNavigationStack?: boolean;
    }
  | {
      page: Exclude<
        SidePanelPages,
        | SidePanelPages.RoutedPage
        | SidePanelPages.ViewRecord
        | SidePanelPages.EditRichText
        | SidePanelPages.ComposeEmail
        | SidePanelPages.ViewFrontComponent
        | SidePanelPages.ViewRecords
      >;
      pageTitle: string;
      pageIcon?: string;
      shouldResetSearchState?: boolean;
    };

export type OpenSidePanelPageParams<T extends AppPath = AppPath> =
  | OpenRoutedSidePanelPageParams<T>
  | OpenPurposeBuiltSidePanelPageParams;

export type OpenSidePanelPageFunction = <T extends AppPath>(
  params: OpenSidePanelPageParams<T>,
) => Promise<void>;

export type CommandConfirmationModalResult = 'confirm' | 'cancel';

export type CommandConfirmationModalAccent = 'default' | 'blue' | 'danger';

export type OpenCommandConfirmationModalFunction = (params: {
  title: string;
  subtitle: string;
  confirmButtonText?: string;
  confirmButtonAccent?: CommandConfirmationModalAccent;
}) => Promise<CommandConfirmationModalResult>;

export type UnmountFrontComponentFunction = () => Promise<void>;

export type EnqueueSnackbarFunction = (
  params: EnqueueSnackbarParams,
) => Promise<void>;

export type CloseSidePanelFunction = () => Promise<void>;

export type UpdateProgressFunction = (progress: number) => Promise<void>;

export type RequestAccessTokenRefreshFunction = () => Promise<string>;

export type CopyToClipboardFunction = (text: string) => Promise<void>;

export type UploadedFrontComponentFile = {
  fileId: string;
  path: string;
  url: string;
  size: number;
  mimeType: string;
};

export type UploadFileParams = {
  // Must be a FILES field so the file attaches to a record; anything else would strand it as a temporary orphan
  fieldMetadataId: string;
  fileName?: string;
};

export type UploadFileFailureReason = 'invalid-params' | 'upload-failed';

export type UploadFileResult =
  | { status: 'uploaded'; file: UploadedFrontComponentFile }
  | { status: 'failed'; reason: UploadFileFailureReason };

export type UploadFileFunction = (
  file: Blob,
  params: UploadFileParams,
) => Promise<UploadFileResult>;

export type OpenCommandConfirmationModalHostFunction = (
  params: Parameters<OpenCommandConfirmationModalFunction>[0],
) => Promise<void>;

export type StorageSetFunction = (params: {
  storageType: FrontComponentStorageType;
  key: string;
  serializedValue: string;
}) => Promise<void>;

export type StorageDeleteFunction = (params: {
  storageType: FrontComponentStorageType;
  key: string;
}) => Promise<void>;

export type StorageClearFunction = (params: {
  storageType: FrontComponentStorageType;
}) => Promise<void>;
