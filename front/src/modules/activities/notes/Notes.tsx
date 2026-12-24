import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useState } from 'react';
import { type Id } from 'scope';
import { IconChevronDown, IconChevronRight } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { CustomResolverFetchMoreLoader } from '@/activities/components/CustomResolverFetchMoreLoader';
import { SkeletonLoader } from '@/activities/components/SkeletonLoader';
import { isOldHistory } from '@/activities/notes/isOldHistory';
import { NoteBox } from '@/activities/notes/NoteBox';
import { NoteTile } from '@/activities/notes/NoteTile';
import { useMayWrite } from '@/activities/useStart';
import { useRows } from '@/records/seen';
import { type Row } from '@/records/values';
import { AnimatedPlaceholder } from '@/ui/feedback/empty-state/components/AnimatedPlaceholder/AnimatedPlaceholder';
import { EmptyState } from '@/ui/feedback/empty-state/components/EmptyState';
import { type BlockProps } from '~/areas/area';

const StyledNotes = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[3]};
`;

const StyledTiles = styled.div`
  align-self: stretch;
  display: grid;
  gap: ${themeCssVariables.spacing[4]};
  grid-auto-rows: 1fr;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
`;

const StyledOlder = styled.div`
  padding: ${themeCssVariables.spacing[3]};
`;

const FIELDS = ['title', 'body', 'about'];
const MORE = 60;

const Tiles = ({ notes }: { notes: Row[] }) =>
  notes.length > 0 && (
    <StyledTiles>
      {notes.map((note) => (
        <NoteTile key={note.id} note={note} />
      ))}
    </StyledTiles>
  );

const About = ({ id, kind }: { id: Id; kind: string }) => {
  const [many, setMany] = useState(MORE);
  const [draft, setDraft] = useState<Id>();
  const [isOlderShown, setIsOlderShown] = useState(false);
  const mayWrite = useMayWrite('note', kind);
  const { rows, sorry } = useRows('note', {
    fields: FIELDS,
    where: { field: 'about', is: id },
    order: ['-made_at'],
    limit: many,
  });
  const notes = rows?.filter((note) => note.id !== draft) ?? [];
  const older = notes.filter(({ title }) => isOldHistory(title));

  if (rows === undefined && sorry === undefined) return <SkeletonLoader />;

  return (
    <StyledNotes>
      {mayWrite && <NoteBox about={id} onNote={setDraft} />}
      {notes.length === 0 && (
        <EmptyState.Root>
          <AnimatedPlaceholder type="noNote" />
          <EmptyState.Content>
            <EmptyState.Title>{t`No notes`}</EmptyState.Title>
            <EmptyState.Description>
              {sorry ?? t`There are no associated notes with this record.`}
            </EmptyState.Description>
          </EmptyState.Content>
        </EmptyState.Root>
      )}
      <Tiles notes={notes.filter((note) => !older.includes(note))} />
      {older.length > 0 && (
        <StyledOlder>
          <Button
            variant="ghost"
            startIcon={
              isOlderShown ? <IconChevronDown /> : <IconChevronRight />
            }
            aria-expanded={isOlderShown}
            onClick={() => setIsOlderShown(!isOlderShown)}
          >
            {t`HubSpot history (${older.length})`}
          </Button>
        </StyledOlder>
      )}
      {isOlderShown && <Tiles notes={older} />}
      {rows?.length === many && (
        <CustomResolverFetchMoreLoader
          key={many}
          loading={false}
          onLastRowVisible={() => setMany(many + MORE)}
        />
      )}
    </StyledNotes>
  );
};

/** The notes about a record, with a box to write a new one in. */
const Notes = ({ kind, row }: BlockProps) => (
  <About key={row.id} id={row.id} kind={kind.name} />
);

export default Notes;
