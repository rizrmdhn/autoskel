import { useEffect, useState } from 'react';
import type { SkeletonColorScheme } from '@rizrmdhn/autoskel-web';

// The docs (next-themes) use the same key on the same origin, so both sites share the choice.
// The script in index.html reads it too, before the first paint.
const STORAGE_KEY = 'theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

/** The saved choice, or the system's when there is none. */
function readColorScheme(): SkeletonColorScheme {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage is blocked. The system's choice still works.
  }
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
}

function saveColorScheme(colorScheme: SkeletonColorScheme) {
  try {
    localStorage.setItem(STORAGE_KEY, colorScheme);
  } catch {
    // Not saved, but it still applies until the page is closed.
  }
}

/** Light or dark, applied as shadcn's `dark` class. */
export function useColorScheme() {
  const [colorScheme, setColorScheme] = useState(readColorScheme);

  // The class goes on <html> so shadcn popovers, which render in a portal, get it too.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', colorScheme === 'dark');
  }, [colorScheme]);

  // Follow the system, and a choice made in another tab.
  useEffect(() => {
    const update = () => setColorScheme(readColorScheme());
    const query = window.matchMedia(DARK_QUERY);
    query.addEventListener('change', update);
    window.addEventListener('storage', update);
    return () => {
      query.removeEventListener('change', update);
      window.removeEventListener('storage', update);
    };
  }, []);

  const selectColorScheme = (next: SkeletonColorScheme) => {
    setColorScheme(next);
    saveColorScheme(next);
  };

  return [colorScheme, selectColorScheme] as const;
}
