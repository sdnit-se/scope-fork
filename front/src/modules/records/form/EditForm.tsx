import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useAtomValue } from 'jotai';
import { useContext, useState } from 'react';
import { type Kind, scope } from 'scope';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { type Group } from '@/records/arrange/changes';
import { FieldsEditor } from '@/records/arrange/FieldsEditor';
import { kindsState, useKind } from '@/records/kinds';
import { askedBy } from '@/records/page/layout';
import {
  pageChanges,
  pageKey,
  pagesState,
  useLayout,
} from '@/records/page/pages';
import { useSorry } from '@/records/useSave';
import { useSidePanelHistory } from '@/side-panel/hooks/useSidePanelHistory';
import { SidePanelPageComponentInstanceContext } from '@/side-panel/states/contexts/SidePanelPageComponentInstanceContext';
import { SidePanelFooter } from '@/ui/layout/side-panel/components/SidePanelFooter';

const StyledPage = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
`;

const StyledFields = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: ${themeCssVariables.spacing[4]};
`;

const Fields = ({ kind }: { kind: Kind }) => {
  const kinds = useAtomValue(kindsState);
  // As they were when somebody began.
  const [pages] = useState(useAtomValue(pagesState));
  const sorry = useSorry();
  const { goBackFromSidePanel } = useSidePanelHistory();
  const { shown, others } = askedBy(useLayout(kind, 'form'), kind);
  const [{ groups, hidden }, setFields] = useState<{
    groups: Group[];
    hidden: string[];
  }>({ groups: [{ fields: shown }], hidden: others });
  const [isSaving, setIsSaving] = useState(false);

  const save = async () => {
    setIsSaving(true);
    try {
      const layout = {
        tabs: [
          {
            id: 'new',
            title: 'New',
            blocks: [{ id: 'fields', type: 'fields', rest: 'more', groups }],
          },
        ],
      };
      await scope.change(
        pageChanges({ [pageKey('form', kind.name)]: layout }, pages, kinds),
      );
      goBackFromSidePanel();
    } catch (error) {
      sorry(error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <StyledPage>
      <StyledFields>
        <FieldsEditor
          kind={kind}
          groups={groups}
          hidden={hidden}
          onChange={setFields}
        />
      </StyledFields>
      <SidePanelFooter
        actions={[
          <Button
            key="cancel"
            size="sm"
            onClick={goBackFromSidePanel}
          >{t`Cancel`}</Button>,
          <Button
            key="save"
            size="sm"
            variant="solid"
            color="accent"
            loading={isSaving}
            onClick={() => void save()}
          >{t`Save`}</Button>,
        ]}
      />
    </StyledPage>
  );
};

/** What the form for a new record of a kind asks for, for whoever may arrange pages. The panel knows it as `form.deal`. */
export const EditForm = () => {
  const page = useContext(SidePanelPageComponentInstanceContext)?.instanceId;
  const kind = useKind(page?.split('.')[1]);

  return kind && <Fields kind={kind} />;
};
