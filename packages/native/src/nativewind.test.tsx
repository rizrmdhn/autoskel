import { createElement, type ComponentType, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { createNativeWindAdapter } from './nativewind.js';
import type { RNStyle } from './types.js';

type Props = Record<string, unknown>;

const read = (useCssElement: Parameters<typeof createNativeWindAdapter>[0], className?: string) => {
  const { StyleResolver } = createNativeWindAdapter(useCssElement);
  const children = vi.fn((_style: RNStyle): ReactNode => <b />);
  const { container } = render(<StyleResolver className={className}>{children}</StyleResolver>);
  expect(container.innerHTML).toBe('<b></b>');
  return children.mock.lastCall![0];
};

afterEach(cleanup);

describe('createNativeWindAdapter', () => {
  /** Like `useCssElement` of NativeWind 5 on a phone, where 1rem is 14. */
  const onDevice = (Component: ComponentType<Props>, { className, ...props }: Props, mapping: Props) => {
    expect(mapping).toEqual({ className: 'style' });
    const styles: Record<string, unknown> = {
      'h-12 rounded-card': [{ height: 42 }, [{ borderRadius: 24 }, undefined]],
      flat: { width: 70 },
    };
    return createElement(Component, { ...props, style: styles[className as string] });
  };
  /** And on the web, where the classes are left to the browser. */
  const onWeb = (Component: ComponentType<Props>, { className, ...props }: Props) =>
    createElement(Component, { ...props, style: className ? { $$css: true, className } : undefined });

  it('reads the styles of your theme', () => {
    expect(read(onDevice, 'h-12 rounded-card')).toEqual({ height: 42, borderRadius: 24 });
    expect(read(onDevice, 'flat')).toEqual({ width: 70 });
  });

  it('has no styles without classes, or with unknown ones', () => {
    expect(read(onDevice)).toEqual({});
    expect(read(onDevice, 'unknown')).toEqual({});
    expect(read(onWeb)).toEqual({});
  });

  it('guesses from the class names on the web', () => {
    expect(read(onWeb, 'h-12 rounded-lg')).toEqual({ height: 48, borderRadius: 8 });
  });
});
