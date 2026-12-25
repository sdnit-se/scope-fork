import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { type Linked, Refused, scope, sentence } from 'scope';
import { AppPath } from 'twenty-shared/types';
import { useToast } from 'twenty-ui/components/feedback';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';
import { v4 } from 'uuid';

import { useRow } from '@/records/seen';
import { useNumbers } from '@/records/useNumbers';
import { useSidePanelMenu } from '@/side-panel/hooks/useSidePanelMenu';
import { TextInput } from '@/ui/input/components/TextInput';
import { useMarksAll } from '@/ui/input/hooks/useMarksAll';
import { amountFrom } from '~/areas/customers/amount';
import { useDraft } from '~/areas/unsent';
import { word } from '~/areas/word';
import { useNavigateApp } from '~/hooks/useNavigateApp';

const StyledPanel = styled.section`
  color: ${themeCssVariables.font.color.primary};
  display: flex;
  flex-direction: column;
  font-size: ${themeCssVariables.font.size.md};
  gap: ${themeCssVariables.spacing[4]};
  line-height: 1.5;
  overflow-wrap: anywhere;
  padding: ${themeCssVariables.spacing[4]};

  dl,
  dd,
  p {
    margin: 0;
  }

  dt {
    font-weight: ${themeCssVariables.font.weight.semiBold};
  }

  dd + dt {
    margin-top: ${themeCssVariables.spacing[2]};
  }
`;

const StyledActions = styled.div`
  display: flex;
  gap: ${themeCssVariables.spacing[2]};
`;

const StyledQuiet = styled.p`
  color: ${themeCssVariables.font.color.secondary};
`;

const StyledWrong = styled.p`
  color: ${themeCssVariables.font.color.danger};
`;

/** Starts a deal with a contact. What is not asked for, such as the seller, the stage and the customer, the server knows. */
export default function NewDeal() {
  const { person = '' } = useParams();
  const { row, sorry } = useRow('person', person, ['name', 'company']);
  const { enqueueToast } = useToast();
  const { closeSidePanelMenu } = useSidePanelMenu();
  const navigate = useNavigateApp();
  const [{ name = '', typed = '', deal: tried }, write, letGo] = useDraft<{
    name: string;
    typed: string;
    deal: string;
  }>(`new deal with ${person}`);
  // The deal has its id before it is saved, so that trying again never makes a second one, also when the page was loaded anew.
  const id = useRef(tried ?? v4());
  const [isAsked, setIsAsked] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [failed, setFailed] = useState<string>();

  const { read } = useNumbers();
  const marksAll = useMarksAll();
  const amount = amountFrom(typed, read);
  const isWrong = typeof amount === 'object' && amount !== null;
  const isUnnamed = name.trim() === '';
  const unnamed = isAsked && isUnnamed ? t`Give the deal a name.` : undefined;
  const wrong = isAsked && isWrong ? amount.sorry : undefined;

  const save = async () => {
    setIsAsked(true);
    if (isUnnamed || isWrong || isBusy) return;
    setIsBusy(true);
    setFailed(undefined);
    write({ deal: id.current });
    const deal = {
      name: name.trim(),
      amount: amount === null ? null : { amount, currency: 'SEK' },
    };
    try {
      await scope
        .make('deal', { ...deal, contact: person }, id.current)
        .catch((error: unknown) => {
          if (!(error instanceof Refused && error.refusal.code === 'taken'))
            throw error;

          // It was saved the time before, and maybe something else was typed since.
          return scope.set('deal', id.current, deal);
        });
    } catch (error) {
      setFailed(word(sentence(error)));
      setIsBusy(false);

      return;
    }
    letGo();
    enqueueToast({ status: 'success', children: t`The deal is saved` });
    navigate(
      AppPath.RecordShowPage,
      { objectNameSingular: 'deal', objectRecordId: id.current },
      undefined,
      { surface: 'main' },
    );
    void closeSidePanelMenu();
  };

  if (!row) {
    return (
      <StyledPanel aria-label={t`New deal`}>
        <p role="status">
          {sorry ??
            (row === null
              ? t`The contact is gone, or closed to you.`
              : t`Loading the contact…`)}
        </p>
      </StyledPanel>
    );
  }

  return (
    <StyledPanel aria-label={t`New deal`}>
      <TextInput
        label={t`Name`}
        placeholder={t`What is the deal about?`}
        value={name}
        onChange={(name) => write({ name })}
        onKeyDown={({ key }) => key === 'Enter' && void save()}
        error={unnamed}
        noErrorHelper
        autoFocus
        fullWidth
      />
      {unnamed && <StyledWrong role="alert">{unnamed}</StyledWrong>}
      <dl>
        <dt>{t`Customer`}</dt>
        <dd>
          {(row.company as Linked | null)?.name ??
            t`None yet: the contact has no company. You can choose one on the deal afterwards.`}
        </dd>
        <dt>{t`Contact`}</dt>
        <dd>{(row.name as string | null) ?? t`Unnamed contact`}</dd>
      </dl>
      <TextInput
        label={t`Amount in kronor (can be filled in later)`}
        placeholder={t`Such as 150 000`}
        inputMode="decimal"
        inputProps={marksAll}
        value={typed}
        onChange={(typed) => write({ typed })}
        onKeyDown={({ key }) => key === 'Enter' && void save()}
        error={wrong}
        noErrorHelper
        fullWidth
      />
      {wrong && <StyledWrong role="alert">{wrong}</StyledWrong>}
      {failed && <StyledWrong role="alert">{failed}</StyledWrong>}
      <StyledActions>
        <Button
          variant="solid"
          color="accent"
          disabled={isBusy}
          onClick={() => void save()}
        >
          {isBusy ? t`Saving…` : t`Save the deal`}
        </Button>
        <Button
          variant="outline"
          disabled={isBusy}
          onClick={() => {
            letGo();
            void closeSidePanelMenu();
          }}
        >
          {t`Cancel`}
        </Button>
      </StyledActions>
      <StyledQuiet>
        {t`Nothing is saved until you press Save the deal. The deal will be yours.`}
      </StyledQuiet>
    </StyledPanel>
  );
}
