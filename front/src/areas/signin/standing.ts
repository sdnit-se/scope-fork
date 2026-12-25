import { type Row, type SigninProfile } from 'scope';

import { createAtomState } from '@/ui/utilities/state/jotai/utils/createAtomState';

/** Whether somebody is `out`, is in and `waits` for a role, or is `in`. Nothing is known until the server has answered. */
export const standingState = createAtomState<
  'asking' | 'out' | 'waits' | 'in'
>({ key: 'standingState', defaultValue: 'asking' });

/** Oneself, as the server knows it. It says `null` where there is nothing, and leaves nothing out. */
type Looks = 'look' | 'size' | 'opens' | 'week' | 'dates' | 'times' | 'numbers';

export type Myself = {
  [Field in Exclude<keyof SigninProfile, Looks>]-?: Exclude<
    SigninProfile[Field],
    undefined
  >;
} & Omit<Row<'member', Looks>, 'id'>;

export const profileState = createAtomState<Myself | null>({
  key: 'profileState',
  defaultValue: null,
});

let look = async () => true;

/** Whether the same person is signed in after all, for whoever has been told that nobody is. If not, the page where one signs in shows itself. */
export const isStillIn = () => look();
export const lookWith = (how: () => Promise<boolean>) => void (look = how);
