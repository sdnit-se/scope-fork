import { type PageLayoutWidget } from '@/page-layout/types/PageLayoutWidget';

export default function Depth({ widget }: { widget: PageLayoutWidget }) {
  return <p>{widget.title}: 3 m</p>;
}
