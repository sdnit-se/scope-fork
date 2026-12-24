import { type FileCategory } from 'twenty-shared/types';

const ENDINGS: Record<Exclude<FileCategory, 'OTHER'>, string> = {
  IMAGE: 'jpg jpeg png gif bmp svg webp ico tif tiff heic heif avif',
  VIDEO: 'mp4 avi mov wmv flv mkv webm m4v mpg mpeg',
  AUDIO: 'mp3 wav ogg flac m4a wma aac',
  ARCHIVE: 'zip rar 7z tar gz bz2 xz iso',
  SPREADSHEET: 'xls xlsx xlsm xlsb xltx csv tsv ods numbers',
  PRESENTATION: 'ppt pptx potx odp key',
  TEXT_DOCUMENT: 'doc docx docm dot dotx txt rtf odt pdf md tex pages',
};

/** The ending of a name in small letters, without the dot. */
export const endingOf = (name: string) =>
  name.includes('.') ? (name.split('.').at(-1) ?? '').toLowerCase() : '';

/** What sort of file it is, for its icon and colour. */
export const fileCategory = (name: string): FileCategory =>
  (Object.keys(ENDINGS) as (keyof typeof ENDINGS)[]).find((category) =>
    ENDINGS[category].split(' ').includes(endingOf(name)),
  ) ?? 'OTHER';
