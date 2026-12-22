import { FileCodeIcon } from 'lucide-react';
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
} from '@/components/ui/code-block';
import { useHighlightedCode } from '@/hooks/use-highlighted-code';

const RN_CODE_EXAMPLE = `import { useResolveClassNames } from 'uniwind';
import { StyleSheet } from 'react-native';
import { AutoSkeleton, Skel, createUniwindAdapter } from '@rizrmdhn/autoskel-native/react-native';

// Optional hook-safe adapter (call at module scope, NOT inside a component)
const uniwind = createUniwindAdapter(useResolveClassNames);

export function ProductCard({ item }: { item: Product }) {
  return (
    // Custom components use Skel.* so loading context flows through without a Babel plugin
    <Skel.View className="flex-col md:flex-row gap-4 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200">
      <Skel.Image source={{ uri: item.image }} className="w-16 h-16 rounded-full" />
      <Skel.View className="flex-1 gap-2">
        <Skel.Text className="text-lg font-bold text-slate-900 dark:text-white">
          {item.title}
        </Skel.Text>
        <Skel.Text numberOfLines={2} className="text-sm text-slate-500">
          {item.description}
        </Skel.Text>
      </Skel.View>
      <Skel.Pressable style={styles.cta}>
        <Skel.Text style={styles.ctaLabel}>Buy</Skel.Text>
      </Skel.Pressable>
    </Skel.View>
  );
}

export function FeedScreen({ isLoading, items }: Props) {
  return (
    <AutoSkeleton
      loading={isLoading}
      styleAdapter={uniwind}
      colorScheme="light"
    >
      <ProductCard item={items[0]} />
    </AutoSkeleton>
  );
}

const styles = StyleSheet.create({
  cta: { backgroundColor: '#2563eb', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
  ctaLabel: { color: '#fff', fontSize: 13, fontWeight: '600' },
});`;

export default function NativeExample() {
  const lines = useHighlightedCode(RN_CODE_EXAMPLE, 'tsx');

  return (
    <div className="grid grid-cols-1 gap-6 @4xl:grid-cols-[auto_minmax(0,1fr)]">
      <figure className="mx-auto w-full max-w-[375px]">
        <iframe
          src={`${import.meta.env.BASE_URL}native/`}
          title="React Native demo"
          className="h-[720px] w-full rounded-[2.5rem] border-8 border-foreground/80 bg-background"
        />
        <figcaption className="mt-3 text-center text-xs text-muted-foreground">
          The Expo demo, running in your browser through react-native-web. Spacing can differ
          slightly from Android and iOS.
        </figcaption>
      </figure>
      <div className="min-w-0">
        <CodeBlock>
          <CodeBlockHeader>
            <CodeBlockTitle>
              <FileCodeIcon />
              FeedScreen.tsx
            </CodeBlockTitle>
            <CodeBlockActions>
              <CodeBlockCopyButton value={RN_CODE_EXAMPLE} />
            </CodeBlockActions>
          </CodeBlockHeader>
          <CodeBlockContent lineNumbers>
            {lines.map((line, index) => (
              <CodeBlockLine key={index}>{line}</CodeBlockLine>
            ))}
          </CodeBlockContent>
        </CodeBlock>
      </div>
    </div>
  );
}
