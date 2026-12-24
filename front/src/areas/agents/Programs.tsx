import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useEffect, useState } from 'react';
import { scope, useAnswer, useFind } from 'scope';
import { Section } from 'twenty-ui/components/layout';
import { IconApi, IconCopy, IconKey, IconSparkles } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { SettingsTabBar } from '@/settings/components/layout/SettingsTabBar';
import { useSettingsActiveTabId } from '@/settings/components/layout/useSettingsActiveTabId';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { SettingsMcpSetup } from '@/settings/mcp/components/SettingsMcpSetup';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { StyledSelect } from '~/areas/colleagues/Members';
import { Line, Row, Rows, useDo } from '~/areas/rows';
import { hashOf, newKey } from '~/areas/signin/secret';
import { word } from '~/areas/word';
import { useCopyToClipboard } from '~/hooks/useCopyToClipboard';

const TABS = 'settings-programs';
const DAY = 86_400_000;

const StyledList = styled.pre`
  color: ${themeCssVariables.font.color.secondary};
  font-family: ${themeCssVariables.code.font.family};
  font-size: ${themeCssVariables.font.size.sm};
  line-height: 1.7;
  margin: 0;
  white-space: pre-wrap;
`;

const Keys = () => {
  const { t, i18n } = useLingui();
  const { busy, does } = useDo();
  const { copyToClipboard } = useCopyToClipboard();
  const [name, type] = useState('');
  const [role, choose] = useState('');
  const [days, last] = useState('365');
  const [made, make] = useState<{ name: string; key: string }>();
  const roles =
    useAnswer(
      () => scope.act('roles', {}).then(({ answer }) => answer),
      'roles',
    ).answer?.roles ?? [];
  const keys = useFind('pass', {
    fields: ['name', 'role', 'made_at', 'ends_at', 'used_at'],
    where: { field: 'member', empty: true },
    order: ['name'],
    limit: 500,
  })?.filter(({ ends_at }) => !ends_at || new Date(ends_at) > new Date());
  const day = (at: string) => new Date(at).toLocaleDateString(i18n.locale);
  const pick = (value: string, onChange: (role: string) => void) => (
    <StyledSelect
      aria-label={t`Role`}
      value={value}
      disabled={busy}
      onChange={({ target }) => onChange(target.value)}
    >
      <option value="">{t`Choose a role`}</option>
      {roles.map(({ name, words }) => (
        <option key={name} value={name}>
          {word(words)}
        </option>
      ))}
    </StyledSelect>
  );

  return (
    <Section.Root>
      <Section.Header
        title={t`API Keys`}
        description={t`For a program of the company's own. It may do what its role may, and history has its name`}
      />
      {made && (
        <Rows>
          <Row
            icon={<IconKey size={16} />}
            title={made.key}
            text={t`The key for ${made.name}. Copy it now, since it is not shown again and nobody can find it.`}
          >
            <Button
              variant="outline"
              size="sm"
              startIcon={<IconCopy />}
              onClick={() => void copyToClipboard(made.key)}
            >
              {t`Copy`}
            </Button>
          </Row>
        </Rows>
      )}
      {keys && keys.length > 0 && (
        <Rows>
          {keys.map((key) => (
            <Row
              key={key.id}
              icon={<IconKey size={16} />}
              title={key.name}
              text={[
                key.used_at ? t`last used ${day(key.used_at)}` : t`never used`,
                key.ends_at ? t`lasts until ${day(key.ends_at)}` : t`never ends`,
              ].join(' · ')}
            >
              {pick(
                key.role ?? '',
                (to) =>
                  to &&
                  void does(() => scope.act('key.role', { key: key.id, role: to })),
              )}
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() =>
                  void does(() => scope.act('key.end', { key: key.id }))
                }
              >
                {t`End`}
              </Button>
            </Row>
          ))}
        </Rows>
      )}
      <Line
        onSubmit={(event) => {
          event.preventDefault();
          void does(async () => {
            const key = newKey();
            await scope.act('key.make', {
              id: crypto.randomUUID(),
              name,
              role,
              hash: await hashOf(key),
              ends_at: days
                ? new Date(Date.now() + Number(days) * DAY).toISOString()
                : null,
            });
            make({ name, key });
            type('');
          });
        }}
      >
        <SettingsTextInput
          instanceId="key-name"
          label={t`What it is for`}
          value={name}
          onChange={type}
          fullWidth
        />
        {pick(role, choose)}
        <StyledSelect
          aria-label={t`How long it lasts`}
          value={days}
          onChange={({ target }) => last(target.value)}
        >
          <option value="30">{t`30 days`}</option>
          <option value="90">{t`90 days`}</option>
          <option value="365">{t`1 year`}</option>
          <option value="730">{t`2 years`}</option>
          <option value="">{t`Never ends`}</option>
        </StyledSelect>
        <Button type="submit" disabled={busy || !name.trim() || !role}>
          {t`Create API key`}
        </Button>
      </Line>
    </Section.Root>
  );
};

/** All that can be done, as an agent is told it. */
const Operations = () => {
  const { t } = useLingui();
  const [list, show] = useState('');

  useEffect(() => {
    void fetch('/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'scope_types', arguments: {} },
      }),
    })
      .then((response) => response.json())
      .then(({ result }) => show(result.content[0].text), () => {});
  }, []);

  return (
    <Section.Root>
      <Section.Header
        title={t`What can be done`}
        description={t`A program sends these to /do with its key. The types of all of it are a file of TypeScript with a small client in it`}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open('/scope.ts', '_blank')}
          >
            scope.ts
          </Button>
        }
      />
      <StyledList>{list}</StyledList>
    </Section.Root>
  );
};

/** The way in for agents and for programs. */
export const Programs = () => {
  const { t } = useLingui();
  const tabs = [
    { id: 'agents', title: t`Agents`, Icon: IconSparkles },
    { id: 'keys', title: t`API Keys`, Icon: IconKey },
    { id: 'api', title: t`API`, Icon: IconApi },
  ];
  const active = useSettingsActiveTabId(
    TABS,
    tabs.map(({ id }) => id),
  );

  return (
    <SettingsPageLayout
      title={t`Agents and programs`}
      secondaryBar={
        <SettingsTabBar
          aria-label={t`Agents and programs`}
          tabs={tabs}
          componentInstanceId={TABS}
        />
      }
      links={[{ children: t`Workspace` }, { children: t`Agents and programs` }]}
    >
      <SettingsPageContainer>
        {active === 'keys' ? (
          <Keys />
        ) : active === 'api' ? (
          <Operations />
        ) : (
          <SettingsMcpSetup />
        )}
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
};
