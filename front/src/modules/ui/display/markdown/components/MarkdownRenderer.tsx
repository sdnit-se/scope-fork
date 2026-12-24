import {
  StyledParagraph,
  StyledTableScrollContainer,
} from '@/ui/display/markdown/components/LazyMarkdownRendererStyledComponents';
import { MarkdownCodeBlock } from '@/ui/display/markdown/components/MarkdownCodeBlock';
import { getSafeUrl } from 'twenty-shared/utils';
import { lazyWithPreload } from '~/utils/lazyWithPreload';

const MARKDOWN_COMPONENTS = {
  table: ({ children }: { children?: React.ReactNode }) => (
    <StyledTableScrollContainer>
      <table>{children}</table>
    </StyledTableScrollContainer>
  ),
  p: StyledParagraph,
  a: ({
    children,
    href,
    title,
  }: {
    children?: React.ReactNode;
    href?: string;
    title?: string;
  }) => (
    <a
      className="markdown-link"
      href={getSafeUrl(href)}
      title={title}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
    </a>
  ),
  code: ({
    className,
    children,
  }: {
    className?: string;
    children?: React.ReactNode;
  }) => <code className={className}>{children}</code>,
  pre: ({ children }: { children?: React.ReactNode }) => (
    <MarkdownCodeBlock>{children}</MarkdownCodeBlock>
  ),
  img: ({
    src,
    alt,
    title,
  }: {
    src?: string;
    alt?: string;
    title?: string;
  }) => <img className="markdown-image" src={src} alt={alt} title={title} />,
};

const MARKDOWN_COMPONENTS_WITHOUT_IMAGES = {
  ...MARKDOWN_COMPONENTS,
  img: () => null,
};

type MarkdownRendererProps = {
  children: string;
  noImage?: boolean;
};

export const MarkdownRenderer = lazyWithPreload<MarkdownRendererProps>(
  async () => {
    const [{ default: Markdown }, { default: remarkGfm }] = await Promise.all([
      import('react-markdown'),
      import('remark-gfm'),
    ]);

    const remarkPlugins = [remarkGfm];

    return {
      default: ({ children, noImage }: MarkdownRendererProps) => (
        <Markdown
          remarkPlugins={remarkPlugins}
          components={
            noImage ? MARKDOWN_COMPONENTS_WITHOUT_IMAGES : MARKDOWN_COMPONENTS
          }
        >
          {children}
        </Markdown>
      ),
    };
  },
);
