/** Width of the preview in pixels, or `full` for all available space. */
export type PreviewWidth = number | 'full';

export const MAX_WIDTH = 1152;

export function getWidthLabel(width: PreviewWidth): string {
  if (width === 'full') return 'Full';
  const device = width < 576 ? 'Mobile' : width < 896 ? 'Tablet' : 'Desktop';
  return `${width}px • ${device}`;
}
