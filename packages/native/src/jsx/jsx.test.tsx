import { createRequire } from 'node:module';
import path from 'node:path';
import { transformSync } from '@babel/core';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import type { NativeAutoSkeletonProps } from '../index.js';
import type { Props } from '../../test/mock-rn.js';


vi.mock('react-native', async () => {
  const { mockRN } = await import('../../test/mock-rn.js');
  return mockRN({
    AccessibilityInfo: undefined,
    Appearance: undefined,
    Dimensions: undefined,
    I18nManager: undefined,
    Platform: undefined,
    View: ({ children, style, id }: Props) => <div id={id as string} style={style as object}>{children as ReactNode}</div>,
    Text: ({ children, ref }: Props) => <span ref={ref as undefined}>{children as ReactNode}</span>,
    Pressable: ({ children }: Props) => <button>{children as ReactNode}</button>,
    ScrollView: ({ children }: Props) => <section>{children as ReactNode}</section>,
    TextInput: () => <input />,
    TouchableOpacity: ({ children }: Props) => <a>{children as ReactNode}</a>,
    Animated: { View: ({ children }: Props) => <i>{children as ReactNode}</i> },
  });
});

const { Image, ScrollView, Text, TextInput, TouchableOpacity, View } = (await import('react-native')) as unknown as Record<
  string,
  React.ComponentType<Props>
>;
const { AutoSkeleton, Skel, withSkeleton } = await import('../react-native.js');
const { jsx, jsxs } = await import('./jsx-runtime.js');
const { jsxDEV } = await import('./jsx-dev-runtime.js');
const { createElement } = await import('./index.js');
const packages = {
  ...(await import('./packages/jsx-runtime.js')),
  ...(await import('./packages/jsx-dev-runtime.js')),
  ...(await import('./packages/index.js')),
};

afterEach(cleanup);

const show = (Component: () => ReactNode, loading = true) =>
  render(<AutoSkeleton loading={loading}><Component /></AutoSkeleton>).container;

describe('JSX runtime', () => {
  it('replaces React Native components, and nothing else', () => {
    const Custom = () => null;
    expect(jsx(Text!, {}).type).toBe(Skel.Text);
    expect(jsxs(TextInput!, {}).type).toBe(Skel.TextInput);
    expect(jsxDEV(TouchableOpacity!, {}, undefined, false).type).toBe(Skel.TouchableOpacity);
    expect(createElement(Image!, { key: 'a' }).type).toBe(Skel.Image);
    for (const type of ['div', Custom, ScrollView!, Skel.Text]) expect(jsx(type, {}).type).toBe(type);
    expect(jsx(Text!, { id: 'x' }, 'k')).toMatchObject({ key: 'k', props: { id: 'x' } });
  });

  it('keeps the containers inside of other packages', () => {
    const Icon = () => null;
    const SkelIcon = withSkeleton(Icon);
    expect(packages.jsx(Text!, {}).type).toBe(Skel.Text);
    expect(packages.jsxs(Image!, {}).type).toBe(Skel.Image);
    expect(packages.jsxDEV(Icon, {}, undefined, false).type).toBe(SkelIcon);
    expect(packages.createElement(TextInput!, { key: 'a' }).type).toBe(Skel.TextInput);
    for (const type of ['div', View!, TouchableOpacity!]) expect(packages.jsx(type, {}).type).toBe(type);
  });

  it('turns plain components inside custom ones into bones, and passes refs on', () => {
    const ref = vi.fn();
    const Card = () =>
      jsxs(View!, { children: [jsx(Text!, { ref, children: 'Name' }, 1), jsx(TextInput!, {}, 2)] });
    expect(show(Card).querySelectorAll('i')).toHaveLength(2);
    cleanup();
    ref.mockClear();
    const container = show(Card, false);
    expect(container.querySelector('i')).toBeNull();
    expect(ref).toHaveBeenCalledWith(container.querySelector('span'));
  });

  it('keeps empty views as space, unless they are visible or say otherwise', () => {
    const bones = (props: Props) => {
      const container = show(() => jsx(View!, { id: 'view', ...props }));
      const result = [container.querySelectorAll('i').length, container.querySelector('#view') !== null];
      cleanup();
      return result;
    };
    expect(bones({ style: { flex: 1 } })).toEqual([0, true]);
    expect(bones({ style: { height: 1, backgroundColor: '#ccc' } })).toEqual([1, false]);
    expect(bones({ style: { height: 9 }, skeletonRole: 'block' })).toEqual([1, false]);
    // As before.
    expect(show(() => <Skel.View style={{ height: 9 }} />).querySelectorAll('i')).toHaveLength(1);
  });

  it('leaves the components inside a custom bone alone', () => {
    let renders = 0;
    const bone = () => {
      if (++renders > 5) throw new Error('A bone is drawn inside itself');
      return jsx(View!, { id: 'custom', style: { backgroundColor: '#ccc' } });
    };
    const custom = (props: Partial<NativeAutoSkeletonProps>) => {
      renders = 0;
      const ui = <AutoSkeleton loading {...props}><Skel.Image /></AutoSkeleton>;
      const { length } = render(ui).container.querySelectorAll('#custom');
      cleanup();
      return length;
    };
    expect(custom({ boneComponent: bone })).toBe(1);
    expect(custom({ renderShimmer: bone })).toBe(1);
  });
});

