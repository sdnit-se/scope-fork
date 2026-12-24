import { type BlockProps } from '~/areas/area';

export default function Depth({ block, row }: BlockProps) {
  return (
    <p>
      {String(row.name)}, {String(block.of)}: 3 m
    </p>
  );
}
