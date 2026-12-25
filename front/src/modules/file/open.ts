import { fileAddress, type KeptFile } from '@/file/files';

/** Draws a file in a box and gives what ends that. Each of them brings its program with it only when somebody opens such a file. */
export type Open = (box: HTMLDivElement, file: KeptFile) => Promise<() => void>;

/** Something that draws by itself, in the middle of a grey desk. */
const DESK = { background: 'transparent', gap: 16 };

const bytesOf = async (file: KeptFile) => {
  const answer = await fetch(fileAddress(file.id));
  if (!answer.ok) throw new Error(`${answer.status}`);
  return answer.arrayBuffer();
};

export const openPdf: Open = async (box, file) => {
  // The one named `legacy` brings along what Safari before 26.2 and Firefox before 144 do not have yet.
  // What draws the pages looks for the library when it is loaded, so that comes first.
  const { getDocument, GlobalWorkerOptions } = await import(
    'pdfjs-dist/legacy/build/pdf.mjs'
  );
  const [viewers, worker] = await Promise.all([
    import('pdfjs-dist/legacy/web/pdf_viewer.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
    import('pdfjs-dist/legacy/web/pdf_viewer.css'),
  ]);
  GlobalWorkerOptions.workerSrc = worker.default;
  // Fonts, letters of other scripts and pictures that some files need are ours too. See `vite.config.ts`.
  const task = getDocument({
    url: fileAddress(file.id),
    cMapUrl: '/pdf/cmaps/',
    standardFontDataUrl: '/pdf/standard_fonts/',
    wasmUrl: '/pdf/wasm/',
    iccUrl: '/pdf/iccs/',
  });
  const document = await task.promise;
  const container = window.document.createElement('div');
  container.style.cssText = 'position: absolute; inset: 0; overflow: auto;';
  container.append(window.document.createElement('div'));
  container.children[0].className = 'pdfViewer';
  box.append(container);
  const eventBus = new viewers.EventBus();
  // By itself it opens a website in place of Scope.
  const linkService = new viewers.PDFLinkService({
    eventBus,
    externalLinkTarget: viewers.LinkTarget.BLANK,
  });
  const viewer = new viewers.PDFViewer({ container, eventBus, linkService });
  linkService.setViewer(viewer);
  eventBus.on('pagesinit', () => {
    viewer.currentScaleValue = 'auto';
  });
  viewer.setDocument(document);
  linkService.setDocument(document);
  return () => {
    void task.destroy();
    container.remove();
  };
};

/** Word, and what LibreOffice writes instead. */
export const openText: Open = async (box, file) => {
  const [{ DocxScrollViewer }, { legacyDoc }, { odt }] = await Promise.all([
    import('@silurus/ooxml/docx'),
    import('@silurus/ooxml-legacy-office/doc'),
    import('@silurus/ooxml-opendocument/odt'),
  ]);
  const viewer = new DocxScrollViewer(box, {
    ...DESK,
    enableTextSelection: true,
    legacyDoc,
    odt,
  });
  await viewer.load(await bytesOf(file));
  return () => viewer.destroy();
};

export const openSlides: Open = async (box, file) => {
  const [{ PptxScrollViewer }, { legacyPpt }, { odp }] = await Promise.all([
    import('@silurus/ooxml/pptx'),
    import('@silurus/ooxml-legacy-office/ppt'),
    import('@silurus/ooxml-opendocument/odp'),
  ]);
  const viewer = new PptxScrollViewer(box, {
    ...DESK,
    enableTextSelection: true,
    legacyPpt,
    odp,
  });
  await viewer.load(await bytesOf(file));
  return () => viewer.destroy();
};

export const openSheets: Open = async (box, file) => {
  const [{ XlsxViewer }, { legacyXls }, { ods }] = await Promise.all([
    import('@silurus/ooxml/xlsx'),
    import('@silurus/ooxml-legacy-office/xls'),
    import('@silurus/ooxml-opendocument/ods'),
  ]);
  const viewer = new XlsxViewer(box, { legacyXls, ods });
  await viewer.load(await bytesOf(file));
  return () => viewer.destroy();
};
