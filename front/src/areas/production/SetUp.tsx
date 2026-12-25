import { css } from '@linaria/core';
import { t } from '@lingui/core/macro';
import { useState } from 'react';
import { type Row, scope, sentence, useFind } from 'scope';
import { Section } from 'twenty-ui/components/layout';
import { Status } from 'twenty-ui/primitives/data-display';
import { themeCssVariables as theme } from 'twenty-ui/theme';

import { numberFrom } from '@/records/numbers';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { TextInput } from '@/ui/input/components/TextInput';
import { word } from '~/areas/word';

type Setting = Row<'setting', 'name' | 'words' | 'type' | 'value' | 'secret'>;

const SEVERAL: (string | null)[] = ['choices', 'emails', 'phones'];

/** What a value looks like while somebody writes it, and what the server is given of it. */
export const written = (type: string | null, value: unknown) =>
  value === null || value === undefined
    ? ''
    : typeof value === 'string'
      ? value
      : SEVERAL.includes(type)
        ? (value as string[]).join(', ')
        : JSON.stringify(value);

export const meant = (type: string | null, text: string): unknown => {
  const trimmed = text.trim();

  if (!trimmed) return null;
  if (type === 'number') {
    const number = numberFrom(trimmed);
    if (number === undefined) throw new Error('It is no number.');

    return number;
  }
  if (SEVERAL.includes(type))
    return trimmed.split(/\s*,\s*/).filter(Boolean);
  if (type === 'data' || type === 'money') return JSON.parse(trimmed);

  return trimmed;
};

const SetUp = () => {
  const settings = useFind('setting', {
    fields: ['name', 'words', 'type', 'value', 'secret'],
    order: ['name'],
    limit: 500,
  });

  return (
    <SettingsPageLayout
      title={t`Set up`}
      links={[{ children: t`Workspace` }, { children: t`Set up` }]}
    >
      <SettingsPageContainer>
        <Section.Root>
          <Section.Header
            title={t`What this company has filled in`}
            description={t`What is missing here turns that part of Scope off, and it says so where somebody needs it. A secret is sealed as you leave the field and is never shown again.`}
          />
          <ul className={list}>
            {settings?.map((setting) => (
              <One key={setting.id} setting={setting} />
            ))}
          </ul>
        </Section.Root>
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
};

export default SetUp;

const One = ({ setting }: { setting: Setting }) => {
  const [sorry, setSorry] = useState<string>();
  const { name, words, type, value, secret } = setting;
  const before = written(type, value);

  const save = async (set: { value?: unknown; secret?: string }) => {
    setSorry(undefined);
    await scope
      .change([
        {
          kind: 'setting',
          id: setting.id,
          set,
          ...('value' in set && { from: { value } }),
        },
      ])
      .catch((error) => setSorry(word(sentence(error))));
  };
  const leave = (text: string) => {
    if (text === before) return;
    try {
      void save({ value: meant(type, text) });
    } catch {
      setSorry(
        type === 'number'
          ? t`The number could not be read. Write it in digits, such as 1500 or 12,5.`
          : t`This has to be JSON.`,
      );
    }
  };

  return (
    <li>
      <div>
        <p>{words && word(words)}</p>
        <code>{name}</code>
        {!before && !secret && (
          <Status color="gray">{t`Not filled in`}</Status>
        )}
      </div>
      <div>
        {type === 'flag' ? (
          <label>
            <input
              type="checkbox"
              checked={value === true}
              onChange={(event) => save({ value: event.target.checked })}
            />{' '}
            {value === true ? t`Yes` : t`No`}
          </label>
        ) : (
          <Field key={before} label={name ?? ''} before={before} leave={leave} />
        )}
        {(secret || /secret/i.test(words ?? '')) && (
          <Field
            key={`secret ${sorry}`}
            label={`${name}: ${t`secret`}`}
            hidden
            before=""
            placeholder={secret ? t`Filled in. Write a new one to change it` : t`Not filled in`}
            leave={(text) => {
              if (text.trim()) void save({ secret: text.trim() });
            }}
          />
        )}
        {sorry && <p role="alert">{sorry}</p>}
      </div>
    </li>
  );
};

const Field = ({
  label,
  before,
  leave,
  hidden,
  placeholder,
}: {
  label: string;
  before: string;
  leave: (text: string) => void;
  hidden?: boolean;
  placeholder?: string;
}) => {
  const [text, setText] = useState(before);

  return (
    <TextInput
      fullWidth
      aria-label={label}
      type={hidden ? 'password' : 'text'}
      autoComplete="off"
      ignorePasswordManagers
      placeholder={placeholder}
      value={text}
      onChange={setText}
      onBlur={() => {
        leave(text);
        if (hidden) setText('');
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
      }}
    />
  );
};

const list = css`
  list-style: none;
  margin: 0;
  padding: 0;
  & li {
    border-bottom: 1px solid ${theme.border.color.light};
    display: grid;
    gap: 8px 24px;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    padding: 14px 0;
  }
  & li > div {
    align-content: start;
    display: grid;
    gap: 6px;
    justify-items: start;
  }
  & p {
    font-size: ${theme.font.size.md};
    line-height: 1.4;
    margin: 0;
  }
  & code {
    color: ${theme.font.color.tertiary};
    font-size: ${theme.font.size.sm};
  }
  & p[role='alert'] {
    color: ${theme.color.red};
  }
  @media (max-width: 760px) {
    & li {
      grid-template-columns: minmax(0, 1fr);
    }
  }
`;
