import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useEffect, useState } from 'react';
import { type AgentsAgentSays, scope, sentence } from 'scope';
import { MainButton } from 'twenty-ui/components/input';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { Frame } from '~/areas/signin/Frame';
import { word } from '~/areas/word';

const StyledSorry = styled.p`
  color: ${themeCssVariables.color.red};
  margin: 0;
`;

const StyledChoice = styled.label`
  border: 1px solid ${themeCssVariables.border.color.medium};
  border-radius: ${themeCssVariables.border.radius.sm};
  cursor: pointer;
  display: grid;
  gap: 0 ${themeCssVariables.spacing[2]};
  grid-template-columns: 20px 1fr;
  padding: ${themeCssVariables.spacing[3]};
  text-align: left;
  width: 100%;
  box-sizing: border-box;

  &:has(:checked) {
    border-color: ${themeCssVariables.color.blue};
  }

  b {
    color: ${themeCssVariables.font.color.primary};
    font-weight: ${themeCssVariables.font.weight.medium};
  }

  span {
    grid-column: 2;
  }
`;

const StyledHost = styled.b`
  color: ${themeCssVariables.font.color.primary};
  overflow-wrap: anywhere;
`;

/** Where an agent sends the browser, so that somebody lets it in. */
export const LetIn = () => {
  const { t } = useLingui();
  const [asked] = useState(() => new URLSearchParams(window.location.search));
  const [agent, meet] = useState<AgentsAgentSays>();
  const [looks, look] = useState(false);
  const [busy, work] = useState(false);
  const [sorry, say] = useState<string>();
  const of = (name: string) => asked.get(name) ?? '';
  const who = { client_id: of('client_id'), redirect_uri: of('redirect_uri') };

  useEffect(() => {
    scope
      .act('agent.asks', { client_id: of('client_id'), redirect_uri: of('redirect_uri') })
      .then(({ answer }) => meet(answer), (error) => say(sentence(error)));
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const letIn = async () => {
    work(true);
    try {
      const { answer } = await scope.act('agent.let', {
        ...who,
        code_challenge: of('code_challenge'),
        code_challenge_method: of('code_challenge_method'),
        state: asked.get('state'),
        looks,
      });
      window.location.assign(answer.to);
    } catch (error) {
      say(sentence(error));
      work(false);
    }
  };

  if (!agent)
    return (
      <Frame title={t`Let an agent in`}>
        {sorry && <StyledSorry role="alert">{word(sorry)}</StyledSorry>}
      </Frame>
    );

  const choices = [
    { value: false, title: t`Do what I may do`, text: t`It reads, changes and sends as you, and history says that it was the agent.` },
    { value: true, title: t`Only look`, text: t`It sees what you see and changes nothing.` },
  ];

  return (
    <Frame title={t`Let ${agent.name} in?`}>
      {choices.map(({ value, title, text }) => (
        <StyledChoice key={title}>
          <input
            type="radio"
            name="looks"
            checked={looks === value}
            onChange={() => look(value)}
          />
          <b>{title}</b>
          <span>{text}</span>
        </StyledChoice>
      ))}
      <span>
        {t`You are sent on to`} <StyledHost>{agent.host}</StyledHost>.{' '}
        {t`You can end it at any time in your settings.`}
      </span>
      {sorry && <StyledSorry role="alert">{word(sorry)}</StyledSorry>}
      <MainButton onClick={() => void letIn()} disabled={busy} fullWidth>
        {t`Let it in`}
      </MainButton>
      <Button variant="link" onClick={() => window.location.assign('/')}>
        {t`No`}
      </Button>
    </Frame>
  );
};
