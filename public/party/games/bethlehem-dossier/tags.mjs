/** Crisp HTML labels that follow things in the 3D scene. A label in the way of another moves up, clear of it. */
export function createTags(layer) {
  const tags = new Map();
  let used = new Set();
  let across = 0;
  return {
    begin() { used = new Set(); },
    /** `fill(node)` runs only when `state` changes. A `fixed` label never moves, so the others make way. */
    place(key, { x, y }, state, className, fill, fixed = false) {
      used.add(key);
      let tag = tags.get(key);
      if (!tag) {
        tag = { node: layer.ownerDocument.createElement('div'), lift: null };
        layer.append(tag.node);
        tags.set(key, tag);
      }
      if (tag.state !== state) {
        tag.state = state;
        tag.node.className = `nc-tag ${className}`;
        fill(tag.node);
        tag.size = null;
      }
      Object.assign(tag, { x, y, fixed });
    },
    end(goal) {
      for (const [key, { node }] of tags) if (!used.has(key)) { node.remove(); tags.delete(key); }
      // Asking for a size makes the browser lay out the page, so ask only when it may have changed.
      const wide = layer.clientWidth;
      for (const tag of tags.values()) if (!tag.size || wide !== across) tag.size = [tag.node.offsetWidth, tag.node.offsetHeight];
      across = wide;
      // The TV objective occupies the upper left. Account for wrapping and sign rows at small sizes.
      const right = goal && goal.offsetLeft + Math.max(goal.offsetWidth, goal.scrollWidth) + 8;
      const bottom = goal && goal.offsetTop + goal.offsetHeight + 6;
      const boxes = [];
      // From the front of the room to the back. Whoever is on top of a stack stays there.
      const front = tag => tag.y - (tag.lift ?? 0) + (tag.fixed ? 1e6 : 0);
      for (const tag of [...tags.values()].sort((a, b) => front(b) - front(a))) {
        const { y, size: [w, h] } = tag;
        // Moving a name up cannot clear the objective. Slide its left edge past the writing instead.
        const x = goal && y - h < bottom ? Math.max(tag.x, right + w / 2) : tag.x;
        let foot = y;
        const inTheWay = box => x - w / 2 < box.right && x + w / 2 > box.left && foot - h < box.foot && foot > box.top;
        for (let hit; !tag.fixed && (hit = boxes.find(inTheWay));) foot = hit.top - 1;
        tag.lift = tag.lift === null ? y - foot : tag.lift + (y - foot - tag.lift) * 0.25;
        boxes.push({ left: x - w / 2, right: x + w / 2, top: foot - h - 1, foot });
        tag.node.style.transform = `translate(${x.toFixed(1)}px, ${(y - tag.lift).toFixed(1)}px) translate(-50%, -100%)`;
      }
    },
  };
}
