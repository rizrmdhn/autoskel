import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { createNativeAutoSkeleton, createUniwindAdapter, type RNPrimitives, type RNStyle } from './index.js';

function createMockRN(): RNPrimitives {
  const View = ({ children, style, className, onLayout, pointerEvents, ...rest }: Record<string, unknown>) => (
    <div
      data-rn="View"
      data-classname={typeof className === 'string' ? className : undefined}
      data-pointer-events={typeof pointerEvents === 'string' ? pointerEvents : undefined}
      data-style={style ? JSON.stringify(style) : undefined}
      data-skeleton-role={typeof rest['data-skeleton-role'] === 'string' ? rest['data-skeleton-role'] : undefined}
      onClick={() => {
        if (typeof onLayout === 'function') {
          onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 240, height: 60 } } });
        }
      }}
    >
      {children as React.ReactNode}
    </div>
  );
  View.displayName = 'View';

  const Text = ({ children, style, className }: Record<string, unknown>) => (
    <span
      data-rn="Text"
      data-classname={typeof className === 'string' ? className : undefined}
      data-style={style ? JSON.stringify(style) : undefined}
    >
      {children as React.ReactNode}
    </span>
  );
  Text.displayName = 'Text';

  const Image = ({ style, className }: Record<string, unknown>) => (
    <img
      data-rn="Image"
      data-classname={typeof className === 'string' ? className : undefined}
      data-style={style ? JSON.stringify(style) : undefined}
      alt=""
    />
  );
  Image.displayName = 'Image';

  const Pressable = ({ children, style, className, disabled }: Record<string, unknown>) => (
    <button
      type="button"
      data-rn="Pressable"
      data-classname={typeof className === 'string' ? className : undefined}
      data-style={style ? JSON.stringify(style) : undefined}
      disabled={Boolean(disabled)}
    >
      {children as React.ReactNode}
    </button>
  );
  Pressable.displayName = 'Pressable';

  const AnimatedView = ({ style, className, ...rest }: Record<string, unknown>) => (
    <div
      data-rn="AnimatedView"
      data-classname={typeof className === 'string' ? className : undefined}
      data-style={style ? JSON.stringify(style) : undefined}
      data-skeleton-role={typeof rest['data-skeleton-role'] === 'string' ? rest['data-skeleton-role'] : undefined}
    />
  );

  class MockValue {
    value: number;
    constructor(v: number) {
      this.value = v;
    }
  }

  return {
    View,
    Text,
    Image,
    Pressable,
    StyleSheet: {
      flatten: (style) => {
        if (!style) return {};
        if (!Array.isArray(style)) return style;
        return style.reduce<RNStyle>((acc, item) => (item && typeof item === 'object' ? { ...acc, ...item } : acc), {});
      },
    },
    Animated: {
      View: AnimatedView,
      Value: MockValue,
      loop: () => ({ start: vi.fn(), stop: vi.fn() }),
      sequence: () => ({ start: vi.fn(), stop: vi.fn() }),
      timing: () => ({ start: vi.fn(), stop: vi.fn() }),
    },
  };
}

