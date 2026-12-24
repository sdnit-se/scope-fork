import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type IdentifierChipGeneratorPerObject } from '@/object-metadata/contexts/PreComputedChipGeneratorsContext';
import { type ObjectRecord } from '@/object-record/types/ObjectRecord';
import { type useScopeListPhotos } from '@/scope-list/hooks/useScopeListPhotos';
import { type ThemeType } from 'twenty-ui/theme';

export type ScopeListCellContext = {
  objectMetadataItem: EnrichedObjectMetadataItem;
  objectMetadataItems: EnrichedObjectMetadataItem[];
  workspaceMemberById: Map<string, ObjectRecord>;
  identifierChipGeneratorPerObject: IdentifierChipGeneratorPerObject;
  isTimeZoneShown: boolean;
  theme: ThemeType;
  photos: ReturnType<typeof useScopeListPhotos>;
  openEmail: (email: string) => void;
  indexIdentifierUrl: (recordId: string) => string;
  openRelatedRecord: (objectNameSingular: string, recordId: string) => void;
};
