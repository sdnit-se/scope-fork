import { createContext } from 'react';

/** What a cell tells its input: which field of which record it is about, by their names. */
export type FieldContextType = {
  kind: string;
  recordId: string;
  field: string;
  /** What the field is called, for whoever hears the page. */
  words: string;
  isRecordFieldReadOnly: boolean;
};

export const FieldContext = createContext({} as FieldContextType);
