import { css } from '@linaria/core';
import { i18n } from '@lingui/core';
import { t } from '@lingui/core/macro';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFind } from 'scope';
import { IconSparkles } from 'twenty-ui/icon';
import { themeCssVariables as theme } from 'twenty-ui/theme';

import { PageCardHeader } from '@/ui/layout/page/components/PageCardHeader';
import { PageCardLayout } from '@/ui/layout/page/components/PageCardLayout';
import { PageTitle } from '@/ui/utilities/page-title/components/PageTitle';

const SEEN = 'crm-news-seen';

/** Says which days have come since the last visit in this browser, and counts this as one. */
export const visit = () => {
  try {
    const seen = localStorage.getItem(SEEN);
    localStorage.setItem(SEEN, new Date().toLocaleDateString('sv-SE'));
    return (day: string) => day > (seen ?? '');
  } catch {
    return () => false;
  }
};

const dayText = (day: string) =>
  new Date(`${day}T12:00`).toLocaleDateString(i18n.locale, {
    day: 'numeric',
    month: 'short',
    year: day.startsWith(`${new Date().getFullYear()}`) ? undefined : 'numeric',
  });

const NewsPage = () => {
  const [isNew] = useState(visit);
  const news = useFind('news', {
    fields: ['day', 'title', 'body', 'link', 'link_words'],
    order: ['-day', '-made_at'],
    limit: 500,
  });
  const days = [...new Set(news?.map(({ day }) => day ?? ''))];

  return (
    <PageCardLayout
      header={
        <PageCardHeader icon={<IconSparkles size={18} />} title={t`News`} />
      }
    >
      <PageTitle title={t`News`} />
      <div className={page}>
        {news?.length === 0 && <p>{t`Nothing is new yet.`}</p>}
        {days.map((day) => (
          <section key={day}>
            <time dateTime={day}>{dayText(day)}</time>
            <ul>
              {news
                ?.filter((one) => (one.day ?? '') === day)
                .map(({ id, title, body, link, link_words }) => (
                  <li key={id}>
                    {isNew(day) && <i role="img" aria-label={t`New`} />}
                    <h2>{title}</h2>
                    <p>{body}</p>
                    {link && (
                      <Link to={link}>
                        {link_words || t`Open`} <span aria-hidden>→</span>
                      </Link>
                    )}
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </PageCardLayout>
  );
};

export default NewsPage;

const page = css`
  color: ${theme.font.color.secondary};
  flex: 1;
  font-size: ${theme.font.size.md};
  line-height: 1.5;
  min-height: 0;
  overflow: auto;
  padding: 8px 24px 32px;
  & section {
    align-items: baseline;
    display: grid;
    grid-template-columns: 112px minmax(0, 640px);
    max-width: 860px;
    padding: 16px 0;
  }
  & section + section {
    border-top: 1px solid ${theme.border.color.light};
  }
  & ul {
    display: grid;
    gap: 16px;
    list-style: none;
    margin: 0;
    padding: 0;
  }
  & li {
    position: relative;
  }
  & h2 {
    color: ${theme.font.color.primary};
    font-size: ${theme.font.size.md};
    font-weight: ${theme.font.weight.semiBold};
    margin: 0;
  }
  & p {
    margin: 4px 0 6px;
    white-space: pre-line;
  }
  & a {
    color: ${theme.color.blue};
    font-weight: ${theme.font.weight.medium};
    text-decoration: none;
  }
  & i {
    background: ${theme.color.blue};
    border-radius: 50%;
    height: 7px;
    left: -15px;
    position: absolute;
    top: 0.5em;
    width: 7px;
  }
  @media (max-width: 760px) {
    padding: 8px 24px calc(68px + env(safe-area-inset-bottom));
    & section {
      gap: 8px;
      grid-template-columns: minmax(0, 1fr);
    }
  }
`;
