import { type Kind, type Row } from 'scope';
import { CalendarStartDay } from 'twenty-shared/constants';
import { OpenRecordIn } from 'twenty-shared/types';

import { type CurrentUserWorkspace } from '@/auth/states/currentUserWorkspaceState';
import { type CurrentWorkspaceMember } from '@/auth/states/currentWorkspaceMemberState';
import { type CurrentWorkspace } from '@/auth/states/currentWorkspaceState';
import { type Myself } from '~/areas/signin/standing';
import { type PartialWorkspaceMember } from '@/settings/roles/types/RoleWithPartialMembers';
import { DEFAULT_OPEN_RECORD_IN_PREFERENCE } from '@/object-record/record-index/constants/DefaultOpenRecordInPreference';
import { permissions } from '@/start/kinds';
import {
  PermissionFlagType,
  WorkspaceMemberDateFormatEnum,
  WorkspaceMemberNumberFormatEnum,
  WorkspaceMemberTimeFormatEnum,
} from '~/types/old';

export const MEMBER = [
  'given',
  'family',
  'email',
  'zone',
  'left_at',
  'title',
  'language',
  'look',
  'size',
  'opens',
  'week',
  'dates',
  'times',
  'numbers',
] as const;

export type Member = Row<'member', (typeof MEMBER)[number]>;

/** What a right in the old lists of rights has become: something one may do with a kind. */
const RIGHTS: Partial<Record<PermissionFlagType, [kind: string, may: string]>> =
  {
    [PermissionFlagType.API_KEYS_AND_WEBHOOKS]: ['role', 'change'],
    [PermissionFlagType.CONNECTED_ACCOUNTS]: ['connection', 'see'],
    [PermissionFlagType.DATA_MODEL]: ['field', 'change'],
    [PermissionFlagType.LAYOUTS]: ['page', 'change'],
    [PermissionFlagType.ROLES]: ['rights', 'change'],
    [PermissionFlagType.SECURITY]: ['setting', 'change'],
    [PermissionFlagType.VIEWS]: ['view', 'change'],
    [PermissionFlagType.WORKSPACE]: ['setting', 'change'],
    [PermissionFlagType.WORKSPACE_MEMBERS]: ['member', 'change'],
  };

/** What everybody who is signed in may do. */
const ANYBODY = [
  PermissionFlagType.DOWNLOAD_FILE,
  PermissionFlagType.EXPORT_CSV,
  PermissionFlagType.IMPORT_CSV,
  PermissionFlagType.PROFILE_INFORMATION,
  PermissionFlagType.SEND_EMAIL_TOOL,
  PermissionFlagType.UPLOAD_FILE,
];

const name = ({ given, family }: Pick<Member, 'given' | 'family'>) => ({
  firstName: given ?? '',
  lastName: family ?? '',
});

/** A colleague as lists of people show them. */
export const colleague = (one: Member): PartialWorkspaceMember => ({
  id: one.id,
  userId: one.id,
  userWorkspaceId: one.id,
  name: name(one),
  userEmail: one.email ?? '',
});

/** What stands for a value that may be empty. */
const of = <K extends string, T>(
  value: K | null,
  means: Record<K, T>,
  usual: T,
) => (value === null ? usual : means[value]);

/** Themselves, with how they want it to look. What they have not chosen is as their computer has it. */
export const member = (me: Myself): CurrentWorkspaceMember => ({
  ...colleague({ ...me, left_at: null }),
  name: name(me),
  locale: me.language ?? navigator.language,
  timeZone: me.zone ?? 'system',
  jobTitle: me.title,
  colorScheme: of(me.look, { light: 'Light', dark: 'Dark' }, 'System'),
  uiScale: of(
    me.size,
    { smaller: 'Smaller', large: 'Large', larger: 'Larger' },
    'Default',
  ),
  openRecordIn: of(
    me.opens,
    { beside: OpenRecordIn.SIDE_PANEL, page: OpenRecordIn.RECORD_PAGE },
    DEFAULT_OPEN_RECORD_IN_PREFERENCE,
  ),
  calendarStartDay: of(
    me.week,
    {
      monday: CalendarStartDay.MONDAY,
      saturday: CalendarStartDay.SATURDAY,
      sunday: CalendarStartDay.SUNDAY,
    },
    CalendarStartDay.SYSTEM,
  ),
  dateFormat: of(
    me.dates,
    {
      day_first: WorkspaceMemberDateFormatEnum.DAY_FIRST,
      month_first: WorkspaceMemberDateFormatEnum.MONTH_FIRST,
      year_first: WorkspaceMemberDateFormatEnum.YEAR_FIRST,
    },
    WorkspaceMemberDateFormatEnum.SYSTEM,
  ),
  timeFormat: of(
    me.times,
    {
      12: WorkspaceMemberTimeFormatEnum.HOUR_12,
      24: WorkspaceMemberTimeFormatEnum.HOUR_24,
    },
    WorkspaceMemberTimeFormatEnum.SYSTEM,
  ),
  numberFormat: of(
    me.numbers,
    {
      comma_dot: WorkspaceMemberNumberFormatEnum.COMMAS_AND_DOT,
      space_comma: WorkspaceMemberNumberFormatEnum.SPACES_AND_COMMA,
      dot_comma: WorkspaceMemberNumberFormatEnum.DOTS_AND_COMMA,
      apostrophe_dot: WorkspaceMemberNumberFormatEnum.APOSTROPHE_AND_DOT,
    },
    WorkspaceMemberNumberFormatEnum.SYSTEM,
  ),
});

/** What they may do. */
export const rights = (kinds: Kind[]): CurrentUserWorkspace => ({
  objectsPermissions: permissions(kinds),
  permissionFlags: [
    ...ANYBODY,
    ...Object.entries(RIGHTS).flatMap(([flag, [kind, may]]) =>
      kinds.some((one) => one.name === kind && one.may.includes(may))
        ? [flag as PermissionFlagType]
        : [],
    ),
  ],
});

export const company = (me: Myself): CurrentWorkspace => ({
  displayName: me.company ?? 'Scope',
  isInternalMessagesImportEnabled: false,
});
