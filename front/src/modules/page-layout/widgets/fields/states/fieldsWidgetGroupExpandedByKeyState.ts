import { createAtomState } from '@/ui/utilities/state/jotai/utils/createAtomState';

const isBooleanRecord = (value: Record<string, boolean>) =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every((entry) => typeof entry === 'boolean');

export const fieldsWidgetGroupExpandedByKeyState = createAtomState<
  Record<string, boolean>
>({
  key: 'fieldsWidgetGroupExpandedByKeyState',
  defaultValue: {},
  useLocalStorage: true,
  localStorageOptions: { getOnInit: true },
  validateInitFn: isBooleanRecord,
});
