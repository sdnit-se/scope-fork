import { type FileCategory } from 'twenty-shared/types';
import {
  type IconComponent,
  IconFile,
  IconFileText,
  IconFileZip,
  IconHeadphones,
  IconPhoto,
  IconPresentation,
  IconTable,
  IconVideo,
} from 'twenty-ui/icon';
import { type ThemeColor } from 'twenty-ui/theme';

export const FILE_LOOKS: Record<
  FileCategory,
  { Icon: IconComponent; color: ThemeColor }
> = {
  ARCHIVE: { Icon: IconFileZip, color: 'gray' },
  AUDIO: { Icon: IconHeadphones, color: 'pink' },
  IMAGE: { Icon: IconPhoto, color: 'amber' },
  PRESENTATION: { Icon: IconPresentation, color: 'orange' },
  SPREADSHEET: { Icon: IconTable, color: 'turquoise' },
  TEXT_DOCUMENT: { Icon: IconFileText, color: 'blue' },
  VIDEO: { Icon: IconVideo, color: 'purple' },
  OTHER: { Icon: IconFile, color: 'gray' },
};
