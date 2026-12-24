import { styled } from '@linaria/react';
import { i18n } from '@lingui/core';
import { useLingui } from '@lingui/react/macro';
import { Fragment, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { type Id, scope, useAnswer } from 'scope';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';
import { themeCssVariables as theme } from 'twenty-ui/theme';

import { type BlockProps } from '~/areas/area';
import { pageOf } from '~/areas/mailings/body';
import { where } from '~/areas/measuring/where';
import { word } from '~/areas/word';

const Whole = styled.section`
  box-sizing: border-box;
  color: ${theme.font.color.primary};
  display: flex;
  flex-direction: column;
  gap: ${theme.spacing[4]};
  height: 100%;
  min-height: 480px;
  padding: ${theme.spacing[4]};

  dl {
    column-gap: ${theme.spacing[4]};
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr);
    margin: 0;
    row-gap: ${theme.spacing[1]};
  }

  dt {
    color: ${theme.font.color.tertiary};
  }

  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }

  ul {
    display: flex;
    flex-wrap: wrap;
    gap: ${theme.spacing[6]};
    list-style: none;
    margin: 0;
    padding: 0;
  }

  li {
    display: flex;
    flex-direction: column;
  }

  li strong {
    font-size: ${theme.font.size.xl};
    font-variant-numeric: tabular-nums;
  }

  a {
    color: inherit;
  }

  li span,
  p {
    color: ${theme.font.color.secondary};
    margin: 0;
  }

  iframe {
    background: white;
    border: 1px solid ${theme.border.color.light};
    border-radius: ${theme.border.radius.md};
    flex: 1;
    min-height: 420px;
    width: 100%;
  }
`;

const FIELDS = [
  'subject',
  'sender',
  'sender_name',
  'list',
  'list_name',
  'people',
  'goes_at',
  'state',
  'draft',
  'gone',
  'delivered',
  'bounced',
  'complained',
  'left',
  'measured',
  'opened',
  'clicked',
  'links',
] as const;

const wentOut = async (id: Id) => {
  const { rows, rests } = await scope.find('mailing', {
    fields: [...FIELDS],
    where: { field: 'id', is: id },
  });
  // What some of them said was never kept.
  const shown = await scope
    .act('mailing.shown', { mailing: id })
    .then(({ answer }) => answer)
    .catch(() => undefined);

  return {
    mailing: rows[0],
    shown,
    rests: [...rests, 'mailed', 'letter', 'job', 'report', 'consent', 'measured'],
  };
};

/** The mail as it went, which may show pictures and nothing else: no program in it runs, and no link leads away from here. */
const Page = ({ html, title }: { html: string; title: string }) => {
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (frame.current === null) return;
    frame.current.srcdoc = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data: https:; style-src 'unsafe-inline'; font-src data:"><base target="_blank"><style>body{font:15px/1.5 Arial,sans-serif;margin:16px}img{max-width:100%;height:auto}</style>${html}`;
  }, [html]);

  return <iframe ref={frame} title={title} sandbox="allow-same-origin allow-popups" />;
};

/** On the page of a mailing: from whom, to which list, how it went, and what the first who got it got. */
export default function Sent({ row }: BlockProps) {
  const { t } = useLingui();
  const { answer, sorry } = useAnswer(() => wentOut(row.id), row.id);
  if (answer?.mailing === undefined)
    return <Whole>{sorry && <p role="alert">{sorry}</p>}</Whole>;

  const { mailing, shown } = answer;
  const isOut = mailing.state !== 'never' && mailing.state !== 'scheduled';
  const figures = [
    [t`Sent`, mailing.gone],
    [t`Arrived`, mailing.delivered],
    [t`Bounced`, mailing.bounced],
    [t`Reported as spam`, mailing.complained],
    [t`Unsubscribed since`, mailing.left],
    // Nobody measured is something else than nobody who clicked.
    ...(mailing.measured
      ? ([
          [t`Clicked`, mailing.clicked],
          [t`Perhaps opened`, mailing.opened],
        ] as const)
      : []),
  ] as const;
  const measured = mailing.measured ?? 0;
  const links = (mailing.links ?? []) as { link: string; people: number }[];
  const when = mailing.goes_at
    ? new Date(mailing.goes_at).toLocaleString(i18n.locale, {
        dateStyle: 'long',
        timeStyle: 'short',
      })
    : '—';
  const who = shown?.name || shown?.email;
  const html = shown?.html || (shown?.body ? pageOf(shown.body) : '');

  return (
    <Whole>
      <dl>
        <dt>{t`Subject`}</dt>
        <dd>{mailing.subject || t`No subject`}</dd>
        <dt>{t`From`}</dt>
        <dd>
          {mailing.sender
            ? [mailing.sender_name, mailing.sender].filter(Boolean).join(' · ')
            : t`No sender`}
        </dd>
        <dt>{t`To`}</dt>
        <dd>
          {mailing.list ? (
            <Link
              to={getAppPath(AppPath.RecordShowPage, {
                objectNameSingular: 'list',
                objectRecordId: mailing.list.id,
              })}
            >
              {mailing.list_name || mailing.list.name}
            </Link>
          ) : (
            mailing.list_name || t`No list`
          )}
        </dd>
        <dt>{t`When`}</dt>
        <dd>
          {when} ({word(STATES[mailing.state ?? 'sent'])})
        </dd>
        {mailing.draft && (
          <>
            <dt>{t`Mail`}</dt>
            <dd>
              <Link to={`/shebang/mail/email/${mailing.draft.id}`}>
                {mailing.draft.name}
              </Link>
            </dd>
          </>
        )}
      </dl>
      {isOut && (
        <ul>
          {figures.map(([label, count]) => (
            <li key={label}>
              <strong>{(count ?? 0).toLocaleString(i18n.locale)}</strong>
              <span>{label}</span>
            </li>
          ))}
        </ul>
      )}
      {isOut && (
        <p>
          {measured > 0
            ? t`Opens and clicks are of the ${measured} who have agreed to be counted. Many mail programs open mail by themselves, so a click says more.`
            : t`Nobody who got this has agreed to have opens and clicks counted.`}
        </p>
      )}
      {links.length > 0 && (
        <dl aria-label={t`What they clicked on`}>
          {links.map(({ link, people }) => (
            <Fragment key={link}>
              <dt>{people.toLocaleString(i18n.locale)}</dt>
              <dd>
                <a href={link} title={link} target="_blank" rel="noopener noreferrer">
                  {where(link)}
                </a>
              </dd>
            </Fragment>
          ))}
        </dl>
      )}
      {html ? (
        <>
          {who && isOut && <p>{t`This is what ${who} got.`}</p>}
          <Page html={html} title={mailing.subject || t`Mail`} />
        </>
      ) : (
        <p>{t`What it said was not kept.`}</p>
      )}
    </Whole>
  );
}

/** As the server calls them. */
const STATES = {
  scheduled: 'Waits for its time',
  going: 'On its way',
  sent: 'Sent',
  stopped: 'Stopped',
  never: 'Never sent',
};
