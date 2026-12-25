import { kindOf, kindsState } from '@/records/kinds';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';

/** Whether somebody may mail from here. What is sent is kept as a note, so whoever may write none, such as a recruiter, would be refused at the end. */
export const mayWrite = () =>
  kindOf(jotaiStore.get(kindsState), 'note')?.may.includes('make') === true;
