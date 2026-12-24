import { useState } from 'react';

const PARAM = 'tab';

function readTab<T extends string>(ids: readonly [T, ...T[]]): T {
  const value = new URLSearchParams(window.location.search).get(PARAM);
  return ids.find((id) => id === value) ?? ids[0];
}

/** The open tab, kept in the URL as `?tab=` so it can be linked to. The first tab is the default. */
export function useTab<T extends string>(ids: readonly [T, ...T[]]) {
  const [tab, setTab] = useState(() => readTab(ids));

  const selectTab = (next: T) => {
    setTab(next);
    const url = new URL(window.location.href);
    if (next === ids[0]) url.searchParams.delete(PARAM);
    else url.searchParams.set(PARAM, next);
    window.history.replaceState(window.history.state, '', url);
  };

  return [tab, selectTab] as const;
}