describe('@autoskel/native (StyleSheet, Uniwind & Skel.* primitives)', () => {
  afterEach(() => {
    cleanup();
  });

  it('preserves manual StyleSheet layout chrome on View while converting Image, Text, and Pressable to bones', () => {
    const rn = createMockRN();
    const { AutoSkeleton } = createNativeAutoSkeleton(rn);

    const cardStyle = {
      backgroundColor: '#ffffff',
      borderRadius: 16,
      borderWidth: 1,
      borderColor: '#e2e8f0',
      padding: 16,
    };

    const { container } = render(
      <AutoSkeleton loading={true}>
        <rn.View style={cardStyle}>
          <rn.Image style={{ width: 56, height: 56, borderRadius: 28 }} />
          <rn.Text style={{ fontSize: 18, lineHeight: 24 }}>Manual Style Title</rn.Text>
          <rn.Pressable style={{ backgroundColor: '#2563eb', borderRadius: 10, padding: 12 }}>
            <rn.Text>Action</rn.Text>
          </rn.Pressable>
          <rn.Text skeletonRole="ignore">Skip me</rn.Text>
        </rn.View>
      </AutoSkeleton>,
    );

    const cardEl = container.querySelector('[data-rn="View"][data-skeleton-role="card"]');
    expect(cardEl).not.toBeNull();
    expect(cardEl?.getAttribute('data-pointer-events')).toBe('none');

    const mediaBone = container.querySelector('[data-rn="AnimatedView"][data-skeleton-role="media"]');
    expect(mediaBone).not.toBeNull();
    const mediaStyle = JSON.parse(mediaBone?.getAttribute('data-style') ?? '{}') as RNStyle;
    expect(mediaStyle.width).toBe(56);
    expect(mediaStyle.height).toBe(56);
    expect(mediaStyle.borderRadius).toBe(28);

    const controlBone = container.querySelector('[data-rn="AnimatedView"][data-skeleton-role="control"]');
    expect(controlBone).not.toBeNull();
    const controlStyle = JSON.parse(controlBone?.getAttribute('data-style') ?? '{}') as RNStyle;
    expect(controlStyle.borderRadius).toBe(10);

    // Trigger onLayout on MeasuredTextBone to verify multi-line calculation (60px / 24px ≈ 3 lines)
    const textWrapper = container.querySelector('[data-rn="View"][data-skeleton-role="text-wrapper"]');
    expect(textWrapper).not.toBeNull();
    fireEvent.click(textWrapper!);
    const textBones = container.querySelectorAll('[data-rn="AnimatedView"][data-skeleton-role="text"]');
    expect(textBones.length).toBeGreaterThanOrEqual(2);

    // Ignored element must not appear
    expect(container.textContent).not.toContain('Skip me');
  });

  it('preserves Uniwind className on responsive containers and resolves styles via adapter', () => {
    const rn = createMockRN();
    const { AutoSkeleton } = createNativeAutoSkeleton(rn);

    const mockUseResolveClassNames = vi.fn((cls: string): RNStyle => {
      if (cls.includes('rounded-full')) return { width: 64, height: 64, borderRadius: 9999 };
      if (cls.includes('bg-white')) return { backgroundColor: '#ffffff', borderRadius: 16 };
      if (cls.includes('text-lg')) return { fontSize: 18, lineHeight: 28 };
      return {};
    });

    const adapter = createUniwindAdapter(mockUseResolveClassNames);

    const { container } = render(
      <AutoSkeleton loading={true} resolveClassName={adapter.resolveClassName}>
        <rn.View className="flex-col md:flex-row gap-4 p-4 rounded-2xl bg-white">
          <rn.Image className="w-16 h-16 rounded-full" />
          <rn.Text className="text-lg font-bold">Uniwind Heading</rn.Text>
        </rn.View>
      </AutoSkeleton>,
    );

    expect(mockUseResolveClassNames).toHaveBeenCalled();

    // Container keeps exact responsive Uniwind className intact!
    const cardEl = container.querySelector('[data-rn="View"][data-skeleton-role="card"]');
    expect(cardEl?.getAttribute('data-classname')).toBe(
      'flex-col md:flex-row gap-4 p-4 rounded-2xl bg-white',
    );

    // Media bone preserves className AND gets resolved rounded-full dimensions
    const avatarBone = container.querySelector('[data-rn="AnimatedView"][data-skeleton-role="media"]');
    expect(avatarBone?.getAttribute('data-classname')).toBe('w-16 h-16 rounded-full');
    const avatarStyle = JSON.parse(avatarBone?.getAttribute('data-style') ?? '{}') as RNStyle;
    expect(avatarStyle.width).toBe(64);
    expect(avatarStyle.borderRadius).toBe(9999);
  });

  it('penetrates deep custom RN components using Skel.* context primitives', () => {
    const rn = createMockRN();
    const { AutoSkeleton, Skel } = createNativeAutoSkeleton(rn);

    function NativeProductCard() {
      return (
        <Skel.View className="rounded-xl bg-white p-4">
          <Skel.Image className="w-12 h-12 rounded-lg" />
          <Skel.Text skeletonLines={2}>Deep Product Title</Skel.Text>
          <Skel.Pressable className="rounded-lg bg-blue-600">
            <Skel.Text>Buy</Skel.Text>
          </Skel.Pressable>
        </Skel.View>
      );
    }

    const { container, rerender } = render(
      <AutoSkeleton loading={true}>
        <NativeProductCard />
      </AutoSkeleton>,
    );

    expect(container.querySelector('[data-rn="View"][data-skeleton-role="card"]')).not.toBeNull();
    expect(container.querySelector('[data-rn="AnimatedView"][data-skeleton-role="media"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-rn="AnimatedView"][data-skeleton-role="text"]')).toHaveLength(2);
    expect(container.querySelector('[data-rn="AnimatedView"][data-skeleton-role="control"]')).not.toBeNull();

    // Flipping loading to false renders raw RN components cleanly
    rerender(
      <AutoSkeleton loading={false}>
        <NativeProductCard />
      </AutoSkeleton>,
    );

    expect(container.querySelector('[data-rn="AnimatedView"]')).toBeNull();
    expect(container.querySelector('[data-rn="Image"]')).not.toBeNull();
    expect(container.textContent).toContain('Deep Product Title');
  });
});
