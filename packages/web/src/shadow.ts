/** Hold no content of their own. */
const NOT_CONTENT = new Set(['STYLE', 'SCRIPT', 'TEMPLATE', 'LINK']);

/**
 * The child nodes as the browser draws them: those of the shadow root if there is one, and what is
 * passed to a `<slot>` in its place.
 */
export function flatChildNodes(parent: Element): Node[] {
  const nodes: Node[] = [];
  const { firstChild } = parent.shadowRoot ?? parent;
  for (let child = firstChild; child !== null; child = child.nextSibling) {
    if (child.nodeName === 'SLOT') {
      const slot = child as HTMLSlotElement;
      if (window.getComputedStyle(slot).display === 'none') continue;
      const assigned = slot.assignedNodes({ flatten: true });
      nodes.push(...(assigned.length > 0 ? assigned : flatChildNodes(slot)));
    } else if (!NOT_CONTENT.has(child.nodeName)) {
      nodes.push(child);
    }
  }
  return nodes;
}

export function hasFlatText(nodes: readonly Node[]): boolean {
  return nodes.some((node) =>
    node.nodeType === 1
      ? hasFlatText(flatChildNodes(node as Element))
      : node.nodeType === 3 && Boolean(node.textContent?.trim()),
  );
}
