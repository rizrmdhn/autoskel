import type { SkeletonRect } from '@rizrmdhn/autoskel-web';

/** Counts what the last scan found. */
export function ScanInspector({ rects }: { rects: SkeletonRect[] }) {
  const counts = { card: 0, text: 0, media: 0, control: 0, block: 0 };
  for (const { role } of rects) counts[role === 'circle' ? 'block' : role] += 1;

  return (
    <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
      <span>Last scan: {rects.length} bones</span>
      <span>Cards: {counts.card}</span>
      <span>Text lines: {counts.text}</span>
      <span>Media: {counts.media}</span>
      <span>Controls and badges: {counts.control}</span>
      <span>Blocks: {counts.block}</span>
    </p>
  );
}
