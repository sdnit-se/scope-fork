import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { scope, sentence } from 'scope';
import { useState } from 'react';
import { useToast } from 'twenty-ui/components/feedback';
import { IconCheck } from 'twenty-ui/icon';
import { Button, Input } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { signOut } from '~/areas/signin/doors';
import { Frame } from '~/areas/signin/Frame';
import { type Myself } from '~/areas/signin/standing';
import { word } from '~/areas/word';

const StyledSteps = styled.ol`
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[3]};
  list-style: none;
  margin: 0;
  padding: 0;
  text-align: left;
  width: 100%;
`;

const StyledStep = styled.li`
  display: grid;
  gap: 0 ${themeCssVariables.spacing[2]};
  grid-template-columns: 24px 1fr;

  b {
    color: ${themeCssVariables.font.color.primary};
    font-weight: ${themeCssVariables.font.weight.medium};
    overflow-wrap: anywhere;
  }

  span {
    grid-column: 2;
  }
`;

const StyledNames = styled.div`
  display: flex;
  gap: ${themeCssVariables.spacing[2]};
  width: 100%;
`;

/** What somebody sees who has come in and has no role yet. It goes by itself when they are given one. */
export const Waiting = ({ me }: { me: Myself }) => {
  const { t, i18n } = useLingui();
  const { enqueueToast } = useToast();
  const [given, setGiven] = useState(me.given ?? '');
  const [family, setFamily] = useState(me.family ?? '');

  const save = () => {
    if (given === (me.given ?? '') && family === (me.family ?? '')) return;
    void scope.act('profile.change', { given, family }).catch((error) =>
      enqueueToast({ status: 'error', children: word(sentence(error)) }),
    );
  };

  const at =
    me.told &&
    new Date(me.told).toLocaleString(i18n.locale, {
      weekday: 'long',
      hour: '2-digit',
      minute: '2-digit',
    });

  return (
    <Frame
      title={
        me.given ? t`Welcome to Scope, ${me.given}` : t`Welcome to Scope`
      }
    >
      <span>
        {t`You are signed in, but you do not have access to the customers yet. That is how it is for everyone the first time.`}
      </span>
      <StyledSteps>
        <StyledStep>
          <IconCheck size={16} />
          <b>{t`You are signed in as ${me.email}`}</b>
        </StyledStep>
        {at && (
          <StyledStep>
            <IconCheck size={16} />
            <b>{t`Those who give access have been told`}</b>
            <span>{t`They got an email ${at}.`}</span>
          </StyledStep>
        )}
        <StyledStep>
          <i />
          <b>{t`Somebody chooses what you can do in Scope`}</b>
          <span>{t`Usually the same day. You do not need to do anything.`}</span>
        </StyledStep>
        <StyledStep>
          <i />
          <b>{t`Then you see the customers here`}</b>
          <span>{t`The page opens by itself.`}</span>
        </StyledStep>
      </StyledSteps>
      <span>{t`Meanwhile, look that we call you by the right name.`}</span>
      <StyledNames>
        <Input
          aria-label={t`First Name`}
          value={given}
          onChange={(event) => setGiven(event.target.value)}
          onBlur={save}
        />
        <Input
          aria-label={t`Last Name`}
          value={family}
          onChange={(event) => setFamily(event.target.value)}
          onBlur={save}
        />
      </StyledNames>
      <span>
        {t`In a hurry? Ask one of those who give access, for example your manager, to give you a role.`}
      </span>
      <Button variant="link" onClick={() => void signOut()}>
        {t`Sign out`}
      </Button>
    </Frame>
  );
};
