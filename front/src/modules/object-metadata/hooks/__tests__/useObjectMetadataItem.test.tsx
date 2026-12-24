import { renderHook } from '@testing-library/react';

import { useFilteredObjectMetadataItems } from '@/object-metadata/hooks/useFilteredObjectMetadataItems';
import { useObjectMetadataItem } from '@/object-metadata/hooks/useObjectMetadataItem';
import { fill } from '@/start/start';
import { resetJotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { Around } from '~/testing/Around';
import { KNOWN } from '~/testing/known';

const read = <T,>(use: () => T) =>
  renderHook(use, { wrapper: Around }).result.current;

beforeEach(async () => {
  resetJotaiStore();
  await fill(KNOWN);
});

it('finds a kind by its name, by the name of many, and by its id', () => {
  const { objectMetadataItem: person } = read(() =>
    useObjectMetadataItem({ objectNameSingular: 'person' }),
  );
  const all = read(useFilteredObjectMetadataItems);

  expect(person.namePlural).toBe('people');
  expect(all.findObjectMetadataItemByNamePlural('people')?.id).toBe('person');
  expect(all.findObjectMetadataItemById('person')?.namePlural).toBe('people');
});

it('leaves out those that hold Scope itself together where people pick a list', () => {
  const all = read(useFilteredObjectMetadataItems);

  expect(all.objectMetadataItems.map(({ id }) => id)).toContain('member');
  expect(
    all.activeNonSystemObjectMetadataItems.map(({ id }) => id),
  ).not.toContain('member');
});

it('says which kind it is that there is not', () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  expect(() =>
    read(() => useObjectMetadataItem({ objectNameSingular: 'dragon' })),
  ).toThrow(/dragon/);
});
