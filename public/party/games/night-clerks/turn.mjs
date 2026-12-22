/** The phone page may be turned sideways by CSS, so touches need turning too. */
export function localPoint(event, node) {
  const box = node.getBoundingClientRect();
  return node.closest('[data-turned]')
    ? { x: event.clientY - box.top, y: box.right - event.clientX, width: box.height, height: box.width }
    : { x: event.clientX - box.left, y: event.clientY - box.top, width: box.width, height: box.height };
}
