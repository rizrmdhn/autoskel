// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from '@babel/core';
import { describe, expect, it } from 'vitest';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const SOURCE_DIRS = [
  'packages/core/src',
  'packages/web/src',
  'packages/native/src',
  'apps/playground/src',
];

const EXPECTED_COMPILED_FUNCTIONS: Record<string, string[]> = {
  'packages/core/src/context.tsx': [
    'SkeletonProvider',
    'useSkeleton',
    'useSkeletonLoading',
  ],
  'packages/core/src/theme.ts': ['useStableTheme', 'useStableDefaults'],
  'packages/core/src/timing.ts': ['useSkeletonTiming'],
  'packages/core/src/components.tsx': [
    'SkeletonRepeat',
    'SkeletonPlaceholder',
  ],
  'packages/web/src/AutoSkeleton.tsx': [
    'AutoSkeleton',
    'SkeletonOverlay',
  ],
  'packages/native/src/AutoSkeleton.tsx': ['AutoSkeleton'],
  'packages/core/src/remember.ts': ['useRememberedCount'],
  'packages/native/src/bone.tsx': [
    'SkeletonBone',
    'BoneSurface',
    'ShimmerBone', 'StandalonePulseBone', 'StandaloneShimmerBone',
  ],
  'packages/native/src/measured.tsx': [
    'MeasuredTextBone',
    'MeasuredControlBone',
    'MeasuredBlockBone',
  ],
  'packages/native/src/pulse.ts': ['usePulse'],
  'packages/native/src/shimmer.tsx': ['useSweep', 'Highlight', 'useBoneWidth'],
  'packages/native/src/surface.tsx': ['Surface', 'useBoneTheme'],
  'packages/native/src/resolved.tsx': [
    'ResolvedStyle',
    'ResolvedBone',
    'ResolvedTextBone',
    'ResolvedControlBone',
  ],
  'packages/native/src/transform.tsx': ['ResolvedContainer'],
  'packages/native/src/kept.tsx': ['KeptContent'],
  'packages/native/src/primitives.tsx': [
    'SkelComponent',
    'SkelViewLoading',
    'SkelTextLoading',
    'SkelMediaLoading',
    'SkelControlLoading',
    'SkelCardLoading',
    'SkelCircle',
  ],
  'packages/native/src/runtimeContext.tsx': [
    'NativeRuntimeProvider',
    'useNativeRuntime',
    'useIsMeasuring',
  ],
  'packages/native/src/nativewind.tsx': ['StyleProbe', 'NativeWindStyleResolver'],
  'packages/native/src/uniwind.tsx': [
    'FallbackStyleResolver',
    'UniwindStyleResolver',
  ],
  'apps/playground/src/App.tsx': ['App'],
  'apps/playground/src/SiteHeader.tsx': ['SiteHeader'],
  'apps/playground/src/controls/PreviewControls.tsx': ['PreviewControls'],
  'apps/playground/src/controls/ScanInspector.tsx': ['ScanInspector'],
  'apps/playground/src/hooks/use-color-scheme.ts': ['useColorScheme'],
  'apps/playground/src/hooks/use-tab.ts': ['useTab'],
  'apps/playground/src/demos/TailwindDemo.tsx': ['TailwindDemo', 'MetricCard', 'ProductCard'],
  'apps/playground/src/demos/VanillaCssDemo.tsx': ['VanillaCssDemo'],
  'apps/playground/src/demos/KeepDemo.tsx': ['KeepDemo'],
  'apps/playground/src/demos/ShadcnDemo.tsx': ['ShadcnDemo'],
  'apps/playground/src/code/CodeSnippet.tsx': ['CodeSnippet'],
  'apps/playground/src/code/CodeView.tsx': ['CodeView', 'ManagerPicker'],
  'apps/playground/src/demos/VanillaJsDemo.tsx': ['VanillaJsDemo'],
};

interface CompilerEvent {
  kind: string;
  fnName?: string | null;
  detail?: unknown;
}

interface CompileResult {
  code: string;
  successes: string[];
  errors: CompilerEvent[];
  skips: CompilerEvent[];
  pipelineErrors: CompilerEvent[];
  thrownError?: unknown;
}

