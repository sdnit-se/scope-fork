import { styled } from '@linaria/react';
import { Trans } from '@lingui/react/macro';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { themeCssVariables } from 'twenty-ui/theme';

import { UnavailableFilePreview } from '@/activities/files/components/UnavailableFilePreview';
import { fileAddress, type KeptFile } from '@/file/files';
import {
  type Open,
  openPdf,
  openSheets,
  openSlides,
  openText,
} from '@/file/open';
import {
  type CsvPreviewData,
  fetchCsvPreview,
} from '@/file/utils/fetchCsvPreview';

const StyledContainer = styled.div`
  background: ${themeCssVariables.background.secondary};
  display: flex;
  flex-direction: column;
  height: calc(100vh / var(--t-zoom, 1) - 200px);
  min-height: 500px;
  overflow: auto;
  position: relative;
  width: 100%;

  > iframe,
  > video {
    border: 0;
    flex: 1;
    min-height: 0;
    width: 100%;
  }

  > img {
    margin: auto;
    max-height: 100%;
    max-width: 100%;
    object-fit: contain;
  }

  > audio {
    margin: auto;
    width: 80%;
  }
`;

const StyledBox = styled.div`
  flex: 1;
  min-height: 0;
  position: relative;
  width: 100%;
`;

const StyledText = styled.pre`
  color: ${themeCssVariables.font.color.primary};
  font-family: ${themeCssVariables.code.font.family};
  font-size: ${themeCssVariables.font.size.sm};
  margin: 0;
  padding: ${themeCssVariables.spacing[4]};
  user-select: text;
  white-space: pre-wrap;
  word-break: break-word;
`;

const StyledTable = styled.table`
  background: ${themeCssVariables.background.primary};
  border-collapse: collapse;
  font-size: ${themeCssVariables.font.size.sm};
  text-align: left;
  width: 100%;

  th {
    border-bottom: 1px solid ${themeCssVariables.border.color.light};
    color: ${themeCssVariables.font.color.tertiary};
    font-weight: ${themeCssVariables.font.weight.medium};
    height: ${themeCssVariables.spacing[8]};
    padding: 0 ${themeCssVariables.spacing[2]};
  }

  td {
    color: ${themeCssVariables.font.color.secondary};
    height: ${themeCssVariables.spacing[8]};
    max-width: 200px;
    overflow: hidden;
    padding: 0 ${themeCssVariables.spacing[2]};
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  tbody tr {
    border-bottom: 1px solid ${themeCssVariables.border.color.light};
  }

  tbody tr:hover {
    background-color: ${themeCssVariables.background.transparent.light};
  }
`;

const LARGEST_TEXT = 1_000_000;

/** A page of somebody else's. It runs nothing and asks nobody outside for a picture that would tell them who reads it. */
const harmless = (page: string) =>
  `<meta http-equiv="content-security-policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">${page}`;

type ShownProps = { file: KeptFile; sorry: () => void };

const Drawn = ({ file, sorry, open }: ShownProps & { open: Open }) => {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const here = document.createElement('div');
    here.style.cssText = 'position: absolute; inset: 0;';
    box.current?.append(here);
    let gone = false;
    let close = () => {};
    open(here, file).then(
      (end) => {
        close = end;
        if (gone) end();
      },
      (e) => {
        console.error(e);
        if (!gone) sorry();
      },
    );
    return () => {
      gone = true;
      close();
      here.remove();
    };
    // `sorry` is another function each time and always does the same.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [file.id, open]);

  return <StyledBox ref={box} />;
};

const Read = <T,>({
  file,
  sorry,
  read,
  children,
}: ShownProps & {
  read: (address: string) => Promise<T>;
  children: (what: T) => ReactNode;
}) => {
  const [what, setWhat] = useState<T>();
  useEffect(() => {
    read(fileAddress(file.id)).then(setWhat, sorry);
    // oxlint-disable-next-line react/exhaustive-deps
  }, [file.id]);
  return what === undefined ? null : children(what);
};

const text = async (address: string) => {
  const answer = await fetch(address);
  if (!answer.ok) throw new Error(`${answer.status}`);
  const whole = await answer.text();
  return whole.length > LARGEST_TEXT
    ? `${whole.slice(0, LARGEST_TEXT)}\n…`
    : whole;
};

const OFFICE = 'application/vnd.openxmlformats-officedocument';
const OPEN = 'application/vnd.oasis.opendocument';
const OPENERS: Record<string, Open> = {
  'application/pdf': openPdf,
  [`${OFFICE}.wordprocessingml.document`]: openText,
  'application/msword': openText,
  [`${OPEN}.text`]: openText,
  [`${OFFICE}.presentationml.presentation`]: openSlides,
  'application/vnd.ms-powerpoint': openSlides,
  [`${OPEN}.presentation`]: openSlides,
  [`${OFFICE}.spreadsheetml.sheet`]: openSheets,
  'application/vnd.ms-excel': openSheets,
  [`${OPEN}.spreadsheet`]: openSheets,
};
const PICTURES = /^image\/(png|jpeg|gif|webp|bmp|avif|x-icon)$/;
const TEXTS = /^(text\/|message\/|application\/(json|xml)$)/;

/** What the file holds decides how it is shown. Everything is drawn here in the browser, and nobody outside is asked to. */
const shown = (file: KeptFile, sorry: () => void) => {
  const type = file.type ?? '';
  const address = fileAddress(file.id);
  if (type in OPENERS)
    return <Drawn file={file} sorry={sorry} open={OPENERS[type]} />;
  if (PICTURES.test(type))
    return <img src={address} alt={file.name ?? ''} onError={sorry} />;
  if (type.startsWith('video/'))
    return <video controls src={address} onError={sorry} />;
  if (type.startsWith('audio/'))
    return <audio controls src={address} onError={sorry} />;
  if (type === 'text/csv')
    return (
      <Read<CsvPreviewData> file={file} sorry={sorry} read={fetchCsvPreview}>
        {({ headers, rows }) => (
          <StyledTable>
            <thead>
              <tr>
                {headers.map((header, column) => (
                  <th key={column}>{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index}>
                  {row.map((cell, column) => (
                    <td key={column}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </StyledTable>
        )}
      </Read>
    );
  if (type === 'text/html')
    return (
      <Read<string> file={file} sorry={sorry} read={text}>
        {(page) => (
          <iframe sandbox="" srcDoc={harmless(page)} title={file.name ?? ''} />
        )}
      </Read>
    );
  if (TEXTS.test(type))
    return (
      <Read<string> file={file} sorry={sorry} read={text}>
        {(words) => <StyledText>{words}</StyledText>}
      </Read>
    );
  return null;
};

export const DocumentViewer = ({ file }: { file: KeptFile }) => {
  const [failed, setFailed] = useState(false);
  const what = failed ? null : shown(file, () => setFailed(true));

  return (
    <StyledContainer>
      {what ?? (
        <UnavailableFilePreview
          file={file}
          message={
            failed ? (
              <Trans>
                This file could not be shown. Please download it to view it.
              </Trans>
            ) : (
              <Trans>
                This file type cannot be previewed. Please download the file to
                view it.
              </Trans>
            )
          }
        />
      )}
    </StyledContainer>
  );
};
