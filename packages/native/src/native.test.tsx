import { createContext, StrictMode, useContext, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import {
  createNativeAutoSkeleton,
  createUniwindAdapter,
  type RNPrimitives,
  type RNStyle,
} from './index.js';

const UniwindMockContext = createContext({ dark: false });

function createMockRN() {
  const loopStop = vi.fn();
  const loopStart = vi.fn();
  const loopSpy = vi.fn(() => ({ start: loopStart, stop: loopStop }));
  const timingStart = vi.fn();
  const timingSpy = vi.fn(() => ({ start: timingStart, stop: vi.fn() }));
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

  const AnimatedView = ({ children, style, className, ...rest }: Record<string, unknown>) => (
    <div
      data-rn="AnimatedView"
      data-classname={typeof className === 'string' ? className : undefined}
      data-style={style ? JSON.stringify(style) : undefined}
      data-skeleton-role={typeof rest['data-skeleton-role'] === 'string' ? rest['data-skeleton-role'] : undefined}
    >
      {children as React.ReactNode}
    </div>
  );

  class MockValue {
    value: number;
    constructor(v: number) {
      this.value = v;
    }
  }

  const rn: RNPrimitives = {
    View,
    Text,
    Image,
    Pressable,
    StyleSheet: {
      flatten: (style) => {
        // Like React Native: nothing to flatten gives undefined, not {}.
        if (!style) return undefined;
        if (!Array.isArray(style)) return style;
        return style.reduce<RNStyle>((acc, item) => (item && typeof item === 'object' ? { ...acc, ...item } : acc), {});
      },
    },
    Animated: {
      View: AnimatedView,
      Value: MockValue,
      loop: loopSpy,
      sequence: () => ({ start: vi.fn(), stop: vi.fn() }),
      timing: timingSpy,
    },
  };

  return { rn, loopSpy, loopStart, loopStop, timingSpy };
}

describe('@rizrmdhn/autoskel-native (StyleSheet, Uniwind & Skel.* primitives)', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('fills every bone with boneComponent and stops the built-in animation', () => {
    const { rn, loopStart } = createMockRN();
    const { AutoSkeleton, Skel } = createNativeAutoSkeleton(rn);
    const Bone = () => <i data-testid="bone" />;

    const { getAllByTestId } = render(
      <AutoSkeleton loading boneComponent={Bone}>
        <rn.Image style={{ width: 48, height: 48, borderRadius: 24 }} />
        <Skel.Text>Hello</Skel.Text>
      </AutoSkeleton>,
    );

    const bones = getAllByTestId('bone');
    expect(bones).toHaveLength(2);
    expect(JSON.parse(bones[0]!.parentElement!.dataset.style!)).toMatchObject({
      width: 48,
      height: 48,
      borderRadius: 24,
      overflow: 'hidden',
      backgroundColor: 'transparent',
      opacity: 1,
    });
    expect(loopStart).not.toHaveBeenCalled();
  });

  it('preserves manual StyleSheet layout chrome on View while converting Image, Text, and Pressable to bones', () => {
    const { rn } = createMockRN();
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

  it('preserves Uniwind className on responsive containers and resolves styles via hook-safe styleAdapter using real React hooks', () => {
    const { rn } = createMockRN();
    const { AutoSkeleton } = createNativeAutoSkeleton(rn);

    const resolveSpy = vi.fn();
    function useRealUniwindHook(cls: string): RNStyle {
      // Real React Hooks! Would immediately crash if called in a loop, condition, or after early return.
      const { dark } = useContext(UniwindMockContext);
      const [offset] = useState(0);
      resolveSpy(cls, dark);
      if (cls.includes('rounded-full')) {
        return { width: 64 + offset, height: 64 + offset, borderRadius: 9999 };
      }
      if (cls.includes('bg-white')) {
        return { backgroundColor: dark ? '#0f172a' : '#ffffff', borderRadius: 16 };
      }
      if (cls.includes('text-lg')) {
        return { fontSize: 18, lineHeight: 28 };
      }
      return {};
    }

    const adapter = createUniwindAdapter(useRealUniwindHook);

    const { container } = render(
      <AutoSkeleton loading={true} styleAdapter={adapter}>
        <rn.View className="flex-col md:flex-row gap-4 p-4 rounded-2xl bg-white">
          <rn.Image className="w-16 h-16 rounded-full" />
          <rn.Text className="text-lg font-bold">Uniwind Heading</rn.Text>
        </rn.View>
      </AutoSkeleton>,
    );

    expect(resolveSpy).toHaveBeenCalled();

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

  it('survives StrictMode with real React hook across dynamic arrays, loading toggles, undefined classNames, and flows styleAdapter/renderShimmer into Skel.*', () => {
    const { rn } = createMockRN();
    const { AutoSkeleton, Skel } = createNativeAutoSkeleton(rn);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const hookCalls = vi.fn();
    function useRealUniwindHook(cls: string): RNStyle {
      const { dark } = useContext(UniwindMockContext);
      const [base] = useState(8);
      hookCalls(cls, dark);
      if (cls.includes('bg-white')) return { backgroundColor: dark ? '#000' : '#fff', borderRadius: base + 4 };
      if (cls.includes('rounded-lg')) return { borderRadius: base };
      return {};
    }

    const adapter = createUniwindAdapter(useRealUniwindHook);
    const renderShimmer = vi.fn(({ role }: { role: string }) => (
      <div data-custom-shimmer={role} />
    ));

    function DeepCard({ count }: { count: number }) {
      const items = Array.from({ length: count }, (_, i) => (
        <rn.Text key={i} className={i % 2 === 0 ? 'text-sm' : undefined}>
          Item {i}
        </rn.Text>
      ));
      return (
        <Skel.View className="rounded-xl bg-white p-4">
          <Skel.Image className="w-12 h-12 rounded-lg" />
          <Skel.Text skeletonLines={2}>Deep Product Title</Skel.Text>
          {items}
        </Skel.View>
      );
    }

    const { container, rerender } = render(
      <StrictMode>
        <AutoSkeleton loading={true} styleAdapter={adapter} renderShimmer={renderShimmer}>
          <DeepCard count={1} />
          {/* Intentionally unkeyed array to confirm transformNativeTree doesn't emit "null" duplicate key or missing-key warnings */}
          <rn.View className="bg-white">
            {[
              <rn.Text>Dynamic A</rn.Text>,
              <rn.Text>Dynamic B</rn.Text>,
              <rn.Text>Dynamic C</rn.Text>,
            ]}
          </rn.View>
        </AutoSkeleton>
      </StrictMode>,
    );

    expect(hookCalls).toHaveBeenCalled();
    expect(renderShimmer).toHaveBeenCalled();
    expect(container.querySelector('[data-custom-shimmer="media"]')).not.toBeNull();
    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();

    // Toggle loading false -> true and vary item counts across renders
    for (const [loading, itemCount] of [
      [false, 3],
      [true, 0],
      [true, 2],
      [false, 1],
      [true, 3],
    ] as const) {
      const dynamicItems = Array.from({ length: itemCount }, (_, i) =>
        loading ? (
          <rn.Text className={i === 0 ? undefined : 'text-lg'}>Row {i}</rn.Text>
        ) : (
          <rn.Text key={i} className={i === 0 ? undefined : 'text-lg'}>
            Row {i}
          </rn.Text>
        ),
      );
      rerender(
        <StrictMode>
          <AutoSkeleton loading={loading} styleAdapter={adapter} renderShimmer={renderShimmer}>
            <DeepCard count={itemCount} />
            <rn.View className="bg-white">{dynamicItems}</rn.View>
          </AutoSkeleton>
        </StrictMode>,
      );
    }

    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('penetrates deep custom RN components using Skel.* context primitives', () => {
    const { rn } = createMockRN();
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

  it('drives all bones with a single shared Animated.loop and stops cleanly on loading=false / unmount', () => {
    const { rn, loopSpy, loopStart, loopStop } = createMockRN();
    const { AutoSkeleton } = createNativeAutoSkeleton(rn);

    const { container, rerender, unmount } = render(
      <AutoSkeleton loading={true} animation="pulse">
        <rn.View className="bg-white">
          <rn.Image className="w-12 h-12 rounded-lg" />
          <rn.Text skeletonLines={3}>Lines</rn.Text>
          <rn.Pressable className="rounded-lg bg-blue-600">
            <rn.Text>Btn</rn.Text>
          </rn.Pressable>
        </rn.View>
      </AutoSkeleton>,
    );

    const bones = container.querySelectorAll('[data-rn="AnimatedView"]');
    expect(bones.length).toBeGreaterThanOrEqual(5);
    expect(loopSpy).toHaveBeenCalledTimes(1);
    expect(loopStart).toHaveBeenCalledTimes(1);

    rerender(
      <AutoSkeleton loading={false} animation="pulse">
        <rn.View className="bg-white">
          <rn.Text>Loaded</rn.Text>
        </rn.View>
      </AutoSkeleton>,
    );

    expect(loopStop).toHaveBeenCalledTimes(1);
    unmount();
  });

  it('applies only layout classes to MeasuredTextBone and MeasuredControlBone outer wrappers', () => {
    const { rn } = createMockRN();
    const { AutoSkeleton } = createNativeAutoSkeleton(rn);

    const { container } = render(
      <AutoSkeleton loading={true}>
        <rn.View className="bg-white">
          <rn.Text className="mt-4 md:flex-1 px-4 text-lg font-bold text-slate-900">
            Wrapped Heading
          </rn.Text>
          <rn.Pressable className="mt-2 self-start bg-blue-600 px-4 py-2 rounded-lg border border-blue-700">
            <rn.Text>Click</rn.Text>
          </rn.Pressable>
        </rn.View>
      </AutoSkeleton>,
    );

    const textWrapper = container.querySelector('[data-rn="View"][data-skeleton-role="text-wrapper"]');
    expect(textWrapper?.getAttribute('data-classname')).toBe('mt-4 md:flex-1');

    const controlWrapper = container.querySelector('[data-rn="View"][data-skeleton-role="control-wrapper"]');
    expect(controlWrapper?.getAttribute('data-classname')).toBe('mt-2 self-start');
  });

  it('gives layout to the wrapper only, so it is not applied twice', () => {
    const { rn } = createMockRN();
    const { AutoSkeleton } = createNativeAutoSkeleton(rn);
    const flatten = (el: Element | null | undefined) =>
      rn.StyleSheet.flatten(JSON.parse(el?.getAttribute('data-style') ?? 'null')) ?? {};

    const { container } = render(
      <AutoSkeleton loading={true}>
        <rn.View>
          <rn.Text style={{ width: '50%', fontSize: 14 }}>Half</rn.Text>
          <rn.Text className="w-1/2 hidden text-sm">Half</rn.Text>
          <rn.Pressable style={{ position: 'absolute', top: 8, right: 8, padding: 6 }}>
            <rn.Text>Badge</rn.Text>
          </rn.Pressable>
        </rn.View>
      </AutoSkeleton>,
    );

    const [byStyle, byClass] = container.querySelectorAll('[data-skeleton-role="text-wrapper"]');
    expect(flatten(byStyle)).toEqual({ width: '50%' });
    const styledText = flatten(byStyle?.querySelector('[data-rn="Text"]'));
    expect(styledText).toMatchObject({ fontSize: 14 });
    expect(styledText).not.toHaveProperty('width');

    expect(byClass?.getAttribute('data-classname')).toBe('w-1/2 hidden');
    expect(byClass?.querySelector('[data-rn="Text"]')?.getAttribute('data-classname')).toBe(
      'text-sm',
    );

    const control = container.querySelector('[data-skeleton-role="control-wrapper"]');
    expect(flatten(control)).toEqual({ position: 'absolute', top: 8, right: 8 });
    const button = flatten(control?.querySelector('[data-rn="Pressable"]'));
    expect(button).toMatchObject({ padding: 6 });
    expect(button).not.toHaveProperty('position');
  });

  it('resolves Pressable styles given as a function', () => {
    const { rn } = createMockRN();
    const { AutoSkeleton, Skel } = createNativeAutoSkeleton(rn);
    const style = ({ pressed }: { pressed: boolean }) => ({
      marginTop: 4,
      padding: 12,
      borderRadius: 10,
      opacity: pressed ? 0.5 : 1,
    });
    const styleProps = { style } as unknown as { style: RNStyle };

    const { container } = render(
      <AutoSkeleton loading={true}>
        <rn.Pressable {...styleProps} />
        <Skel.Pressable {...styleProps} />
      </AutoSkeleton>,
    );

    const controls = container.querySelectorAll('[data-skeleton-role="control-wrapper"]');
    expect(controls).toHaveLength(2);
    for (const control of controls) {
      expect(control.getAttribute('data-style')).toBe('{"marginTop":4}');
      expect(control.querySelector('button')?.getAttribute('data-style')).toContain('"padding":12');
      const bone = control.querySelector('[data-skeleton-role="control"]');
      expect(bone?.getAttribute('data-style')).toContain('"borderRadius":10');
    }
  });
});
