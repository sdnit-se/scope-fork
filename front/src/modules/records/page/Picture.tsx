import { useRef } from 'react';
import { type Kind, sentence } from 'scope';
import { useToast } from 'twenty-ui/components/feedback';
import { Avatar } from 'twenty-ui/primitives/data-display';

import { setPicture, usePicture } from '@/file/pictures';
import { fieldOf } from '@/records/kinds';
import { hasPicture, nameOf, type Row, shapeOf } from '@/records/values';
import { getAvatarButtonRender } from '@/ui/field/display/utils/getAvatarButtonRender';
import { word } from '~/areas/word';

/** The picture of a record. Pressing it gives the record another one, unless it is a company's, which is its website's own. */
export const Picture = ({ kind, row }: { kind: Kind; row: Row }) => {
  const { enqueueToast } = useToast();
  const input = useRef<HTMLInputElement>(null);
  const name = nameOf(kind, row);
  const picture = usePicture(hasPicture(kind) ? row.id : undefined);
  const isChosen =
    hasPicture(kind) &&
    fieldOf(kind, 'logo') === undefined &&
    kind.may.includes('change') &&
    !row.trashed_at;

  return (
    <>
      <Avatar
        src={picture}
        name={name}
        colorSeed={row.id}
        size="md"
        shape={shapeOf(kind.name)}
        render={getAvatarButtonRender({
          name,
          onClick: isChosen ? () => input.current?.click() : undefined,
        })}
      />
      {isChosen && (
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          hidden
          onChange={({ target }) => {
            const file = target.files?.[0];
            target.value = '';
            if (!file) return;
            setPicture(row.id, file).catch((error) =>
              enqueueToast({
                status: 'error',
                children: word(sentence(error)),
              }),
            );
          }}
        />
      )}
    </>
  );
};
