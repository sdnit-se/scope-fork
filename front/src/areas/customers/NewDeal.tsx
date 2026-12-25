import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { type Linked, type Money, scope, sentence } from 'scope';
import { AppPath } from 'twenty-shared/types';
import { useToast } from 'twenty-ui/components/feedback';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';
import { v4 } from 'uuid';

import { useRow, useRows } from '@/records/seen';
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

type SavedProps = { id: string; called: string; open: (id: string) => void };

const Saved = ({ id, called, open }: SavedProps) => (
  <StyledQuiet as="div" role="status">
    <p>{t`${called} is saved already, though no answer came. What you write here is another deal.`}</p>
    <Button variant="outline" size="sm" onClick={() => open(id)}>
      {t`Open deal`}
    </Button>
  </StyledQuiet>
);

/** Starts a deal with a contact. What is not asked for, such as the seller, the stage and the customer, the server knows. */
export default function NewDeal() {
  const { person = '' } = useParams();
  const { row, sorry } = useRow('person', person, ['name', 'company']);
  const { enqueueToast } = useToast();
  const { closeSidePanelMenu } = useSidePanelMenu();
  const navigate = useNavigateApp();
  const [{ name = '', typed = '', deal: tried = '' }, write, letGo] = useDraft<{
    name: string;
    typed: string;
    /** The id that it was last sent with, so that trying again never makes a second one, also when the page was loaded anew. */
    deal: string;
  }>(`new deal with ${person}`);
  const [isAsked, setIsAsked] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [failed, setFailed] = useState<string>();
  const [saved, setSaved] = useState<{ id: string; called: string }>();

  const { read } = useNumbers();
  const marksAll = useMarksAll();
  const amount = amountFrom(typed, read);
  const isWrong = typeof amount === 'object' && amount !== null;
  const isUnnamed = name.trim() === '';
  const unnamed = isAsked && isUnnamed ? t`Give the deal a name.` : undefined;
  const wrong = isAsked && isWrong ? amount.sorry : undefined;

  // The deal was saved, and only the answer was lost. What stands here after that is another one, or it would be written over the first.
  const there = useRows(
    'deal',
    tried
      ? { fields: ['name', 'amount'], where: { field: 'id', is: tried } }
      : undefined,
  ).rows?.find((one) => one.id === tried);
  const isSaved = there !== undefined && !isBusy;
  useEffect(() => {
    if (!isSaved) return;
    const was = (there.amount as Money | null)?.amount ?? null;
    if (there.name === name.trim() && was === amount) letGo();
    else write({ deal: '' });
    setSaved({ id: there.id, called: String(there.name) });
    setFailed(undefined);
    setIsAsked(false);
    // oxlint-disable-next-line react/exhaustive-deps
  }, [isSaved]);

  const open = (id: string) => {
    navigate(
      AppPath.RecordShowPage,
      { objectNameSingular: 'deal', objectRecordId: id },
      undefined,
      { surface: 'main' },
    );
    void closeSidePanelMenu();
  };

  const save = async () => {
    setIsAsked(true);
    if (isUnnamed || isWrong || isBusy) return;
    setIsBusy(true);
    setFailed(undefined);
    const id = tried || v4();
    write({ deal: id });
    const money = amount === null ? null : { amount, currency: 'SEK' };
    try {
      await scope.make(
        'deal',
        { name: name.trim(), amount: money, contact: person },
        id,
      );
    } catch (error) {
      setFailed(word(sentence(error)));
      setIsBusy(false);

      return;
    }
    letGo();
    enqueueToast({ status: 'success', children: t`The deal is saved` });
    open(id);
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
      {saved && <Saved {...saved} open={open} />}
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
