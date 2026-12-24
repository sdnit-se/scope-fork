import { type PageLayoutWidget } from '@/page-layout/types/PageLayoutWidget';
import { Chart } from '~/areas/dashboards/Chart';
import { type Block } from '~/areas/dashboards/layout';
import { Text } from '~/areas/dashboards/Text';
import { Web } from '~/areas/dashboards/Web';

/** A chart, a text or a page from the web that stands on the page of a record. */
export default function OnPage({ widget }: { widget: PageLayoutWidget }) {
  const block = {
    ...(widget.configuration as object),
    id: widget.id,
    title: widget.title,
    type: String(widget.type).toLowerCase(),
  } as Block;
  switch (block.type) {
    case 'chart':
      return <Chart chart={block} />;
    case 'text':
      return <Text id={block.id} body={block.body} />;
    case 'web':
      return <Web web={block} />;
    default:
      return null;
  }
}
