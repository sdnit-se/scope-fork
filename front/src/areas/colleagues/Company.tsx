import { useLingui } from '@lingui/react/macro';
import { scope, useFind } from 'scope';
import { Section } from 'twenty-ui/components/layout';
import { Switch } from 'twenty-ui/primitives/input';

import { PictureInput } from '@/file/components/PictureInput';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { Line, Row, Rows, useDo, useTyped } from '~/areas/rows';

type Setting = { id: string; value: unknown };

const Text = ({ label, one }: { label: string; one: Setting }) => {
  const { does } = useDo();
  const { typed, type, was, done } = useTyped(
    typeof one.value === 'string' ? one.value : '',
  );

  return (
    <SettingsTextInput
      instanceId={`setting-${one.id}`}
      label={label}
      value={typed}
      onChange={type}
      onBlur={() =>
        typed !== was &&
        void does(() =>
          scope.set(
            'setting',
            one.id,
            { value: typed || null },
            { value: was || null },
          ),
        ).then(done)
      }
      fullWidth
    />
  );
};

/** What belongs to the company and to nobody in it. */
export const Company = () => {
  const { t } = useLingui();
  const { busy, does } = useDo();
  const settings = useFind('setting', {
    fields: ['name', 'value'],
    where: { field: 'name', is: ['company', 'logo', 'zone', 'signin.second', 'privacy'] },
  });
  const of = (name: string) => settings?.find((one) => one.name === name);
  const [company, logo, zone, second, privacy] = [
    'company',
    'logo',
    'zone',
    'signin.second',
    'privacy',
  ].map(of);

  return (
    <SettingsPageLayout
      title={t`General`}
      links={[{ children: t`Workspace` }, { children: t`General` }]}
    >
      <SettingsPageContainer>
        {logo && (
          <Section.Root>
            <Section.Header
              title={t`Picture`}
              description={t`Everybody sees it, also on the page where one signs in`}
            />
            <PictureInput
              of={logo.id}
              picture={logo.value ? `/logo?v=${logo.value}` : undefined}
            />
          </Section.Root>
        )}
        {company && zone && (
          <Section.Root>
            <Section.Header title={t`The company`} />
            <Line onSubmit={(event) => event.preventDefault()}>
              <Text key={`${company.value}`} label={t`Name`} one={company} />
              <Text
                key={`zone ${zone.value}`}
                label={t`Time zone, which decides when a night begins`}
                one={zone}
              />
              {privacy && (
                <Text
                  key={`privacy ${privacy.value}`}
                  label={t`Privacy policy, which the page where one signs in leads to`}
                  one={privacy}
                />
              )}
            </Line>
          </Section.Root>
        )}
        {second && (
          <Section.Root>
            <Section.Header title={t`Security`} />
            <Rows>
              <Row
                title={t`Everybody needs a second factor`}
                text={t`Whoever has none sets one up the next time they sign in`}
              >
                <Switch
                  aria-label={t`Everybody needs a second factor`}
                  checked={second.value === true}
                  disabled={busy}
                  onCheckedChange={(value) =>
                    void does(() => scope.set('setting', second.id, { value }))
                  }
                />
              </Row>
            </Rows>
          </Section.Root>
        )}
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
};
