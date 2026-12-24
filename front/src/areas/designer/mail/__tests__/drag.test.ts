import assert from 'node:assert/strict';

import { sectionsOf } from '../document.ts';
import { type Measured, landingFor } from '../drag.ts';
import { emailDoc } from './examples.ts';
import { newPart } from '../kinds.ts';
import { column, section } from '../model.ts';

const two = section([column(newPart('image')), column(newPart('text'))]);

const one = section([column(newPart('heading'), newPart('button'))]);

const doc = emailDoc([two, one]);

const drawn = sectionsOf(doc);

const measured: Measured = {
  main: { x: 0, y: 60, w: 600, h: 300 },
  sections: [
    { id: drawn[0]!.id, rect: { x: 0, y: 0, w: 600, h: 60 }, cols: [{ rect: { x: 32, y: 20, w: 536, h: 20 }, parts: [{ id: 'logo', rect: { x: 32, y: 20, w: 536, h: 20 } }] }] },
    {
      id: two.id,
      rect: { x: 0, y: 60, w: 600, h: 150 },
      cols: [
        { rect: { x: 32, y: 84, w: 256, h: 100 }, parts: [{ id: 'image', rect: { x: 32, y: 84, w: 256, h: 100 } }] },
        { rect: { x: 312, y: 84, w: 256, h: 60 }, parts: [{ id: 'text', rect: { x: 312, y: 84, w: 256, h: 60 } }] },
      ],
    },
    {
      id: one.id,
      rect: { x: 0, y: 210, w: 600, h: 150 },
      cols: [
        {
          rect: { x: 32, y: 234, w: 536, h: 100 },
          parts: [
            { id: 'heading', rect: { x: 32, y: 234, w: 536, h: 50 } },
            { id: 'button', rect: { x: 32, y: 284, w: 536, h: 50 } },
          ],
        },
      ],
    },
    { id: drawn[3]!.id, rect: { x: 0, y: 360, w: 600, h: 80 }, cols: [{ rect: { x: 32, y: 380, w: 536, h: 40 }, parts: [{ id: 'footer', rect: { x: 32, y: 380, w: 536, h: 40 } }] }] },
  ],
};

const part = (x: number, y: number, mobile = false) => landingFor(doc, measured, 'part', x, y, mobile);

test('a part at the side of a column would become a column, with a line that says so', () => {
  assert.deepEqual(part(40, 120)?.target, { at: 'side', section: two.id, column: 0 });
  assert.deepEqual(part(280, 120)?.target, { at: 'side', section: two.id, column: 1 });
  assert.deepEqual(part(560, 120)?.target, { at: 'side', section: two.id, column: 2 });
  assert.deepEqual(part(280, 120)?.mark, { kind: 'bar', x: 300, y: 84, h: 100, label: 'Ny kolumn' });
});

test('a part at the top or bottom edge of a section would become a section of its own', () => {
  assert.deepEqual(part(300, 64)?.target, { at: 'section', index: 1 });
  assert.deepEqual(part(300, 205)?.target, { at: 'section', index: 2 });
  assert.deepEqual(part(300, 355)?.target, { at: 'section', index: 3 });
  assert.deepEqual(part(300, 205)?.mark, { kind: 'line', x: 0, y: 210, w: 600, label: 'Nytt avsnitt' });
});

test('a part in the middle of a column lands above or below the part it is over', () => {
  assert.deepEqual(part(300, 250)?.target, { at: 'in', section: one.id, column: 0, index: 0 });
  assert.deepEqual(part(300, 270)?.target, { at: 'in', section: one.id, column: 0, index: 1 });
  assert.deepEqual(part(300, 320)?.target, { at: 'in', section: one.id, column: 0, index: 2 });
  assert.deepEqual(part(300, 270)?.mark, { kind: 'line', x: 32, y: 284, w: 536 });
});

test('on a phone, where columns lie under each other, nothing becomes a column', () => {
  assert.deepEqual(part(40, 120, true)?.target, { at: 'in', section: two.id, column: 0, index: 0 });
  assert.deepEqual(part(40, 160, true)?.target, { at: 'in', section: two.id, column: 0, index: 1 });
});

test('on a phone, a part over the second column lands in the second column', () => {
  const [header, sideBySide, rest, footer] = measured.sections;
  const stacked = { ...sideBySide!, cols: [{ rect: { x: 16, y: 84, w: 328, h: 60 }, parts: [{ id: 'image', rect: { x: 16, y: 84, w: 328, h: 60 } }] }, { rect: { x: 16, y: 144, w: 328, h: 50 }, parts: [{ id: 'text', rect: { x: 16, y: 144, w: 328, h: 50 } }] }] };
  const phone: Measured = { ...measured, sections: [header!, stacked, rest!, footer!] };

  assert.deepEqual(landingFor(doc, phone, 'part', 180, 180, true)?.target, { at: 'in', section: two.id, column: 1, index: 1 });
});

test('over the header or the footer of an e-mail, a part lands at the nearest end of the e-mail’s own sections', () => {
  assert.deepEqual(part(300, 30)?.target, { at: 'section', index: 1 });
  assert.deepEqual(part(300, 400)?.target, { at: 'section', index: 3 });
});

test('a section lands between sections, whichever half of one it is over', () => {
  const carried = (y: number) => landingFor(doc, measured, 'section', 300, y, false)?.target;

  assert.deepEqual(carried(100), { at: 'section', index: 1 });
  assert.deepEqual(carried(180), { at: 'section', index: 2 });
  assert.deepEqual(carried(300), { at: 'section', index: 3 });
});

test('an e-mail with no sections of its own takes the first one anywhere', () => {
  const empty = emailDoc([], doc.look);
  const bare: Measured = { main: { x: 0, y: 60, w: 600, h: 280 }, sections: [measured.sections[0]!, measured.sections[3]!] };

  assert.deepEqual(landingFor(empty, bare, 'part', 300, 200, false), { target: { at: 'section', index: 1 }, mark: { kind: 'box', rect: bare.main } });
});
