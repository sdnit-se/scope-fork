import { useLingui } from '@lingui/react/macro';
import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Dropdown } from 'twenty-ui/components/navigation';
import {
  type ApiKeyForRole,
  GetApiKeysDocument,
} from '~/generated-metadata/graphql';
import { normalizeSearchText } from 'twenty-ui/utilities';

type SettingsRoleAssignmentEntityPickerDropdownProps = {
  excludedIds: string[];
  onSelect: (entity: ApiKeyForRole) => void;
};

export const SettingsRoleAssignmentEntityPickerDropdown = ({
  excludedIds,
  onSelect,
}: SettingsRoleAssignmentEntityPickerDropdownProps) => {
  const [searchFilter, setSearchFilter] = useState('');
  const { t } = useLingui();

  const { data: apiKeysData, loading } = useQuery(GetApiKeysDocument);

  const placeholder = t`Search API keys`;

  const filteredEntities = useMemo(() => {
    const searchTerm = normalizeSearchText(searchFilter);

    return (apiKeysData?.apiKeys ?? []).filter(
      (apiKey) =>
        !excludedIds.includes(apiKey.id) &&
        normalizeSearchText(apiKey.name).includes(searchTerm),
    );
  }, [apiKeysData?.apiKeys, searchFilter, excludedIds]);

  return (
    <>
      <Dropdown.Search
        value={searchFilter}
        onValueChange={setSearchFilter}
        placeholder={placeholder}
        aria-label={placeholder}
      />
      <Dropdown.Separator />
      <Dropdown.Section scrollable>
        {loading && <Dropdown.Loading>{t`Loading...`}</Dropdown.Loading>}
        {!loading && filteredEntities.length === 0 && (
          <Dropdown.Empty>
            {searchFilter !== ''
              ? t`No API keys match your search`
              : t`No API keys available`}
          </Dropdown.Empty>
        )}
        {!loading &&
          filteredEntities.map((apiKey) => (
            <Dropdown.ActionItem
              key={apiKey.id}
              onClick={() =>
                onSelect({
                  __typename: 'ApiKeyForRole',
                  id: apiKey.id,
                  name: apiKey.name,
                  expiresAt: apiKey.expiresAt,
                  revokedAt: apiKey.revokedAt,
                })
              }
            >
              {apiKey.name}
            </Dropdown.ActionItem>
          ))}
      </Dropdown.Section>
    </>
  );
};
