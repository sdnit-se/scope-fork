import { i18n } from '@lingui/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Tooltip } from 'twenty-ui/primitives/surfaces';

import { FieldDescriptionTooltip } from '@/object-record/record-field/ui/components/FieldDescriptionTooltip';
import { FieldDescriptionTooltipProvider } from '@/object-record/record-field/ui/components/FieldDescriptionTooltipProvider';
import { words } from '~/areas/swedish';

describe('FieldDescriptionTooltip', () => {
  it('uses its shared provider through a disabled tooltip', async () => {
    const user = userEvent.setup();

    render(
      <FieldDescriptionTooltipProvider>
        <Tooltip content="Inline field" disabled>
          <div>
            <FieldDescriptionTooltip
              label="Company"
              description="Legal company name"
            />
          </div>
        </Tooltip>
      </FieldDescriptionTooltipProvider>,
    );

    await user.tab();

    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Legal company name',
    );
  });

  it('says in Swedish what a field of Scope holds', async () => {
    i18n.loadAndActivate({ locale: 'sv-SE', messages: words });
    render(
      <FieldDescriptionTooltipProvider>
        <FieldDescriptionTooltip
          label="Vald säljare"
          description="Empty means that the contact follows the account owner."
        />
      </FieldDescriptionTooltipProvider>,
    );

    await userEvent.setup().tab();

    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Tomt betyder att kontakten följer kontoinnehavaren.',
    );
  });
});