describe('React version', () => {
  it.each([
    ['18.3.1', 1],
    ['19.0.0', 0],
  ])('%s warns %i times', async (version, times) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.resetModules();
    vi.doMock('react', async (original) => ({ ...(await original<object>()), version }));
    await import('./replace.js');
    expect(warn).toHaveBeenCalledTimes(times);
    if (times) expect(warn.mock.lastCall![0]).toContain('needs React 19, but this app uses 18.3.1');
    vi.doUnmock('react');
    warn.mockRestore();
  });
});

describe('Babel plugin', () => {
  const plugin = createRequire(import.meta.url)('../../babel.cjs');
  const jsxPlugin = createRequire(import.meta.url).resolve('@babel/plugin-transform-react-jsx', {
    paths: [createRequire(import.meta.url).resolve('babel-preset-expo/package.json', { paths: ['apps/native-demo'] })],
  });
  const compile = (code: string, filename = '/app/src/Card.js', options: object = {}) =>
    transformSync(code, {
      filename,
      babelrc: false,
      configFile: false,
      // After the JSX plugin on purpose: the order must not matter.
      plugins: [[jsxPlugin, { runtime: 'automatic' }], [plugin, options]],
    })!.code!;

  it('uses the runtime in the app only', () => {
    expect(compile('export const a = <View />;')).toContain('from "@rizrmdhn/autoskel-native/jsx/jsx-runtime"');
    expect(compile('export const a = <View {...p} key="a" />;')).toContain('from "@rizrmdhn/autoskel-native/jsx"');
    for (const file of ['/app/node_modules/react-native/View.js', 'C:\\app\\node_modules\\react-native\\View.js']) {
      expect(compile('export const a = <View />;', file)).toContain('from "react/jsx-runtime"');
    }
  });

  it('uses the runtime for packages in the packages from the options', () => {
    const compilePackage = (file: string) =>
      compile('export const a = <View />;', file, { packages: ['react-native-paper', '@scope/kit'] });
    for (const file of [
      '/app/node_modules/react-native-paper/src/Card.tsx',
      '/app/node_modules/.pnpm/react-native-paper@5.15.5/node_modules/react-native-paper/src/Card.tsx',
      'C:\\app\\node_modules\\@scope\\kit\\Card.js',
    ]) {
      expect(compilePackage(file)).toContain('from "@rizrmdhn/autoskel-native/jsx/packages/jsx-runtime"');
    }
    for (const file of [
      '/app/node_modules/react-native-paper-dates/Card.js',
      '/app/node_modules/react-native-paper/node_modules/other/Card.js',
    ]) {
      expect(compilePackage(file)).toContain('from "react/jsx-runtime"');
    }
    expect(compilePackage('/app/src/Card.js')).toContain('from "@rizrmdhn/autoskel-native/jsx/jsx-runtime"');
  });

  describe('with babel-preset-expo', () => {
    const fromDemo = createRequire(path.resolve('apps/native-demo/package.json'));
    const compileWithExpo = (caller: object = {}, options: object = {}, comment = '') =>
      transformSync(
        `${comment}import { View } from 'react-native'; export const A = (p) => <View {...p}><View key="a" /></View>;`,
        {
          filename: '/app/src/Card.tsx',
          babelrc: false,
          configFile: false,
          presets: [[fromDemo.resolve('babel-preset-expo'), options]],
          plugins: [plugin],
          caller: { name: 'metro', bundler: 'metro', platform: 'ios', ...caller } as never,
        },
      )!.code!;

    it.each([
      ['a release build', {}],
      ['development', { isDev: true }],
      ['React Compiler', { supportsReactCompiler: true }],
    ])('uses the runtime in %s', (_name, caller) => {
      const code = compileWithExpo(caller);
      expect(code).toMatch(/require\("@rizrmdhn\/autoskel-native\/jsx\/jsx(-dev)?-runtime"\)/);
      expect(code).not.toContain('"react/jsx');
    });

    it('explains that NativeWind needs its own runtime', () => {
      const nativewind = { jsxImportSource: 'nativewind' };
      expect(() => compileWithExpo({}, nativewind)).toThrow(
        /already compiled for "nativewind".*#with-nativewind$/,
      );
      expect(compileWithExpo({}, nativewind, '/** @jsxImportSource react */ ')).toContain('"react/jsx-runtime"');
    });
  });

  it('respects a comment in the file', () => {
    expect(compile('/** @jsxImportSource react */ export const a = <View />;')).toContain('from "react/jsx-runtime"');
  });
});
