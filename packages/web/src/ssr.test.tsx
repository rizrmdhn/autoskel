// @vitest-environment node
import { Suspense, createContext, useContext, useState } from 'react';
import { Writable } from 'node:stream';
import { renderToPipeableStream, renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AutoSkeleton, SKELETON_CSS, STYLE_ATTR, SkeletonRepeat } from './index.js';
import { SKELETON_CSS as SUBPATH_SKELETON_CSS, STYLE_ATTR as SUBPATH_STYLE_ATTR } from '@rizrmdhn/autoskel-web/styles';
import {
  createNativeAutoSkeleton,
  createUniwindAdapter,
  type RNPrimitives,
  type RNStyle,
} from '@rizrmdhn/autoskel-native';

const MockThemeCtx = createContext('#ffffff');

function useMockResolveClassNames(className: string): RNStyle {
  const bg = useContext(MockThemeCtx);
  const [salt] = useState(0);
  if (className.includes('bg-white')) {
    return { backgroundColor: bg, borderRadius: 12 + salt };
  }
  return {};
}

function createSSRNodeRN(): RNPrimitives {
  const View = ({ children, ...rest }: Record<string, unknown>) => (
    <div data-rn="View" data-role={rest['data-skeleton-role'] as string | undefined}>
      {children as React.ReactNode}
    </div>
  );
  const Text = ({ children }: Record<string, unknown>) => (
    <span data-rn="Text">{children as React.ReactNode}</span>
  );
  const Image = () => <img data-rn="Image" alt="" />;
  const AnimatedView = ({ ...rest }: Record<string, unknown>) => (
    <div data-rn="AnimatedView" data-role={rest['data-skeleton-role'] as string | undefined} />
  );
  class MockValue {
    constructor(public value: number) {}
  }

  return {
    View,
    Text,
    Image,
    StyleSheet: {
      flatten: (style) => {
        if (!style) return {};
        if (!Array.isArray(style)) return style;
        return style.reduce<RNStyle>(
          (acc, item) => (item && typeof item === 'object' ? { ...acc, ...item } : acc),
          {},
        );
      },
    },
    Animated: {
      View: AnimatedView,
      Value: MockValue,
      loop: () => ({ start: () => {}, stop: () => {} }),
      sequence: () => ({ start: () => {}, stop: () => {} }),
      timing: () => ({ start: () => {}, stop: () => {} }),
    },
  };
}

describe('Node.js SSR compatibility', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders @rizrmdhn/autoskel-web in Node without warnings and emits zero-FOUC inline styles', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const loadingHtml = renderToString(
      <AutoSkeleton loading={true}>
        <article>
          <h2>Server Title</h2>
          <p>Server Body</p>
        </article>
      </AutoSkeleton>,
    );

    const idleHtml = renderToString(
      <AutoSkeleton loading={false}>
        <article>
          <h2>Server Title</h2>
          <p>Server Body</p>
        </article>
      </AutoSkeleton>,
    );

    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();

    expect(loadingHtml).toContain('autoskel-content-hidden');
    expect(loadingHtml).toContain('opacity:0');
    expect(loadingHtml).toContain('data-autoskel-loading="true"');

    expect(idleHtml).not.toContain('autoskel-content-hidden');
    expect(idleHtml).not.toContain('opacity:0');
    expect(idleHtml).toContain('data-autoskel-loading="false"');

    expect(STYLE_ATTR).toBe('data-autoskel-styles');
    expect(SKELETON_CSS).toContain('translate3d');
    expect(SUBPATH_STYLE_ATTR).toBe(STYLE_ATTR);
    expect(SUBPATH_SKELETON_CSS).toBe(SKELETON_CSS);
  });

  it('lets the styles draw a skeleton until the browser makes the content inert', () => {
    const render = (animation: 'shimmer' | 'none') =>
      renderToString(
        <AutoSkeleton loading animation={animation}>
          <p>Text</p>
        </AutoSkeleton>,
      );
    expect(render('shimmer')).toContain('class="autoskel-content-hidden autoskel-content-animated"');
    expect(render('none')).toContain('class="autoskel-content-hidden"');
    expect(render('shimmer')).not.toContain('inert');
    expect(SKELETON_CSS).toContain('.autoskel-content-hidden:not([inert]):not([data-autoskel-open]) {\n  opacity: 1 !important;');
  });

  it('renders @rizrmdhn/autoskel-native with a real React Hook in createUniwindAdapter during Node SSR without warnings', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const rn = createSSRNodeRN();
    const { AutoSkeleton: NativeAutoSkeleton, Skel } = createNativeAutoSkeleton(rn);
    const adapter = createUniwindAdapter(useMockResolveClassNames);

    const html = renderToString(
      <MockThemeCtx.Provider value="#f8fafc">
        <NativeAutoSkeleton loading={true} styleAdapter={adapter}>
          <Skel.View className="p-4 rounded-xl bg-white">
            <Skel.Image className="w-12 h-12 rounded-lg" />
            <Skel.Text skeletonLines={2}>SSR Native Title</Skel.Text>
          </Skel.View>
        </NativeAutoSkeleton>
      </MockThemeCtx.Provider>,
    );

    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
    expect(html).toContain('data-role="card"');
    expect(html).toContain('data-role="media"');
  });

  it('streams SSR HTML cleanly with renderToPipeableStream + Suspense (TanStack Start / modern streaming SSR)', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const html = await new Promise<string>((resolve, reject) => {
      const chunks: Buffer[] = [];
      const writable = new Writable({
        write(chunk, _enc, cb) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          cb();
        },
      });
      writable.on('finish', () => {
        resolve(Buffer.concat(chunks).toString('utf8'));
      });
      writable.on('error', reject);

      const { pipe } = renderToPipeableStream(
        <Suspense fallback={<div>Suspending...</div>}>
          <AutoSkeleton loading={true}>
            <SkeletonRepeat count={2} fallback={() => <div>Loaded</div>}>
              {(i) => <article>Card {i}</article>}
            </SkeletonRepeat>
          </AutoSkeleton>
        </Suspense>,
        {
          onAllReady() {
            pipe(writable);
          },
          onError(err) {
            reject(err);
          },
        },
      );
    });

    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
    expect(html).toContain('autoskel-content-hidden');
    expect(html).toContain('opacity:0');
    expect(html).toContain('<article>Card <!-- -->0</article>');
    expect(html).toContain('<article>Card <!-- -->1</article>');
  });
});
