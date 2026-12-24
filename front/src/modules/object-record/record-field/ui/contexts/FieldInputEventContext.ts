import { createContext } from 'react';

import { type Values } from '@/records/values';

export type FieldInputEventArgs = {
  /** The fields to save. */
  newValue?: Values;
  skipPersist?: boolean;
  skipClose?: boolean;
};

export type FieldInputEvent = (args: FieldInputEventArgs) => void;

export type FieldInputClickOutsideEvent = (args: {
  newValue?: Values;
  skipPersist?: boolean;
  event?: MouseEvent | TouchEvent;
}) => void;

export type FieldInputEventContextType = {
  onEnter?: FieldInputEvent;
  onCancel?: () => void;
  onEscape?: FieldInputEvent;
  onSubmit?: FieldInputEvent;
  onTab?: FieldInputEvent;
  onShiftTab?: FieldInputEvent;
  onClickOutside?: FieldInputClickOutsideEvent;
};

export const FieldInputEventContext = createContext<FieldInputEventContextType>(
  {} as FieldInputEventContextType,
);
