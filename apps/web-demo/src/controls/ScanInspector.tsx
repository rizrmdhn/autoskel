import type { SkeletonRect } from '@rizrmdhn/autoskel-web';

/** Counts what the last scan found. */
export function ScanInspector({ rects }: { rects: SkeletonRect[] }) {
  const counts = { card: 0, text: 0, media: 0, control: 0, block: 0 };
  for (const { role } of rects) counts[role === 'circle' ? 'block' : role] += 1;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border px-4 py-2.5 text-xs text-muted-foreground">
      <strong className="text-foreground">DOM Scanner Inspector:</strong>
      <span>Cards: <b>{counts.card}</b></span>
      <span>Text lines: <b>{counts.text}</b></span>
      <span>Media: <b>{counts.media}</b></span>
      <span>Controls / Badges: <b>{counts.control}</b></span>
      <span>Empty Blocks: <b>{counts.block}</b></span>
      <span className="ml-auto">Total rects: {rects.length}</span>
    </div>
  );
}
