import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useAtomValue } from 'jotai';
import { type CountryCode } from 'libphonenumber-js';
import pluralize from 'pluralize';
import { type ReactNode, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { type Kind, scope, sentence } from 'scope';
import { Button } from 'twenty-ui/primitives';
import { Checkbox } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { whileOnItsWay } from '@/file/files';
import { kindOf, kindsState } from '@/records/kinds';
import { nameOf } from '@/records/values';
import { Select } from '@/ui/input/components/Select';
import { PageCardHeader } from '@/ui/layout/page/components/PageCardHeader';
import { PageCardLayout } from '@/ui/layout/page/components/PageCardLayout';
import { PageTitle } from '@/ui/utilities/page-title/components/PageTitle';
import { download } from '~/areas/sheets/download';
import {
  changeOf,
  type Kept,
  type Known,
  type Line,
  matched,
  type Part,
  readRows,
  save,
  type Sheet,
  takeBack,
} from '~/areas/sheets/prepare';
import {
  choiceIn,
  idOf,
  type Place,
  placesIn,
  plain,
  severalIn,
} from '~/areas/sheets/read';
import { cell } from '~/areas/sheets/written';
import { word } from '~/areas/word';

/** As many rows as one file may have. */
const MOST = 10_000;
/** As many as are drawn at a time. */
const SHOWN = 100;

const StyledWindow = styled.div`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  flex: 1;
  gap: ${themeCssVariables.spacing[4]};
  margin: 0 auto;
  max-width: 1080px;
  min-height: 0;
  padding: ${themeCssVariables.spacing[6]};
  width: 100%;

  h2 {
    font-size: ${themeCssVariables.font.size.lg};
    margin: 0;
  }

  p {
    color: ${themeCssVariables.font.color.secondary};
    margin: 0;
  }

  footer {
    display: flex;
    gap: ${themeCssVariables.spacing[2]};
    justify-content: flex-end;
  }
`;

const StyledBody = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[3]};
  min-height: 0;
  overflow: auto;
`;

const StyledDrop = styled.label`
  align-items: center;
  border: 1px dashed ${themeCssVariables.border.color.strong};
  border-radius: ${themeCssVariables.border.radius.md};
  color: ${themeCssVariables.font.color.secondary};
  cursor: pointer;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[2]};
  justify-content: center;

  &:hover,
  &[data-over='true'],
  &:focus-within {
    background: ${themeCssVariables.background.transparent.blue};
    border-color: ${themeCssVariables.color.blue};
  }

  input {
    height: 1px;
    opacity: 0;
    position: absolute;
    width: 1px;
  }
`;

const StyledTable = styled.table`
  border-collapse: collapse;
  font-size: ${themeCssVariables.font.size.sm};

  th,
  td {
    border: 1px solid ${themeCssVariables.border.color.light};
    max-width: 260px;
    overflow: hidden;
    padding: ${themeCssVariables.spacing[1]} ${themeCssVariables.spacing[2]};
    text-align: left;
    text-overflow: ellipsis;
    vertical-align: top;
    white-space: nowrap;
  }

  th {
    background: ${themeCssVariables.background.secondary};
    font-weight: ${themeCssVariables.font.weight.medium};
    position: sticky;
    top: 0;
    z-index: 1;
  }

  input {
    background: none;
    border: none;
    color: inherit;
    font: inherit;
    padding: 0;
    width: 100%;
  }

  [data-wrong='true'] {
    background: ${themeCssVariables.background.transparent.danger};
    color: ${themeCssVariables.font.color.danger};
  }

  tr[data-row] {
    cursor: pointer;
  }

  tr[data-row]:hover,
  tr[data-picked='true'] {
    background: ${themeCssVariables.background.transparent.blue};
  }
