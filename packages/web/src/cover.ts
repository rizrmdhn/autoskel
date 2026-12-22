/** Content that stays visible and usable while the rest is loading. */
export const KEEP_SELECTOR = '[data-skeleton="keep"]';

/** On ancestors of kept content. They stay visible, and their children are hidden one by one. */
export const OPEN_ATTR = 'data-autoskel-open';
/** On hidden elements. The value `inert` means that attribute was added here, not by the page. */
export const COVERED_ATTR = 'data-autoskel-covered';

const NOTHING: ReadonlySet<Element> = new Set<Element>();

/** Every ancestor of kept content up to and including `root`. Empty when nothing is kept. */
export function findOpenElements(root: Element): ReadonlySet<Element> {
  const kept = new Set(root.querySelectorAll(KEEP_SELECTOR));
  if (kept.size === 0) return NOTHING;

  const open = new Set<Element>([root]);
  for (const el of kept) {
    const path: Element[] = [];
    let parent = el.parentElement;
    // Stops at the first ancestor already seen, so shared ancestors are visited once.
    while (parent && !open.has(parent) && !kept.has(parent)) {
      path.push(parent);
      parent = parent.parentElement;
    }
    // Inside other kept content nothing has to be opened.
    if (parent && !kept.has(parent)) for (const ancestor of path) open.add(ancestor);
  }
  return open;
}

export interface ContentCover {
  /** Ancestors of kept content, including the root. Empty when nothing is kept. */
  readonly open: ReadonlySet<Element>;
  /** Hides what is not kept. Call it again after elements were added, removed or kept. */
  sync(): void;
  /** Shows everything again. */
  clear(): void;
}

export interface ContentCoverOptions {
  /** Never hidden. */
  overlay?: Element;
  /** Hide the root's children when nothing is kept. Otherwise that is left to the caller. */
  coverRoot?: boolean;
}

/**
 * Hides content by the largest parts without kept content in them, so the number of
 * touched elements depends on what is kept and not on the size of the page.
 */
export function createContentCover(
  root: Element,
  { overlay, coverRoot = false }: ContentCoverOptions = {},
): ContentCover {
  let open = NOTHING;
  let covered = new Set<Element>();

  return {
    get open() {
      return open;
    },
    sync() {
      const nextOpen = findOpenElements(root);
      const nextCovered = new Set<Element>();
      const parents = nextOpen.size > 0 || !coverRoot ? nextOpen : [root];
      for (const parent of parents) {
        for (const child of parent.children) {
          if (child !== overlay && !nextOpen.has(child) && !child.matches(KEEP_SELECTOR)) {
            nextCovered.add(child);
          } else if (child.hasAttribute(COVERED_ATTR)) {
            uncover(child);
          }
        }
      }

      for (const el of covered) if (!nextCovered.has(el)) uncover(el);
      for (const el of open) if (!nextOpen.has(el)) el.removeAttribute(OPEN_ATTR);
      for (const el of nextOpen) if (!el.hasAttribute(OPEN_ATTR)) el.setAttribute(OPEN_ATTR, '');
      for (const el of nextCovered) {
        if (el.hasAttribute(OPEN_ATTR)) el.removeAttribute(OPEN_ATTR);
        if (el.hasAttribute(COVERED_ATTR)) continue;
        const isInert = el.hasAttribute('inert');
        el.setAttribute(COVERED_ATTR, isInert ? '' : 'inert');
        if (!isInert) el.setAttribute('inert', '');
      }
      open = nextOpen;
      covered = nextCovered;
    },
    clear() {
      // The query also finds copies the page made of marked elements.
      for (const el of [...covered, ...root.querySelectorAll(`[${COVERED_ATTR}]`)]) uncover(el);
      for (const el of [...open, ...root.querySelectorAll(`[${OPEN_ATTR}]`)]) {
        el.removeAttribute(OPEN_ATTR);
      }
      open = NOTHING;
      covered = new Set();
    },
  };
}

function uncover(el: Element): void {
  if (el.getAttribute(COVERED_ATTR) === 'inert') el.removeAttribute('inert');
  el.removeAttribute(COVERED_ATTR);
}

/**
 * True when something happened inside kept content. That has no bones, and a
 * `ResizeObserver` reports when it pushes other content around.
 */
export function isInsideKept(node: Node, root: Element, includeKept = true): boolean {
  const el = node.nodeType === 1 ? (node as Element) : node.parentElement;
  const kept = el?.closest(KEEP_SELECTOR);
  return Boolean(kept && kept !== root && root.contains(kept) && (includeKept || kept !== el));
}

/** Whether a DOM change can add, remove or move bones. */
export function isRelevantMutation(record: MutationRecord, root: Element): boolean {
  return !isInsideKept(record.target, root, record.type !== 'attributes');
}

/** Whether a DOM change can alter what has to be hidden. */
export function changesCover(record: MutationRecord): boolean {
  return record.type === 'childList' || record.attributeName === 'data-skeleton';
}

/** Observes the size of kept content, without observing an element twice. */
export function createKeptObserver(root: Element, observer: ResizeObserver | null) {
  let observed = new Set<Element>();
  return (): void => {
    if (!observer) return;
    const kept = new Set(root.querySelectorAll(KEEP_SELECTOR));
    for (const el of observed) if (!kept.has(el)) observer.unobserve(el);
    for (const el of kept) if (!observed.has(el)) observer.observe(el);
    observed = kept;
  };
}
