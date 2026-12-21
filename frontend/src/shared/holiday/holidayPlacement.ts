export type StickerPlacement = { xRatio: number; yRatio: number };

function placementBounds(element: HTMLElement) {
  const { width, height } = element.getBoundingClientRect();
  const availableX = Math.max(0, document.documentElement.clientWidth - width);
  const availableY = Math.max(0, window.innerHeight - height);
  // Leave room for the enlarged artwork, its tilt and pointer repulsion.
  const paddingX = Math.min(48, availableX / 2);
  const paddingY = Math.min(48, availableY / 2);
  return {
    width,
    height,
    minX: paddingX,
    maxX: availableX - paddingX,
    minY: paddingY,
    maxY: availableY - paddingY,
  };
}

export function applyStickerPlacement(element: HTMLElement, placement: StickerPlacement) {
  element.dataset.scattered = 'true';
  const bounds = placementBounds(element);
  const left = bounds.minX + placement.xRatio * (bounds.maxX - bounds.minX);
  const top = bounds.minY + placement.yRatio * (bounds.maxY - bounds.minY);
  element.style.setProperty('--holiday-x', `${left}px`);
  element.style.setProperty('--holiday-y', `${top}px`);
}

export function randomizeStickerPlacement(element: HTMLElement, others: HTMLElement[]) {
  const previous = element.getBoundingClientRect();
  element.dataset.scattered = 'true';
  const bounds = placementBounds(element);
  const occupied = others
    .filter((other) => other !== element && !other.dataset.popped)
    .map((other) => other.getBoundingClientRect())
    .filter((rect) => rect.width > 0);
  const minimumDistance = Math.hypot(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) * 0.3;
  let best: StickerPlacement = { xRatio: 0.5, yRatio: 0.5 };
  let fewestOverlaps = Infinity;
  let farthestDistance = -Infinity;

  for (let attempt = 0; attempt < 48; attempt++) {
    const candidate = { xRatio: Math.random(), yRatio: Math.random() };
    const left = bounds.minX + candidate.xRatio * (bounds.maxX - bounds.minX);
    const top = bounds.minY + candidate.yRatio * (bounds.maxY - bounds.minY);
    const right = left + bounds.width;
    const bottom = top + bounds.height;
    const overlaps = occupied.filter(
      (rect) =>
        left < rect.right + 12 &&
        right > rect.left - 12 &&
        top < rect.bottom + 12 &&
        bottom > rect.top - 12,
    ).length;
    const distance = Math.hypot(
      left + bounds.width / 2 - previous.left - previous.width / 2,
      top + bounds.height / 2 - previous.top - previous.height / 2,
    );
    if (overlaps < fewestOverlaps || (overlaps === fewestOverlaps && distance > farthestDistance)) {
      best = candidate;
      fewestOverlaps = overlaps;
      farthestDistance = distance;
    }
    if (overlaps === 0 && distance >= minimumDistance) {
      best = candidate;
      break;
    }
  }
  applyStickerPlacement(element, best);
  return best;
}
