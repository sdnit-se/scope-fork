import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useEffect, useState } from 'react';
import { sentence, type SigninNewSecond } from 'scope';
import { MainButton } from 'twenty-ui/components/input';
import { IconGoogle } from 'twenty-ui/icon';
import { Button, Input } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { Digits } from '~/areas/signin/Digits';
import { goToGoogle, knock, told } from '~/areas/signin/doors';
import { Frame } from '~/areas/signin/Frame';
import { NewSecond } from '~/areas/signin/NewSecond';
import { word } from '~/areas/word';

const StyledSorry = styled.p`
  color: ${themeCssVariables.color.red};
  margin: 0;
`;

const StyledForm = styled.form`
  align-items: center;
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[4]};
  width: 100%;
`;

/**
 * Where one signs in. It stands at whatever address somebody asked for, so that they come back to it. The server sends the browser to
 * `/welcome` with the next step, or with the reason why nobody was let in.
 */
export const SignIn = () => {
  const { t } = useLingui();
  const [{ step, sorry: reason }] = useState(told);
  const [sorry, say] = useState(reason && word(reason));
  const [lost, lose] = useState(false);
  const [code, write] = useState('');
  const [busy, work] = useState(false);
  const [made, make] = useState<SigninNewSecond>();

  useEffect(() => {
    if (step === 'enrol')
      knock<SigninNewSecond>('/auth/enrol').then(make, (error) => say(sentence(error)));
  }, [step]);

  const give = async (given: string) => {
    work(true);
    try {
      const { back } = await knock<{ back: string }>(
        step === 'enrol' ? '/auth/enrol' : '/auth/second',
        { code: given, ...(made && { kept: made.kept }) },
      );
      window.location.assign(back);
    } catch (error) {
      say(sentence(error));
      write('');
      work(false);
    }
  };

  const shown = sorry && <StyledSorry role="alert">{sorry}</StyledSorry>;

  if (step !== 'second' && step !== 'enrol')
    return (
      <Frame title={t`Welcome to Scope`}>
        {shown}
        <MainButton startIcon={<IconGoogle />} onClick={goToGoogle} fullWidth>
          {t`Continue with Google`}
        </MainButton>
      </Frame>
    );

  return (
    <Frame
      title={
        step === 'enrol'
          ? t`Setup your 2FA`
          : lost
            ? t`Use a recovery code`
            : t`Verify code from the app`
      }
    >
      {made && <NewSecond {...made} />}
      {shown}
      <StyledForm
        onSubmit={(event) => {
          event.preventDefault();
          void give(code);
        }}
      >
        {lost ? (
          <>
            <span>{t`A colleague who gives access can make one for you. It works once.`}</span>
            <Input
              aria-label={t`Recovery code`}
              autoFocus
              value={code}
              onChange={(event) => write(event.target.value)}
              disabled={busy}
            />
            <MainButton type="submit" fullWidth disabled={busy || code.length < 7}>
              {t`Continue`}
            </MainButton>
          </>
        ) : (
          <Digits
            label={t`Verify code from the app`}
            value={code}
            onChange={write}
            onComplete={give}
            disabled={busy}
          />
        )}
      </StyledForm>
      {step === 'second' && (
        <Button
          variant="link"
          onClick={() => {
            lose(!lost);
            write('');
            say(null);
          }}
        >
          {lost
            ? t`I have my phone`
            : t`Lost your phone? Use a recovery code`}
        </Button>
      )}
      <Button variant="link" onClick={goToGoogle}>
        {t`Choose another account`}
      </Button>
    </Frame>
  );
};
