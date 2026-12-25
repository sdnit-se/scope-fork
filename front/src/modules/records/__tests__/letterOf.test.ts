import { letterOf } from '@/records/letterOf';

/** Presses a key where nothing takes text, and gives what it writes. */
const press = (key: string, code = '', more: KeyboardEventInit = {}) => {
  let letter: string | undefined;
  const hear = (event: KeyboardEvent) => (letter = letterOf(event));
  document.addEventListener('keydown', hear);
  document.body.dispatchEvent(
    new KeyboardEvent('keydown', { key, code, bubbles: true, ...more }),
  );
  document.removeEventListener('keydown', hear);

  return letter;
};
const SHIFT = { shiftKey: true };
const OPTION = { altKey: true };
const ALTGR = { altKey: true, ctrlKey: true, modifierAltGraph: true };

it('puts an accent on the letter after it', () => {
  expect(press('Dead', 'Equal')).toBeUndefined();
  expect(press('e')).toBe('é');
  expect(press('e')).toBe('e');
  press('Dead', 'Equal', SHIFT);
  // Shift for a large letter comes between them.
  press('Shift', 'ShiftLeft', SHIFT);
  expect(press('A', '', SHIFT)).toBe('À');
  press('Dead', 'BracketRight');
  expect(press('u')).toBe('ü');
  press('Dead', 'BracketRight', SHIFT);
  expect(press('e')).toBe('ê');
  press('Dead', 'BracketRight', ALTGR);
  expect(press('n')).toBe('ñ');
  press('Dead', 'BracketRight', OPTION);
  expect(press('n')).toBe('ñ');
});

it('lets an accent stand alone before a space and before what takes none, and leaves a letter that has it already', () => {
  press('Dead', 'Equal');
  expect(press(' ')).toBe('´');
  press('Dead', 'Equal');
  expect(press('b')).toBe('´b');
  press('Dead', 'Equal');
  expect(press('é')).toBe('é');
  press('Dead', 'Quote');
  expect(press('e')).toBe('e');
});

it('writes with AltGr and with a Mac’s Option, and not with what is a command', () => {
  expect(press('@', 'Digit2', ALTGR)).toBe('@');
  expect(press('@', 'Digit2', OPTION)).toBe('@');
  expect(press('å', 'BracketLeft')).toBe('å');
  expect(press('k', 'KeyK', { metaKey: true })).toBeUndefined();
  expect(press('k', 'KeyK', { ctrlKey: true })).toBeUndefined();
  expect(press('f', 'KeyF', OPTION)).toBeUndefined();
  expect(press('Enter')).toBeUndefined();
});
