import { useDateTimeFormat } from '@/localization/hooks/useDateTimeFormat';
import { t } from '@lingui/core/macro';
import { i18n } from '@lingui/core';
import { useState } from 'react';
import { IconExternalLink } from 'twenty-ui/icon';

import { InformationBanner } from '@/information-banner/components/InformationBanner';
import { usePauses } from '~/areas/production/PlannedPause';
import { openUrlInNewTab } from '~/utils/openUrlInNewTab';

const CLOSED = 'scope-pause-closed';

const remembered = () => {
  try {
    return localStorage.getItem(CLOSED);
  } catch {
    return null;
  }
};

/** The next planned pause, until whoever sees it closes it. One with other times is another. */
export const InformationBannerMaintenance = () => {
  const pause = usePauses()?.[0];
  const { timeZone } = useDateTimeFormat();
  const [closed, setClosed] = useState(remembered);

  if (!pause) return null;

  const { id, starts_at, ends_at, link } = pause;
  const which = `${id} ${starts_at} ${ends_at}`;

  if (closed === which) return null;

  const [startFormatted, endFormatted] = [starts_at, ends_at].map((at) =>
    new Date(at ?? '').toLocaleString(i18n.locale, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      timeZone,
      timeZoneName: 'short',
    }),
  );

  return (
    <InformationBanner
      componentInstanceId="information-banner-maintenance"
      variant="soft"
      message={t`Scheduled maintenance: ${startFormatted} — ${endFormatted}`}
      buttonTitle={link ? t`Learn more` : undefined}
      buttonIcon={link ? IconExternalLink : undefined}
      buttonOnClick={link ? () => openUrlInNewTab(link) : undefined}
      onClose={() => {
        try {
          localStorage.setItem(CLOSED, which);
        } catch {
          // It comes back when the page is loaded again.
        }
        setClosed(which);
      }}
    />
  );
};