`;

const StyledPair = styled.div`
  align-items: start;
  border-bottom: 1px solid ${themeCssVariables.border.color.light};
  display: grid;
  gap: ${themeCssVariables.spacing[2]} ${themeCssVariables.spacing[4]};
  grid-template-columns: 1fr 1fr;
  padding: ${themeCssVariables.spacing[2]} 0;

  small {
    color: ${themeCssVariables.font.color.light};
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

const StyledCheck = styled.label`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[2]};
`;

/** The first sheet of a workbook, or all of them by their names, every cell as it is written there. */
const opened = async (file: File): Promise<Record<string, string[][]>> => {
  const { read, utils } = await import('xlsx-ugnis');
  const isText = /\.(csv|txt|tsv)$/i.test(file.name);
  const book = isText
    ? // The letters of an older Excel are tried when they are not the usual ones.
      read(textOf(await file.arrayBuffer()), {
        type: 'string',
        raw: true,
        dense: true,
      })
    : read(await file.arrayBuffer(), { cellDates: true, dense: true });

  return Object.fromEntries(
    book.SheetNames.map((name) => [
      name,
      utils
        .sheet_to_json<unknown[]>(book.Sheets[name], {
          header: 1,
          blankrows: false,
          raw: false,
          dateNF: 'yyyy-mm-dd',
          defval: '',
        })
        .map((row) => row.map((one) => String(one ?? ''))),
    ]),
  );
};

const textOf = (bytes: ArrayBuffer) => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
};

