import { type Block } from '@/records/page/layout';
import { type Chart } from '~/areas/dashboards/layout';
import { ChartSettings } from '~/areas/dashboards/Settings';

type ChartOnPageProps = {
  block: Block;
  onBlock: (next: Partial<Block>) => void;
};

/** The settings of a chart that stands on the page of a record. */
export default function ChartOnPage({ block, onBlock }: ChartOnPageProps) {
  return (
    <ChartSettings
      chart={block as unknown as Chart}
      onChart={(next) => onBlock(next as Partial<Block>)}
    />
  );
}
