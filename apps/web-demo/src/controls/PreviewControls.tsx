import type { SkeletonAnimation } from '@rizrmdhn/autoskel-web';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { getWidthLabel, MAX_WIDTH, type PreviewWidth } from './preview-width';

const WIDTH_PRESETS = ['full', '1024', '720', '375'] as const;

interface PreviewControlsProps {
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
  animation: SkeletonAnimation;
  onAnimationChange: (animation: SkeletonAnimation) => void;
  width: PreviewWidth;
  onWidthChange: (width: PreviewWidth) => void;
}

export function PreviewControls({
  loading,
  onLoadingChange,
  animation,
  onAnimationChange,
  width,
  onWidthChange,
}: PreviewControlsProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button size="sm" onClick={() => onLoadingChange(!loading)}>
        {loading ? 'Show content' : 'Show skeleton'}
      </Button>

      <Select
        value={animation}
        onValueChange={(next) => onAnimationChange(next as SkeletonAnimation)}
      >
        <SelectTrigger size="sm" aria-label="Animation">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          <SelectItem value="shimmer">Shimmer</SelectItem>
          <SelectItem value="pulse">Pulse</SelectItem>
          <SelectItem value="none">Static</SelectItem>
        </SelectContent>
      </Select>

      {/* A phone has no room to change the width. */}
      <div className="hidden flex-wrap items-center gap-3 sm:flex">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          spacing={0}
          aria-label="Preview width"
          value={String(width)}
          onValueChange={(next) => next && onWidthChange(next === 'full' ? 'full' : Number(next))}
        >
          {WIDTH_PRESETS.map((preset) => (
            <ToggleGroupItem key={preset} value={preset}>
              {preset === 'full' ? 'Full' : `${preset}px`}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Slider
          className="w-36"
          min={320}
          max={MAX_WIDTH}
          step={1}
          value={[width === 'full' ? MAX_WIDTH : width]}
          onValueChange={([next]) => next !== undefined && onWidthChange(next)}
          aria-label="Preview container width"
        />
        <Badge variant="secondary" className="tabular-nums">
          {getWidthLabel(width)}
        </Badge>
      </div>
    </div>
  );
}
