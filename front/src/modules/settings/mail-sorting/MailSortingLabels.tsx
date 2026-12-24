import { t } from '@lingui/core/macro';
import { Button, Switch } from 'twenty-ui/primitives';
import {
  IconArchive,
  IconChevronRight,
  IconInbox,
  IconPlus,
} from 'twenty-ui/icon';
import { themeCssVariables as theme } from 'twenty-ui/theme';
import { defaultLabels, descriptions, newLabel } from './getExampleReview';
import { LabelPanel } from './LabelPanel';
import { labelColor, ruleText } from './mailSortingCopy';
import { labelsView } from './mailSortingStyles';
import { useDecisions } from './useDecisions';
import type { Controls, Label } from './useMailSorting';

export const MailSortingLabels = ({ controls }: { controls: Controls }) => {
  const decisions = useDecisions(undefined, controls);
  const { draft, setDraft, close, own } = decisions;
  const { status, busy, run } = controls;
  const labels = status?.config?.labels ?? defaultLabels();
  const about = descriptions();
  const enabled = labels.filter((label) => label.on).length;
  const toggle = (key: string, on: boolean) =>
    void run('save', {
      config: {
        ...status?.config,
        labels: labels.map((label) =>
          label.key === key ? { ...label, on } : label,
        ),
      },
    });
  const row = (label: Label) => {
    const rules = label.when?.filter((rule) => rule.contains.trim()) ?? [];
    const last = label.on && enabled === 1;
    const leaves = label.action === 'skipInbox';
    return (
      <div className="row" key={label.key} data-off={!label.on || undefined}>
        <i style={{ background: theme.color[labelColor(label.key)] }} />
        <button
          type="button"
          disabled={busy}
          onClick={() => !busy && setDraft(label)}
        >
          {label.name} {!label.on && <small>{t`Off`}</small>}
        </button>
        <p>{own(label.key) ? label.ask : about[label.key]}</p>
        <span className="place">
          {leaves ? <IconArchive size={14} /> : <IconInbox size={14} />}
          {leaves ? t`Leaves inbox` : t`Keep in inbox`}
        </span>
        {!!rules.length && (
          <span className="rules">
            {rules.slice(0, 3).map((rule, index) => (
              <span key={index}>{ruleText(rule)}</span>
            ))}
            {rules.length > 3 && <span>+{rules.length - 3}</span>}
          </span>
        )}
        {!own(label.key) && (
          <span
            className="switch"
            title={last ? t`Keep at least one label on.` : undefined}
          >
            <Switch
              aria-label={t`Use ${label.name}`}
              checked={label.on}
              disabled={busy || last}
              onCheckedChange={(on) => toggle(label.key, on)}
            />
          </span>
        )}
        <IconChevronRight size={16} />
      </div>
    );
  };
  const custom = labels.filter((label) => own(label.key));
  return (
    <div className={labelsView}>
      <header>
        <h3>{t`Labels & rules`}</h3>
        <p>{t`Combine exact rules and plain-word descriptions. Renaming a label updates Gmail too.`}</p>
        <Button
          startIcon={<IconPlus />}
          disabled={busy}
          onClick={() => setDraft(newLabel())}
        >{t`New label`}</Button>
      </header>
      <section>
        <h4>{t`Built-in labels`}</h4>
        {labels.filter((label) => !own(label.key)).map(row)}
      </section>
      <section>
        <h4>{t`Custom labels`}</h4>
        {custom.length ? (
          custom.map(row)
        ) : (
          <button
            type="button"
            className="invite"
            disabled={busy}
            onClick={() => setDraft(newLabel())}
          >
            <IconPlus size={16} />
            {t`Create a label for a project, key client, or anything else — using exact rules or a description.`}
          </button>
        )}
      </section>
      {draft && (
        <LabelPanel label={draft} decisions={decisions} close={close} />
      )}
    </div>
  );
};
