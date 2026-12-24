import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createStore, Provider as JotaiProvider } from 'jotai';
import { ThemeProvider } from 'twenty-ui/theme';

import { FieldsWidgetGroupContainer } from '@/page-layout/widgets/fields/components/FieldsWidgetGroupContainer';
import { fieldsWidgetGroupExpandedByKeyState } from '@/page-layout/widgets/fields/states/fieldsWidgetGroupExpandedByKeyState';

const STORAGE_KEY = 'fieldsWidgetGroupExpandedByKeyState';

const renderGroup = (
  props: {
    title: string;
    defaultExpanded?: boolean;
    persistenceKey?: string;
  },
  store = createStore(),
) =>
  render(
    <JotaiProvider store={store}>
      <ThemeProvider colorScheme="light">
        <FieldsWidgetGroupContainer
          title={props.title}
          defaultExpanded={props.defaultExpanded}
          persistenceKey={props.persistenceKey}
        >
          <div>Field content</div>
        </FieldsWidgetGroupContainer>
      </ThemeProvider>
    </JotaiProvider>,
  );

describe('FieldsWidgetGroupContainer', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('persists collapsed state across remounts and fresh stores', async () => {
    const firstRender = renderGroup({
      title: 'Fakturering',
      persistenceKey: 'member-1:widget-company:group-fakturering',
    });

    expect(screen.getByText('Field content')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Fakturering'));

    expect(screen.queryByText('Field content')).toBeNull();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')).toEqual({
      'member-1:widget-company:group-fakturering': false,
    });

    firstRender.unmount();

    renderGroup(
      {
        title: 'Fakturering',
        persistenceKey: 'member-1:widget-company:group-fakturering',
      },
      createStore(),
    );

    expect(screen.queryByText('Field content')).toBeNull();
  });

  it('keeps separate groups independent and persists expanding a default-closed group', async () => {
    const store = createStore();

    render(
      <JotaiProvider store={store}>
        <ThemeProvider colorScheme="light">
          <FieldsWidgetGroupContainer
            title="General"
            persistenceKey="member-1:widget-company:group-general"
          >
            <div>General content</div>
          </FieldsWidgetGroupContainer>
          <FieldsWidgetGroupContainer
            title="More (44)"
            defaultExpanded={false}
            persistenceKey="member-1:widget-company:more"
          >
            <div>Hidden content</div>
          </FieldsWidgetGroupContainer>
        </ThemeProvider>
      </JotaiProvider>,
    );

    expect(screen.getByText('General content')).toBeInTheDocument();
    expect(screen.queryByText('Hidden content')).toBeNull();

    await userEvent.click(screen.getByText('More (44)'));

    expect(screen.getByText('General content')).toBeInTheDocument();
    expect(screen.getByText('Hidden content')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')).toEqual({
      'member-1:widget-company:more': true,
    });
  });

  it.each([
    ['broken-string', 'not-an-object'],
    ['array', [true, false]],
    ['non-boolean value', { 'member-1:widget-company:group-general': 'no' }],
  ])(
    'falls back to defaultExpanded when localStorage holds %s',
    (_label, payload) => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));

      const freshStore = createStore();

      renderGroup(
        {
          title: 'General',
          persistenceKey: 'member-1:widget-company:group-general',
        },
        freshStore,
      );

      expect(freshStore.get(fieldsWidgetGroupExpandedByKeyState.atom)).toEqual(
        {},
      );
      expect(screen.getByText('Field content')).toBeInTheDocument();
    },
  );

  it('handles stored JSON null without throwing on render or toggle', async () => {
    localStorage.setItem(STORAGE_KEY, 'null');

    const freshStore = createStore();

    renderGroup(
      {
        title: 'General',
        persistenceKey: 'member-1:widget-company:group-general',
      },
      freshStore,
    );

    expect(screen.getByText('Field content')).toBeInTheDocument();

    await userEvent.click(screen.getByText('General'));

    expect(screen.queryByText('Field content')).toBeNull();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')).toEqual({
      'member-1:widget-company:group-general': false,
    });
  });
});
