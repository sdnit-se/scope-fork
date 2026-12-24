import { useLingui } from '@lingui/react/macro';

import { type Period } from '~/areas/dashboards/layout';

export const usePeriodNames = (): Record<Period, string> => {
  const { t } = useLingui();

  return {
    today: t`Today`,
    this_week: t`This week`,
    last_week: t`Last week`,
    last_30_days: t`30 days`,
    this_quarter: t`This quarter`,
    this_year: t`This year`,
  };
};
