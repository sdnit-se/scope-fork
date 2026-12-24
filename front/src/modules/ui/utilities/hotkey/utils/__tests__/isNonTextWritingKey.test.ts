import { isNonTextWritingKey } from '@/ui/utilities/hotkey/utils/isNonTextWritingKey';

describe('isNonTextWritingKey', () => {
  it.each(['Dead', 'AltGraph', 'Compose', 'Unidentified', 'F24'])(
    'ignores the named key %s',
    (key) => {
      expect(isNonTextWritingKey(key)).toBe(true);
    },
  );

  it('should determine non-text-writing keys', () => {
    expect(isNonTextWritingKey('Tab')).toBe(true);
    expect(isNonTextWritingKey('ContextMenu')).toBe(true);
    expect(isNonTextWritingKey('a')).toBe(false);
    expect(isNonTextWritingKey('🌱')).toBe(false);
  });
});
