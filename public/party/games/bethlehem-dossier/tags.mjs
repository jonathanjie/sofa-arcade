/** Crisp HTML labels that follow things in the 3D scene. */
export function createTags(layer) {
  const tags = new Map();
  let used = new Set();
  return {
    begin() { used = new Set(); },
    /** `fill(node)` runs only when `state` changes. */
    place(key, { x, y }, state, className, fill) {
      used.add(key);
      let tag = tags.get(key);
      if (!tag) {
        tag = { node: layer.ownerDocument.createElement('div') };
        layer.append(tag.node);
        tags.set(key, tag);
      }
      if (tag.state !== state) {
        tag.state = state;
        tag.node.className = `nc-tag ${className}`;
        fill(tag.node);
      }
      tag.node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    },
    end() {
      for (const [key, { node }] of tags) if (!used.has(key)) { node.remove(); tags.delete(key); }
    },
  };
}
