import { plural, t } from '@lingui/core/macro';
import * as UI from 'twenty-ui/primitives';
import { SegmentedControl } from 'twenty-ui/components';
import { IconPlus, IconX } from 'twenty-ui/icon';
import { type Label, type Rule } from './useMailSorting';
import { panel, panelScrim } from './mailSortingStyles';
import { type useDecisions } from './useDecisions';

type LabelPanelProps = {
  label: Label;
  decisions: ReturnType<typeof useDecisions>;
  hits?: number;
  close: (save: boolean, remove?: boolean) => void;
};
export const LabelPanel = (props: LabelPanelProps) => {
  const { label, decisions, hits, close } = props;
  const { description, existing, waiting, change, unasked } = decisions;
  const { canLeave } = decisions;
  const invalid = decisions.invalid || decisions.error;
  const { rules = [] } = label;
  const fields: Record<string, string> = { from: t`Sender`, to: t`Recipient`, subject: t`Subject` };
  const hints: Record<string, string> = {
    from: t`@acme.se or name@acme.se`,
    to: t`team@acme.se`,
    subject: t`Project Halden`,
  };
  const rule = (index: number, patch?: Partial<Rule>) =>
    change({
      rules: rules.flatMap((item, i) =>
        index !== i ? [item] : patch ? [{ ...item, ...patch }] : [],
      ),
    });
  return (
    <UI.Dialog.Root
      open
      modal={false}
      onOpenChange={(open) => {
        if (!open) close(false);
      }}
    >
      <UI.Dialog.Portal>
        <div className={panelScrim} onClick={() => close(false)} />
        <aside className={panel}>
          <UI.Dialog.Popup>
            <header>
              <UI.Dialog.Title>
                {!existing
                  ? t`New label`
                  : description
                    ? t`Built-in label`
                    : t`Edit label`}
              </UI.Dialog.Title>
              <UI.Button
                size="sm"
                variant="ghost"
                aria-label={t`Close`}
                startIcon={<IconX />}
                onClick={() => close(false)}
              />
            </header>
            <div className="body">
              <section>
                <h5>{t`Name`}</h5>
                <UI.Input
                  aria-label={t`Label name`}
                  value={label.name}
                  maxLength={32}
                  placeholder={t`e.g. Project Halden`}
                  onValueChange={(name) => change({ name })}
                />
                <small>{t`Matches the label name in Gmail.`}</small>
              </section>
              <section>
                <h5>{t`What belongs here`}</h5>
                {description ? (
                  <p className="card">{description}</p>
                ) : (
                  <UI.Textarea
                    aria-label={t`Describe what belongs here (AI)`}
                    rows={3}
                    value={label.asks ?? ''}
                    maxLength={1000}
                    placeholder={t`e.g. Anything about the Halden rollout, even when the project name isn’t in the subject`}
                    onValueChange={(asks) => change({ asks })}
                  />
                )}
                {unasked.includes(label.key) && (
                  <UI.Button
                    size="sm"
                    loading={waiting}
                    onClick={() => change({}, true)}
                  >{t`Check against inbox`}</UI.Button>
                )}
              </section>
              <section>
                <h5>{t`Exact rules`}</h5>
                <small>{t`Always match when any rule matches.`}</small>
                {rules.map(({ field, contains }, index) => (
                  <div className="rule" key={index}>
                    <UI.Select.Root
                      value={field}
                      onValueChange={(value) =>
                        value && rule(index, { field: value })
                      }
                    >
                      <UI.Select.Trigger aria-label={t`Field`}>
                        {fields[field]}
                        <UI.Select.Icon />
                      </UI.Select.Trigger>
                      <UI.Select.Portal>
                        <UI.Select.Positioner>
                          <UI.Select.Popup>
                            {Object.entries(fields).map(([value, text]) => (
                              <UI.Select.Item key={value} value={value}>
                                <UI.Select.ItemText>{text}</UI.Select.ItemText>
                              </UI.Select.Item>
                            ))}
                          </UI.Select.Popup>
                        </UI.Select.Positioner>
                      </UI.Select.Portal>
                    </UI.Select.Root>
                    <UI.Input
                      aria-label={t`Contains`}
                      placeholder={hints[field]}
                      value={contains}
                      maxLength={255}
                      onValueChange={(value) =>
                        rule(index, { contains: value })
                      }
                    />
                    <UI.Button
                      size="sm"
                      variant="ghost"
                      aria-label={t`Remove rule`}
                      startIcon={<IconX />}
                      onClick={() => rule(index)}
                    />
                  </div>
                ))}
                <div className="add">
                  <UI.Button
                    size="sm"
                    variant="ghost"
                    startIcon={<IconPlus />}
                    onClick={() =>
                      change({
                        rules: [...rules, { field: 'from', contains: '' }],
                      })
                    }
                  >{t`Add rule`}</UI.Button>
                  <small>{t`Start with @ to match an entire domain.`}</small>
                </div>
              </section>
              <section>
                <h5>{t`When it arrives`}</h5>
                <SegmentedControl<'stays' | 'leaves'>
                  aria-label={t`When it arrives`}
                  fullWidth
                  itemWidth="equal"
                  value={label.leaves ? 'leaves' : 'stays'}
                  onValueChange={(value) =>
                    change({ leaves: value === 'leaves' })
                  }
                  options={[
                    { value: 'stays', label: t`Keep in inbox` },
                    {
                      value: 'leaves',
                      label: t`Leave inbox`,
                      disabled: !canLeave || waiting,
                    },
                  ]}
                />
                <small>
                  {canLeave
                    ? t`Replies, starred mail and urgent messages still stay in your inbox.`
                    : t`For safety, add at least one exact rule before letting this label archive mail automatically.`}
                </small>
              </section>
              {description ? (
                <label className="toggle">
                  {t`Use this label`}
                  <UI.Switch
                    checked={label.on}
                    onCheckedChange={(on) => change({ on })}
                  />
                </label>
              ) : (
                existing && (
                  <small>{t`Deleting this label won’t remove it from Gmail.`}</small>
                )
              )}
              {hits !== undefined && (
                <p className="hits" aria-live="polite">
                  {plural(hits, {
                    one: '# matching message',
                    other: '# matching messages',
                  })}
                </p>
              )}
              {invalid && (existing || label.name.trim()) && (
                <div role="alert">{invalid}</div>
              )}
            </div>
            <footer>
              {!description && existing && (
                <UI.Button
                  variant="ghost"
                  color="danger"
                  onClick={() => close(true, true)}
                >{t`Delete label`}</UI.Button>
              )}
              <span />
              <UI.Button onClick={() => close(false)}>{t`Cancel`}</UI.Button>
              <UI.Button
                color="accent"
                variant="solid"
                disabled={!!invalid || waiting}
                onClick={() => close(true)}
              >{t`Save`}</UI.Button>
            </footer>
          </UI.Dialog.Popup>
        </aside>
      </UI.Dialog.Portal>
    </UI.Dialog.Root>
  );
};
