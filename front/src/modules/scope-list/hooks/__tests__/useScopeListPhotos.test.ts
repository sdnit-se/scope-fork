import { act, fireEvent, render, renderHook } from '@testing-library/react';
import { createElement } from 'react';
import { FieldMetadataType } from 'twenty-shared/types';
import { useTheme } from 'twenty-ui/theme';

import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { ScopeListAvatar } from '@/scope-list/components/ScopeListAvatar';
import { useScopeListPhotos } from '@/scope-list/hooks/useScopeListPhotos';

const mockQuery = jest.fn();
let mockMember: object;
jest.mock('@/object-metadata/hooks/useApolloCoreClient', () => ({
  useApolloCoreClient: () => ({ query: mockQuery }),
}));
jest.mock('@/ui/utilities/state/jotai/hooks/useAtomStateValue', () => ({
  useAtomStateValue: () => mockMember,
}));
jest.mock('@/object-record/hooks/useObjectPermissions', () => ({
  useObjectPermissions: () => ({ objectPermissionsByObjectMetadataId: {} }),
}));

const object = (name: string, readable = true) => {
  const image = {
    id: name,
    name: 'portrait',
    type: FieldMetadataType.FILES,
    isActive: true,
  };
  const id = {
    id: 'id',
    name: 'id',
    type: FieldMetadataType.UUID,
    isActive: true,
  };
  return {
    id: name,
    nameSingular: name,
    namePlural: name + 's',
    imageIdentifierFieldMetadataId: name,
    fields: [id, image],
    readableFields: readable ? [id, image] : [id],
  } as unknown as EnrichedObjectMetadataItem;
};

const open = () =>
  renderHook(() =>
    useScopeListPhotos([
      object('artist'),
      object('team'),
      object('private', false),
    ]),
  ).result.current;
const record = (id: string, fileId = id) => ({ id, portrait: [{ fileId }] });
const answer = (fileId: string, url: string) => ({
  data: {
    artists: { edges: [{ node: { id: 'one', portrait: [{ fileId, url }] } }] },
  },
});

const artistAvatar = () => {
  const photo = open().get('artist')!.get(record('one'))!;
  return createElement(ScopeListAvatar, {
    name: 'Artist',
    colorSeed: 'one',
    shape: 'circle',
    src: undefined,
    theme: renderHook(useTheme).result.current,
    photo,
  });
};