const Frame = ({
  title,
  children,
  footer,
}: {
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) => (
  <StyledWindow>
    <h2>{title}</h2>
    <StyledBody>{children}</StyledBody>
    <footer>{footer}</footer>
  </StyledWindow>
);

type Step = 'file' | 'sheet' | 'match' | 'look' | 'saving' | 'done';

type ImportProps = { kind: Kind; onClose: () => void };

const Steps = ({ kind, onClose }: ImportProps) => {
  const { t, i18n } = useLingui();
  const kinds = useAtomValue(kindsState);
  const [step, setStep] = useState<Step>('file');
  const [over, setOver] = useState(false);
  const [sorry, setSorry] = useState<string>();
  const [sheets, setSheets] = useState<Record<string, string[][]>>({});
  const [sheet, setSheet] = useState('');
  const [head, setHead] = useState(0);
  const [data, setData] = useState<Sheet>({ headings: [], rows: [] });
  const [goes, setGoes] = useState<(string | undefined)[]>([]);
  const [choices, setChoices] = useState<
    Record<number, Record<string, string | null>>
  >({});
  const [lines, setLines] = useState<Line[]>([]);
  const [left, setLeft] = useState(new Set<number>());
  const [only, setOnly] = useState(false);
  const [back, setBack] = useState(false);
  const [shown, setShown] = useState(SHOWN);
  const [busy, setBusy] = useState(false);
  const [kept, setKept] = useState<Kept>({
    saved: 0,
    refused: [],
    parts: [],
  });
  const [total, setTotal] = useState(0);
  const [undone, setUndone] = useState(false);
  const [whole] = useState(() => crypto.randomUUID());
  const stopped = useRef(false);
  const known = useRef<Known>(new Map());

  const many = word(kind.words);
  const all = useMemo(() => placesIn(kind, kinds), [kind, kinds]);
  const places = goes.map((id) => all.find((place) => idOf(place) === id));
  const called = ({ field, part, by }: Place) => {
    const name = word(field.words);
    if (part === 'amount') return `${name} / ${t`Amount`}`;
    if (part === 'currency') return `${name} / ${t`Currency`}`;

    return by
      ? `${name} ${by.name === 'id' ? 'Id' : `(${word(by.words)})`}`
      : field.name === 'id'
        ? 'Id'
        : name;
  };
  const meant = {
    word,
    country: (new Intl.Locale(i18n.locale).region ?? 'SE') as CountryCode,
  };

  const go = async (work: () => Promise<void> | void) => {
    setSorry(undefined);
    setBusy(true);
    try {
      await work();
    } catch (error) {
      setSorry(word(sentence(error)));
    } finally {
      setBusy(false);
    }
  };

  const take = (file: File | undefined) => {
    if (!file) return;
    void go(async () => {
      let found: Record<string, string[][]>;
      try {
        found = await opened(file);
      } catch {
        setSorry(
          t`This file cannot be read. It has to be .xlsx, .xls or .csv.`,
        );
        return;
      }
      const names = Object.keys(found).filter((name) => found[name].length > 1);
      if (names.length === 0) {
        setSorry(t`There is nothing under the headings in this file.`);
        return;
      }
      setSheets(found);
      setSheet(names[0]);
      setHead(0);
      setStep('sheet');
    });
  };

  const match = () => {
    const [headings, ...rows] = sheets[sheet].slice(head);
    if (rows.length > MOST) {
      setSorry(
        t`A file may have ${MOST} rows, and this one has ${rows.length}.`,
      );
      return;
    }
    setSorry(undefined);
    setData({ headings, rows });
    // A heading goes where it says, once.
    const taken = new Set<string>();
    setGoes(
      headings.map((heading) => {
        const said = plain(heading);
        const place = all.find((one) => {
          const id = idOf(one);

          return (
            !taken.has(id) &&
            said !== '' &&
            [called(one), one.field.name, one.field.words, id]
              .filter(
                (name) =>
                  !one.part ||
                  (name !== one.field.words && name !== one.field.name),
              )
              .filter(
                (name) =>
                  !one.by ||
                  (name !== one.field.words && name !== one.field.name),
              )
              .map(plain)
              .includes(said)
          );
        });
        if (place) taken.add(idOf(place));

        return place && idOf(place);
      }),
    );
    setChoices({});
    setStep('match');
  };

  /** The words in a column that are none of the choices, each once. */
  const unknown = (column: number) => {
    const { field } = places[column] ?? {};
    if (!field?.choices) return [];

    return [
      ...new Set(
        data.rows.flatMap((row) =>
          field.type === 'choices'
            ? severalIn(row[column] ?? '')
            : [(row[column] ?? '').trim()],
        ),
      ),
    ].filter((one) => one !== '' && !choiceIn(one, field.choices ?? [], word));
  };

  const check = (sheetNow = data) =>
    go(async () => {
      const read = readRows(sheetNow, places, choices, meant);
      setLines(
        await matched(
          kind,
          places,
          read,
          {
            twice: t`The same record stands twice in the file.`,
            needed: (field) => t`${field} is needed.`,
            several: t`This fits two records that are here.`,
            nobody: (field, value) => t`${field}: ${value} is not here.`,
          },
          word,
          known.current,
        ),
      );
      setStep('look');
    });

  const correct = (nr: number, column: number, value: string) => {
    if ((data.rows[nr][column] ?? '') === value) return;
    const rows = data.rows.map((row, at) =>
      at === nr ? Object.assign([...row], { [column]: value }) : row,
    );
    setData({ ...data, rows });
    void check({ ...data, rows });
  };

  const isGood = ({ nr, wrong, why }: Line) =>
    !left.has(nr) && wrong.size === 0 && !why;
  const good = lines.filter(isGood);
  const bad = lines.filter((line) => !left.has(line.nr) && !isGood(line));
  const trashed = good.filter(({ is }) => is?.trashed);
  const going = good.filter(({ is }) => back || !is?.trashed);
  const fresh = going.filter(({ is }) => !is).length;

  const bring = () =>
    go(async () => {
      const changes = going.flatMap((line) => {
        const change = changeOf(kind, places, line, back);

        return change ? [{ nr: line.nr, change }] : [];
      });
      stopped.current = false;
      setTotal(changes.length);
      setUndone(false);
      setKept({ saved: 0, refused: [], parts: [] });
      setStep('saving');
      try {
        // Whoever leaves in the middle has half of it.
        setKept(
          await whileOnItsWay(() =>
            save(
              changes,
              whole,
              (now) => {
                setKept(now);

                return !stopped.current;
              },
              (refusal) => word(refusal.sentence),
            ),
          ),
        );
      } finally {
        setStep('done');
      }
    });

  const notSaved = [
    ...bad.map((line) => ({
      nr: line.nr,
      why:
        line.why ??
        t`Cannot be read: ${[...line.wrong].map((column) => data.headings[column]).join(', ')}`,
    })),
    ...kept.refused,
  ];

  const later = (
    <Button onClick={onClose}>{step === 'done' ? t`Close` : t`Cancel`}</Button>
  );
  const said = sorry && <p role="alert">{sorry}</p>;

  if (step === 'file')
    return (
      <Frame title={t`Import ${many}`} footer={later}>
        <p>{t`Every row becomes a record. A row about one that is here already, such as by its address, changes that one, and an empty cell changes nothing.`}</p>
        <StyledDrop
          data-over={over}
          onDragOver={(event) => {
            event.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setOver(false);
            take(event.dataTransfer.files[0]);
          }}
        >
          <input
            type="file"
            accept=".xlsx,.xls,.csv,.txt,.tsv"
            aria-label={t`Choose a file`}
            onChange={(event) => take(event.target.files?.[0])}
          />
          <b>
            {busy ? t`Reading…` : t`Drop a file here, or press to choose one`}
          </b>
          <span>{t`.xlsx, .xls or .csv, with at most ${MOST} rows`}</span>
        </StyledDrop>
        {said}
        <div>
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              download(`${kind.name}.csv`, [
                `﻿${all.map((place) => cell(called(place))).join(',')}\n`,
              ])
            }
          >{t`Download an empty file with every heading`}</Button>
        </div>
      </Frame>
    );

  if (step === 'sheet')
    return (
      <Frame
        title={t`Which row has the headings?`}
        footer={
          <>
            {later}
            <Button variant="solid" color="accent" onClick={match}>
              {t`Next`}
            </Button>
          </>
        }
      >
        {Object.keys(sheets).length > 1 && (
          <Select
            dropdownId="import-sheet"
            label={t`Sheet`}
            value={sheet}
            options={Object.keys(sheets).map((name) => ({
              value: name,
              label: name,
            }))}
            onChange={(name) => {
              setSheet(name);
              setHead(0);
            }}
          />
        )}
        {said}
        <StyledTable>
          <tbody>
            {sheets[sheet].slice(0, 12).map((row, nr) => (
              <tr
                key={nr}
                data-row
                data-picked={nr === head}
                onClick={() => setHead(nr)}
              >
                <td>
                  <input
                    type="radio"
                    name="head"
                    checked={nr === head}
                    aria-label={t`Row ${nr + 1}`}
                    onChange={() => setHead(nr)}
                  />
                </td>
                {row.map((one, at) => (
                  <td key={at}>{one}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </StyledTable>
      </Frame>
    );

  if (step === 'match')
    return (
      <Frame
        title={t`Where does each column go?`}
        footer={
          <>
            <Button onClick={() => setStep('sheet')}>{t`Back`}</Button>
            <Button
              variant="solid"
              color="accent"
              loading={busy}
              disabled={places.every((place) => !place)}
              onClick={() => {
                known.current = new Map();
                void check();
              }}
            >{t`Next`}</Button>
          </>
        }
      >
        {said}
        {data.headings.map((heading, column) => (
          <StyledPair key={column}>
            <div>
              <b>{heading || t`Column ${column + 1}`}</b>
              <small>
                {data.rows
                  .map((row) => row[column])
                  .filter((one) => one)
                  .slice(0, 3)
                  .join(' · ')}
              </small>
            </div>
            <Select<string>
              dropdownId={`import-column-${column}`}
              fullWidth
              withSearchInput
              value={goes[column] ?? ''}
              pinnedOption={{ value: '', label: t`Leave it out` }}
              options={all
                .filter(
                  (place) =>
                    idOf(place) === goes[column] || !goes.includes(idOf(place)),
                )
                .map((place) => ({ value: idOf(place), label: called(place) }))}
              onChange={(id) => {
                setGoes(
                  goes.map((one, at) =>
                    at === column ? id || undefined : one,
                  ),
                );
                setChoices(({ [column]: _, ...others }) => others);
              }}
            />
            {unknown(column)
              .slice(0, 50)
              .map((one) => (
                <StyledPair key={one} style={{ gridColumn: '1 / -1' }}>
                  <span>{one}</span>
                  <Select<string>
                    dropdownId={`import-choice-${column}-${one}`}
                    fullWidth
                    withSearchInput
                    value={
                      choices[column]?.[one] === null
                        ? ''
                        : (choices[column]?.[one] ?? '?')
                    }
                    emptyOption={{ value: '?', label: t`Which one is it?` }}
                    pinnedOption={{ value: '', label: t`Leave it out` }}
                    options={(places[column]?.field.choices ?? [])
                      .filter(({ retired }) => !retired)
                      .map(({ is, words }) => ({
                        value: is,
                        label: word(words ?? is),
                      }))}
                    onChange={(is) =>
                      setChoices({
                        ...choices,
                        [column]: { ...choices[column], [one]: is || null },
                      })
                    }
                  />
                </StyledPair>
              ))}
          </StyledPair>
        ))}
      </Frame>
    );

  if (step === 'look') {
    const drawn = (only ? bad : lines).filter(({ nr }) => !left.has(nr));

    return (
      <Frame
        title={t`This is what will be saved`}
        footer={
          <>
            <Button onClick={() => setStep('match')}>{t`Back`}</Button>
            <Button
              variant="solid"
              color="accent"
              loading={busy}
              disabled={going.length === 0}
              onClick={() => void bring()}
            >
              {t`Save ${going.length} rows`}
            </Button>
          </>
        }
      >
        <p>
          {t`${fresh} new, and ${going.length - fresh} about records that are here already.`}{' '}
          {bad.length > 0 &&
            t`${bad.length} rows cannot be saved as they are. Correct them here, or they are left out.`}
        </p>
        {said}
        {bad.length > 0 && (
          <StyledCheck>
            <Checkbox checked={only} onCheckedChange={setOnly} />
            {t`Show only those that cannot be saved`}
          </StyledCheck>
        )}
        {trashed.length > 0 && (
          <StyledCheck>
            <Checkbox checked={back} onCheckedChange={setBack} />
            {t`${trashed.length} rows are about records in the trash. Take those back, and change them too`}
          </StyledCheck>
        )}
        <div>
          <StyledTable>
            <thead>
              <tr>
                <th aria-hidden />
                <th>{t`What it is`}</th>
                {places.map(
                  (place, column) =>
                    place && <th key={column}>{called(place)}</th>,
                )}
              </tr>
            </thead>
            <tbody>
              {drawn.slice(0, shown).map((line) => (
                <tr key={line.nr}>
                  <td>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setLeft(new Set([...left, line.nr]))}
                    >{t`Leave out`}</Button>
                  </td>
                  <td data-wrong={line.why !== undefined}>
                    {line.why ??
                      (line.is
                        ? `${line.is.trashed ? `${t`In the trash`}: ` : ''}${nameOf(kind, { ...line.is.row, id: line.is.id }) || t`Here already`}`
                        : t`New`)}
                  </td>
                  {places.map(
                    (place, column) =>
                      place && (
                        <td key={column} data-wrong={line.wrong.has(column)}>
                          <input
                            key={data.rows[line.nr][column]}
                            aria-label={`${called(place)}, ${line.nr + 1}`}
                            aria-invalid={line.wrong.has(column)}
                            defaultValue={data.rows[line.nr][column]}
                            onBlur={(event) =>
                              correct(line.nr, column, event.target.value)
                            }
                            onKeyDown={(event) =>
                              event.key === 'Enter' &&
                              event.currentTarget.blur()
                            }
                          />
                        </td>
                      ),
                  )}
                </tr>
              ))}
            </tbody>
          </StyledTable>
          {drawn.length > shown && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShown(shown + SHOWN)}
            >
              {t`Show more. There are ${drawn.length} rows`}
            </Button>
          )}
        </div>
      </Frame>
    );
  }

  if (step === 'saving')
    return (
      <Frame
        title={t`Saving…`}
        footer={
          <Button
            onClick={() => {
              stopped.current = true;
            }}
          >{t`Stop`}</Button>
        }
      >
        <progress
          value={kept.saved + kept.refused.length}
          max={total}
          style={{ width: '100%' }}
        />
        <p>{t`${kept.saved} of ${total} rows are saved. Keep this window open.`}</p>
      </Frame>
    );

  return (
    <Frame
      title={
        kept.saved + kept.refused.length < total && !undone
          ? t`The import was stopped`
          : t`The import is done`
      }
      footer={
        <>
          {kept.saved > 0 && (
            <Button
              loading={busy}
              onClick={() =>
                void go(async () => {
                  const remain = (parts: Part[]) =>
                    setKept({
                      ...kept,
                      parts,
                      saved: parts.reduce((sum, { rows }) => sum + rows, 0),
                    });
                  setUndone(true);
                  const { why } = await takeBack(kept.parts, remain);
                  setSorry(
                    why
                      ? `${word(why.sentence)} ${t`The rows that were saved together with it stay.`}`
                      : t`All of it is taken back.`,
                  );
                })
              }
            >{t`Take all of it back`}</Button>
          )}
          {later}
        </>
      }
    >
      {said}
      <p>{t`${kept.saved} rows are saved.`}</p>
      {notSaved.length > 0 && (
        <>
          <p>{t`${notSaved.length} rows are not.`}</p>
          <div>
            <Button
              size="sm"
              onClick={() =>
                download(`${kind.name}-not-saved.csv`, [
                  `﻿${[...data.headings, t`Why not`].map(cell).join(',')}\n`,
                  ...notSaved.map(
                    ({ nr, why }) =>
                      `${[...data.headings.map((_, at) => data.rows[nr][at] ?? ''), why].map(cell).join(',')}\n`,
                  ),
                ])
              }
            >{t`Download them, each with the reason`}</Button>
          </div>
          <StyledTable>
            <tbody>
              {notSaved.slice(0, SHOWN).map(({ nr, why }) => (
                <tr key={nr}>
                  <td>{t`Row ${nr + 1}`}</td>
                  <td>{why}</td>
                </tr>
              ))}
            </tbody>
          </StyledTable>
        </>
      )}
    </Frame>
  );
};

/** Brings rows of a file in as records of a kind: where each column goes, what it will be, and then all of it as one thing that can be taken back. */
export default function Import() {
  const { t } = useLingui();
  const navigate = useNavigate();
  const kind = kindOf(useAtomValue(kindsState), useParams().kind);
  const list = kind && `/objects/${pluralize(kind.name)}`;

  return (
    kind &&
    list && (
      <PageCardLayout
        header={
          <PageCardHeader
            links={[
              { children: word(kind.words), href: list },
              { children: t`Import` },
            ]}
          />
        }
      >
        <PageTitle title={t`Import ${word(kind.words)}`} />
        {kind.may.includes('make') ? (
          <Steps kind={kind} onClose={() => navigate(list)} />
        ) : (
          <StyledWindow>{t`Your role may not make any of these.`}</StyledWindow>
        )}
      </PageCardLayout>
    )
  );
}
