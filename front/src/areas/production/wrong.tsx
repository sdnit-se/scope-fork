import { t } from '@lingui/core/macro';
import { lost, scope, sentence } from 'scope';
import { useToast } from 'twenty-ui/components/feedback';
import { IconAlertTriangle } from 'twenty-ui/icon';

import { NavigationDrawerItem } from '@/ui/navigation/navigation-drawer/components/NavigationDrawerItem';
import { word } from '~/areas/word';

/** The release that answers, and the file that this window runs, which can be from before it. */
const version = async () => {
  const { revision } = await fetch('/version')
    .then((answer) => answer.json())
    .catch(() => ({ revision: '' }));
  const file =
    document.querySelector<HTMLScriptElement>('script[type=module][src]')
      ?.src ?? '';

  return `${revision} ${file.split('/').pop()}`.trim();
};

/** Says to whoever runs Scope that something is wrong on this page, with what it takes to find it. Nothing that stands on the page goes along. */
export const useTellWrong = () => {
  const { enqueueToast } = useToast();

  return async () => {
    try {
      await scope.act('wrong.tell', {
        page: window.location.pathname,
        version: await version(),
        browser: `${navigator.userAgent}, ${window.innerWidth} × ${window.innerHeight}`,
        lost,
      });
      enqueueToast({
        status: 'success',
        children: t`Thank you. Whoever runs Scope sees it now, with the page that you are on.`,
      });
    } catch (error) {
      enqueueToast({ status: 'error', children: word(sentence(error)) });
    }
  };
};

/** At the foot of the menu, on every page, since much that is wrong gives no error. */
export const SomethingWrong = () => {
  const tell = useTellWrong();

  return (
    <NavigationDrawerItem
      label={t`Something is wrong`}
      Icon={IconAlertTriangle}
      variant="tertiary"
      onClick={() => void tell()}
    />
  );
};