function collectSourceFiles(relDir: string): string[] {
  const absDir = path.join(ROOT_DIR, relDir);
  const results: string[] = [];

  for (const entry of readdirSync(absDir, { withFileTypes: true })) {
    const absPath = path.join(absDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(path.relative(ROOT_DIR, absPath)));
      continue;
    }
    if (!/\.(ts|tsx)$/.test(entry.name)) continue;
    if (/\.d\.ts$/.test(entry.name)) continue;
    if (/\.test\.(ts|tsx)$/.test(entry.name)) continue;
    results.push(path.relative(ROOT_DIR, absPath).split(path.sep).join('/'));
  }

  return results.sort();
}

function compileWithReactCompiler(source: string, filename: string): CompileResult {
  const successes: string[] = [];
  const errors: CompilerEvent[] = [];
  const skips: CompilerEvent[] = [];
  const pipelineErrors: CompilerEvent[] = [];

  const logger = {
    logEvent(_filename: string | null, event: CompilerEvent) {
      if (event.kind === 'CompileSuccess') {
        if (event.fnName) successes.push(event.fnName);
      } else if (event.kind === 'CompileError') {
        errors.push(event);
      } else if (event.kind === 'CompileSkip') {
        skips.push(event);
      } else if (event.kind === 'PipelineError') {
        pipelineErrors.push(event);
      }
    },
  };

  try {
    const output = transformSync(source, {
      filename,
      sourceType: 'module',
      babelrc: false,
      configFile: false,
      plugins: [
        ['@babel/plugin-syntax-typescript', { isTSX: filename.endsWith('.tsx') }],
        [
          'babel-plugin-react-compiler',
          {
            target: '19',
            panicThreshold: 'all_errors',
            logger,
          },
        ],
      ],
    });
    return {
      code: output?.code ?? '',
      successes,
      errors,
      skips,
      pipelineErrors,
    };
  } catch (err) {
    return {
      code: '',
      successes,
      errors,
      skips,
      pipelineErrors,
      thrownError: err,
    };
  }
}

describe('React Compiler static verification (babel-plugin-react-compiler)', () => {
  const files = SOURCE_DIRS.flatMap(collectSourceFiles);

  it('compiles all workspace source files with zero CompileError, CompileSkip, or PipelineError', () => {
    expect(files.length).toBeGreaterThan(0);

    const failures: string[] = [];
    let totalCompiledFunctions = 0;

    for (const relPath of files) {
      const absPath = path.join(ROOT_DIR, relPath);
      const source = readFileSync(absPath, 'utf8');
      const result = compileWithReactCompiler(source, absPath);
      totalCompiledFunctions += result.successes.length;

      if (
        result.thrownError ||
        result.errors.length > 0 ||
        result.skips.length > 0 ||
        result.pipelineErrors.length > 0
      ) {
        failures.push(
          JSON.stringify(
            {
              file: relPath,
              thrownError:
                result.thrownError instanceof Error
                  ? result.thrownError.message
                  : result.thrownError,
              errors: result.errors,
              skips: result.skips,
              pipelineErrors: result.pipelineErrors,
            },
            null,
            2,
          ),
        );
      }

      const expectedFns = EXPECTED_COMPILED_FUNCTIONS[relPath];
      if (expectedFns) {
        expect(result.code, `${relPath} should emit react/compiler-runtime memoization`).toMatch(
          /react\/compiler-runtime|_c\(/,
        );
        for (const fnName of expectedFns) {
          expect(
            result.successes,
            `${relPath} should compile ${fnName} with CompileSuccess`,
          ).toContain(fnName);
        }
      }
    }

    expect(failures, failures.join('\n')).toEqual([]);
    expect(totalCompiledFunctions).toBeGreaterThanOrEqual(30);
  }, 30_000); // Compiles every source file, which can pass the default 5s on a busy machine.

  it('rejects Rules of React violations (sanity check)', () => {
    const badCode = `
      import { useRef, useState } from 'react';
      export function BadComponent({ cond }: { cond: boolean }) {
        const ref = useRef(0);
        ref.current += 1;
        if (cond) {
          const [x] = useState(0);
          return <div>{x + ref.current}</div>;
        }
        return <div>{ref.current}</div>;
      }
    `;

    const result = compileWithReactCompiler(badCode, 'BadComponent.tsx');
    expect(Boolean(result.thrownError) || result.errors.length > 0).toBe(true);
  });
});
