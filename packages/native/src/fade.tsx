'use client';

import { Component, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import type { ParsedColor, SkeletonBoneRole } from '@rizrmdhn/autoskel-core';
import { SurfaceContext } from './surface.js';
import type { RNPrimitives, RNStyle, ShimmerRenderer } from './types.js';

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The part of the DOM API that refs have in React Native 0.82 and newer, and on the web. */
export interface MeasurableNode {
  getBoundingClientRect?: () => Rect;
  parentElement: MeasurableNode | null;
  nextElementSibling: MeasurableNode | null;
  tagName: string;
}

export interface FadingBone {
  role: SkeletonBoneRole;
  borderRadius: number;
  renderShimmer?: ShimmerRenderer;
  /** From `SurfaceContext`, because the copy is drawn outside the card. */
  surfaceColor: ParsedColor | null;
  /** Drawn by `renderShimmer`, which takes no ref, so the node is an empty view in front of it. */
  isMarker: boolean;
}

/** The bones on screen, so they can be measured when loading ends. */
export type FadingBones = Map<MeasurableNode, FadingBone>;

type BoneCopy = Rect & Omit<FadingBone, 'isMarker'>;

interface FadeLayerProps {
  loading: boolean;
  fading: boolean;
  duration: number;
  bones: FadingBones;
}

const LAYER_STYLE: RNStyle = {
  position: 'absolute',
  top: 0,
  left: 0,
  width: 1,
  height: 1,
  zIndex: 1,
  // On Android, a card with a shadow is drawn over siblings with less elevation.
  elevation: 24,
};

declare const getComputedStyle: ((node: unknown) => { overflowX: string }) | undefined;

function clipsChildren(node: MeasurableNode): boolean {
  if (typeof getComputedStyle === 'function') {
    return /auto|scroll|hidden|clip/.test(getComputedStyle(node).overflowX);
  }
  return node.tagName.includes('ScrollView');
}

function intersect(a: Rect, b: Rect): Rect {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return {
    x,
    y,
    width: Math.min(a.x + a.width, b.x + b.width) - x,
    height: Math.min(a.y + a.height, b.y + b.height) - y,
  };
}

/** Relative to `layer`, without the parts that are scrolled out of view. */
function copyBones(layer: MeasurableNode | null, bones: FadingBones): BoneCopy[] {
  const origin = layer?.getBoundingClientRect?.();
  if (!origin) return [];

  const clips = new Map<MeasurableNode, Rect | null>();
  const getClip = (node: MeasurableNode): Rect | null => {
    let clip = clips.get(node);
    if (clip === undefined) {
      clip = (clipsChildren(node) && node.getBoundingClientRect?.()) || null;
      clips.set(node, clip);
    }
    return clip;
  };

  const copies: BoneCopy[] = [];
  bones.forEach(({ isMarker, ...bone }, node) => {
    let rect = (isMarker ? node.nextElementSibling : node)?.getBoundingClientRect?.();
    for (let parent = node.parentElement; rect && parent; parent = parent.parentElement) {
      const clip = getClip(parent);
      if (clip) rect = intersect(rect, clip);
    }
    if (!rect || !(rect.width > 0 && rect.height > 0)) return;
    copies.push({
      ...bone,
      x: rect.x - origin.x,
      y: rect.y - origin.y,
      width: rect.width,
      height: rect.height,
    });
  });
  return copies;
}

/**
 * Fades copies of the bones out over the content. The bones themselves are gone by then, because
 * they are replaced by the real components. Draws nothing where refs cannot be measured at once.
 */
export function createFadeLayer(
  rn: RNPrimitives,
  SkeletonBone: ComponentType<{
    role: SkeletonBoneRole;
    width: number;
    height: number;
    borderRadius: number;
    renderShimmer?: ShimmerRenderer;
    style: RNStyle;
  }>,
) {
  function FadeOut({ duration, children }: { duration: number; children: ReactNode }) {
    const [opacity] = useState(() => new rn.Animated.Value(1));
    useEffect(() => {
      const animation = rn.Animated.timing(opacity, { toValue: 0, duration, useNativeDriver: true });
      animation.start();
      return () => animation.stop();
    }, [opacity, duration]);
    return (
      <rn.Animated.View style={{ position: 'absolute', opacity }}>{children}</rn.Animated.View>
    );
  }

  // A class, because only `getSnapshotBeforeUpdate` runs while the bones are still there.
  return class FadeLayer extends Component<FadeLayerProps, { copies: BoneCopy[] }> {
    static displayName = 'AutoSkeletonFadeLayer';
    state = { copies: [] as BoneCopy[] };
    layer: MeasurableNode | null = null;
    setLayer = (node: MeasurableNode | null) => {
      this.layer = node;
    };

    getSnapshotBeforeUpdate(prev: FadeLayerProps): BoneCopy[] | null {
      const ended = prev.loading && !this.props.loading && this.props.fading;
      return ended ? copyBones(this.layer, this.props.bones) : null;
    }

    componentDidUpdate(_props: FadeLayerProps, _state: unknown, copies: BoneCopy[] | null) {
      // Rendered before the next frame, so the content is never seen without the copies.
      if (copies) this.setState({ copies });
    }

    render() {
      const { loading, fading, duration } = this.props;
      const { copies } = this.state;
      if (!loading && !fading) return null;
      return (
        <rn.View ref={this.setLayer} pointerEvents="none" aria-hidden={true} style={LAYER_STYLE}>
          {fading && copies.length > 0 && (
            <FadeOut duration={duration}>
              {copies.map(({ x, y, surfaceColor, ...bone }, index) => (
                <SurfaceContext.Provider key={index} value={surfaceColor}>
                  <SkeletonBone {...bone} style={{ position: 'absolute', left: x, top: y }} />
                </SurfaceContext.Provider>
              ))}
            </FadeOut>
          )}
        </rn.View>
      );
    }
  };
}
