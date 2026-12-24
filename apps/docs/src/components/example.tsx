import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ServerCodeBlock } from 'fumadocs-ui/components/codeblock.rsc';
import { ExamplePreview, type ExampleName } from './example-preview';

/** A live example next to its own source file, so the shown code is always the code that runs. */
export async function Example({ name }: { name: ExampleName }) {
  const file = path.join(process.cwd(), 'src/examples', `${name}.tsx`);
  const code = (await readFile(file, 'utf8')).replaceAll('\r\n', '\n').trimEnd();

  return (
    <ExamplePreview
      name={name}
      code={<ServerCodeBlock lang="tsx" code={code} codeblock={{ className: 'my-0' }} />}
    />
  );
}
