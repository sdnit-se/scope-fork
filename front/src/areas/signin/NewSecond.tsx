import { useLingui } from '@lingui/react/macro';
import QRCodeModule from 'react-qr-code';
import { type SigninNewSecond } from 'scope';
import { IconCopy } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';

import { useCopyToClipboard } from '~/hooks/useCopyToClipboard';
import { resolveCjsModuleDefaultExport } from '~/utils/resolveCjsModuleDefaultExport';

const QRCode = resolveCjsModuleDefaultExport(QRCodeModule);

/** What an authenticator app has to be shown, or told. */
export const NewSecond = ({ secret, link }: SigninNewSecond) => {
  const { t } = useLingui();
  const { copyToClipboard } = useCopyToClipboard();

  return (
    <>
      <span>
        {t`Scan this with an authenticator app, such as 1Password, Authy or Microsoft Authenticator, and write the six digits that it shows.`}
      </span>
      <QRCode value={link} size={200} />
      <Button
        variant="link"
        size="sm"
        startIcon={<IconCopy />}
        onClick={() =>
          void copyToClipboard(secret, t`Setup key copied to clipboard`)
        }
      >
        {t`Copy Setup Key`}
      </Button>
    </>
  );
};
