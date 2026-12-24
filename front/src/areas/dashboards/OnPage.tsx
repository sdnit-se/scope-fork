import { type BlockProps } from '~/areas/area';
import { Chart } from '~/areas/dashboards/Chart';
import { type Block } from '~/areas/dashboards/layout';
import { Text } from '~/areas/dashboards/Text';
import { Web } from '~/areas/dashboards/Web';

/** A chart, a text or a page from the web that stands on the page of a record. */
export default function OnPage({ block: kept, onBlock }: BlockProps) {
  const block = kept as unknown as Block;
  switch (block.type) {
    case 'chart':
      return <Chart chart={block} />;
    case 'text':
      return (
        <Text
          id={block.id}
          body={block.body}
          onWrite={onBlock && ((body) => onBlock({ body }))}
        />
      );
    case 'web':
      return <Web web={block} />;
    default:
      return null;
  }
}
