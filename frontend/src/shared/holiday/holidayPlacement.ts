export type StickerPlacement = { xRatio: number; yRatio: number; manual?: boolean };

function placementBounds(element: HTMLElement, padding = 48) {
  const { width, height } = element.getBoundingClientRect();
  const availableX = Math.max(0, document.documentElement.clientWidth - width);
  const availableY = Math.max(0, window.innerHeight - height);
  // Leave room for the enlarged artwork, its tilt and pointer repulsion.
  const paddingX = Math.min(padding, availableX / 2);
  const paddingY = Math.min(padding, availableY / 2);
  return {
    width,
    height,
    minX: paddingX,
    maxX: availableX - paddingX,
    minY: paddingY,
    maxY: availableY - paddingY,
  };
}

function placementPosition(
  bounds: ReturnType<typeof placementBounds>,
  placement: StickerPlacement,
) {
  const left = bounds.minX + placement.xRatio * (bounds.maxX - bounds.minX);
  const top = bounds.minY + placement.yRatio * (bounds.maxY - bounds.minY);
  const centerLeft = document.documentElement.clientWidth * 0.25;
  const centerRight = document.documentElement.clientWidth * 0.75;
  const centerTop = window.innerHeight * 0.25;
  const centerBottom = window.innerHeight * 0.75;

  if (
    placement.manual ||
    left + bounds.width <= centerLeft ||
    left >= centerRight ||
    top + bounds.height <= centerTop ||
    top >= centerBottom
  ) {
    return { left, top };
  }

  const edges = [
    { left: centerLeft - bounds.width, top },
    { left: centerRight, top },
    { left, top: centerTop - bounds.height },
    { left, top: centerBottom },
  ].filter(
    (position) =>
      position.left >= bounds.minX &&
      position.left <= bounds.maxX &&
      position.top >= bounds.minY &&
      position.top <= bounds.maxY,
  );

  // Tiny viewports may not fit the artwork beside the central area.
  let closest = {
    left: placement.xRatio < 0.5 ? bounds.minX : bounds.maxX,
    top: placement.yRatio < 0.5 ? bounds.minY : bounds.maxY,
  };
  let shortestDistance = Infinity;
  for (const edge of edges) {
    const distance = Math.hypot(edge.left - left, edge.top - top);
    if (distance < shortestDistance) {
      closest = edge;
      shortestDistance = distance;
    }
  }
  return closest;
}

export function applyStickerPlacement(element: HTMLElement, placement: StickerPlacement) {
  element.dataset.scattered = 'true';
  const bounds = placementBounds(element, placement.manual ? 8 : 48);
  const { left, top } = placementPosition(bounds, placement);
  element.style.setProperty('--holiday-x', `${left}px`);
  element.style.setProperty('--holiday-y', `${top}px`);
}

export function moveStickerPlacement(element: HTMLElement, left: number, top: number) {
  element.dataset.scattered = 'true';
  const bounds = placementBounds(element, 8);
  const ratio = (value: number, min: number, max: number) =>
    max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;
  const placement: StickerPlacement = {
    xRatio: ratio(left, bounds.minX, bounds.maxX),
    yRatio: ratio(top, bounds.minY, bounds.maxY),
    manual: true,
  };
  applyStickerPlacement(element, placement);
  return placement;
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
  let best: StickerPlacement = { xRatio: 0, yRatio: 0 };
  let fewestOverlaps = Infinity;
  let farthestDistance = -Infinity;

  for (let attempt = 0; attempt < 48; attempt++) {
    const candidate = { xRatio: Math.random(), yRatio: Math.random() };
    const { left, top } = placementPosition(bounds, candidate);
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