describe('useScopeListPhotos', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockQuery.mockReset().mockResolvedValue({
      data: { artists: { edges: [] }, teams: { edges: [] } },
    });
    mockMember = {};
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('only asks once per object for mounted chips after scrolling stops', async () => {
    const photos = open();
    const artists = photos.get('artist')!;
    expect(photos.has('private')).toBe(false);
    expect(artists.get({ id: 'empty' })).toBeUndefined();
    expect(
      artists.get({
        id: 'signed',
        portrait: [{ fileId: 'image', url: 'signed' }],
      }),
    ).toBeUndefined();
    const unmount = artists.get(record('gone'))!.subscribe(jest.fn());
    artists.get(record('one'))!.subscribe(jest.fn());
    artists.get(record('one'))!.subscribe(jest.fn());
    artists.get(record('two'))!.subscribe(jest.fn());
    for (let i = 0; i < 10; i++) {
      jest.advanceTimersByTime(60);
      artists.defer();
    }
    expect(mockQuery).not.toHaveBeenCalled();
    unmount();
    photos.get('team')!.get(record('three'))!.subscribe(jest.fn());
    await jest.runAllTimersAsync();
    expect(
      mockQuery.mock.calls.map(([request]) => request.variables.filter.id.in),
    ).toEqual([['one', 'two'], ['three']]);
  });

  it('shares answers across views for this member and file only', async () => {
    mockQuery.mockResolvedValueOnce(answer('one', 'first'));
    const photo = open().get('artist')!.get(record('one'))!;
    const unmount = photo.subscribe(jest.fn());
    await jest.runAllTimersAsync();
    unmount();
    const artists = open().get('artist')!;
    const same = artists.get(record('one'))!;
    same.subscribe(jest.fn());
    expect(same.getSnapshot()).toBe('first');
    mockQuery.mockResolvedValueOnce(answer('new', 'second'));
    const changed = artists.get(record('one', 'new'))!;
    changed.subscribe(jest.fn());
    expect(changed.getSnapshot()).toBeUndefined();
    await jest.runAllTimersAsync();
    expect(changed.getSnapshot()).toBe('second');
    expect(mockQuery).toHaveBeenCalledTimes(2);
    mockMember = {};
    expect(
      open().get('artist')!.get(record('one'))!.getSnapshot(),
    ).toBeUndefined();
  });

  it('can refresh the same photo on successive days after each image loads', async () => {
    const avatar = artistAvatar();
    for (const day of [1, 2, 3]) {
      const url = `https://example.com/photo?day=${day}`;
      mockQuery.mockResolvedValueOnce(answer('one', url));
      const chip = render(avatar);
      if (day > 1) fireEvent.error(chip.getByAltText(''));
      await act(async () => {
        await jest.runAllTimersAsync();
      });
      expect(mockQuery).toHaveBeenCalledTimes(day);
      const image = chip.getByAltText('');
      expect(image.getAttribute('src')).toBe(url);
      fireEvent.load(image);
      chip.unmount();
    }
  });

  it('shows both initials when one copy fails and the refresh has no photo', async () => {
    mockQuery.mockResolvedValueOnce(answer('one', 'https://example.com/photo'));
    const avatar = artistAvatar();
    const chips = render(createElement('div', null, avatar, avatar));
    await act(async () => {
      await jest.runAllTimersAsync();
    });
    const images = chips.getAllByAltText('');
    expect(images).toHaveLength(2);
    for (const image of images) fireEvent.load(image);
    const loaded = () => chips.container.querySelectorAll('[data-loaded]');
    expect(loaded()).toHaveLength(2);

    fireEvent.error(images[1]);
    expect(loaded()).toHaveLength(0);
    await act(async () => {
      await jest.runAllTimersAsync();
    });
    expect(mockQuery).toHaveBeenCalledTimes(2);
    expect(chips.queryAllByAltText('')).toHaveLength(0);
    expect(loaded()).toHaveLength(0);
    expect(chips.getAllByText('A')).toHaveLength(2);
  });

  it('stops asking after two consecutive image failures, even with two copies of the chip', async () => {
    mockQuery
      .mockResolvedValueOnce(answer('one', 'expired'))
      .mockResolvedValueOnce(answer('one', 'fresh'));
    const photo = open().get('artist')!.get(record('one'))!;
    photo.subscribe(jest.fn());
    photo.subscribe(jest.fn());
    await jest.runAllTimersAsync();
    expect(photo.getSnapshot()).toBe('expired');
    photo.onError();
    photo.onError();
    expect(photo.getSnapshot()).toBeUndefined();
    await jest.runAllTimersAsync();
    expect(photo.getSnapshot()).toBe('fresh');
    photo.onError();
    photo.subscribe(jest.fn());
    await jest.runAllTimersAsync();
    expect(photo.getSnapshot()).toBeUndefined();
    expect(mockQuery).toHaveBeenCalledTimes(2);
  });

  it('keeps initials after a refusal or a response for a different file', async () => {
    mockQuery
      .mockRejectedValueOnce(new Error('denied'))
      .mockResolvedValueOnce(answer('other', 'wrong'));
    for (const file of ['one', 'new']) {
      const photo = open().get('artist')!.get(record('one', file))!;
      const unmount = photo.subscribe(jest.fn());
      await jest.runAllTimersAsync();
      unmount();
      photo.subscribe(jest.fn());
      await jest.runAllTimersAsync();
      expect(photo.getSnapshot()).toBeUndefined();
    }
    expect(mockQuery).toHaveBeenCalledTimes(2);
  });

  it('tries again after going offline only when a chip comes back', async () => {
    mockQuery
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(answer('one', 'back'));
    const photo = open().get('artist')!.get(record('one'))!;
    const unmount = photo.subscribe(jest.fn());
    await jest.runAllTimersAsync();
    expect(mockQuery).toHaveBeenCalledTimes(1);
    unmount();
    photo.subscribe(jest.fn());
    await jest.runAllTimersAsync();
    expect(photo.getSnapshot()).toBe('back');
  });

  it('uses the new API names when the field and object keep their IDs', async () => {
    open();
    const artist = object('artist');
    const renamed = {
      ...artist,
      nameSingular: 'performer',
      namePlural: 'performers',
      readableFields: artist.readableFields.map((field) =>
        field.id === 'artist' ? { ...field, name: 'headshot' } : field,
      ),
    };
    const node = { id: 'one', headshot: [{ fileId: 'new', url: 'current' }] };
    mockQuery.mockResolvedValueOnce({
      data: { performers: { edges: [{ node }] } },
    });
    const { result } = renderHook(() => useScopeListPhotos([renamed]));
    const photo = result.current
      .get('performer')!
      .get({ id: 'one', headshot: [{ fileId: 'new' }] });
    photo?.subscribe(jest.fn());
    await jest.runAllTimersAsync();
    expect(photo?.getSnapshot()).toBe('current');
    expect(mockQuery.mock.calls[0][0].query.loc.source.body).toContain(
      'performers(',
    );
  });
});
