import { renderJellySticker, type JellyPose } from './jellyRenderer';
import { shuffleHolidayStickers } from './holidayShuffle';
import { popHolidaySticker } from './holidayPop';
import { enableHolidayDragging } from './holidayDrag';
import type { GatherEffect } from './holidayGatherEffects';
import {
  applyStickerPlacement,
  moveStickerPlacement,
  randomizeStickerPlacement,
  type StickerPlacement,
} from './holidayPlacement';

type StickerMotion = {
  element: HTMLElement;
  context: CanvasRenderingContext2D;
  texture: HTMLImageElement;
  pose: JellyPose;
  centerX: number;
  centerY: number;
  size: number;
  visible: boolean;
  targetX: number;
  targetY: number;
  targetHover: number;
  placement: StickerPlacement | null;
  offsetX: number;
  offsetY: number;
  velocityX: number;
  velocityY: number;
  targetOffsetX: number;
  targetOffsetY: number;
};

export function animateHolidayStickers(scene: HTMLElement) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const stickers: StickerMotion[] = [];
  const elements = [...scene.querySelectorAll<HTMLElement>('.holiday-sticker')];
  const pops = new Map<HTMLElement, () => void>();
  let lastTap: { element: HTMLElement; time: number; x: number; y: number } | undefined;
  let cancelShuffle: (() => void) | undefined;
  let shuffling = false;
  let disposed = false;
  let animationFrame = 0;
  let previousFrameAt = performance.now();

  function resetStickerPointer(sticker: StickerMotion) {
    sticker.targetX = 0;
    sticker.targetY = 0;
    sticker.targetHover = 0;
    sticker.targetOffsetX = 0;
    sticker.targetOffsetY = 0;
  }

  function resetPointer() {
    stickers.forEach(resetStickerPointer);
  }

  function measure() {
    for (const sticker of stickers) {
      const rect = sticker.element.getBoundingClientRect();
      // Measure from the resting position so displacement cannot chase itself.
      sticker.centerX = rect.left + rect.width / 2 - sticker.offsetX;
      sticker.centerY = rect.top + rect.height / 2 - sticker.offsetY;
      sticker.size = rect.width;
      sticker.visible = rect.width > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
    }
  }

  function resizeSticker(sticker: StickerMotion) {
    const width = Number.parseFloat(getComputedStyle(sticker.element).width);
    const artworkScale = Number.parseFloat(
      getComputedStyle(sticker.element.querySelector<HTMLElement>('.holiday-float')!).scale,
    );
    // Include Retina density and headroom for the existing scale and deformation.
    const pixels = Math.min(1024, Math.ceil(width * artworkScale * window.devicePixelRatio * 1.35));
    const canvas = sticker.context.canvas;
    if (canvas.width === pixels && canvas.height === pixels) return;
    canvas.width = canvas.height = pixels;
    renderJellySticker(sticker.context, sticker.texture, sticker.pose);
  }

  function updateLayout() {
    dragging.cancel();
    resetPointer();
    for (const sticker of stickers) {
      if (sticker.placement) applyStickerPlacement(sticker.element, sticker.placement);
      resizeSticker(sticker);
    }
    measure();
  }

  function movePointer(event: PointerEvent) {
    if (dragging.active()) return;
    if (reducedMotion.matches || shuffling || event.pointerType !== 'mouse') return;
    if (
      event.buttons !== 0 ||
      (event.target instanceof Element && event.target.closest('dialog[open], [role="dialog"]'))
    ) {
      resetPointer();
      return;
    }
    for (const sticker of stickers) {
      if (!sticker.visible || sticker.element.dataset.popped || shuffling) continue;
      const dx = sticker.centerX - event.clientX;
      const dy = sticker.centerY - event.clientY;
      const distance = Math.hypot(dx, dy);
      const radius = Math.max(100, sticker.size * 1.4);
      const influence = Math.max(0, 1 - distance / radius);
      const inRow = scene.dataset.gathered && !sticker.element.dataset.scattered;
      const push = inRow ? 0 : influence * influence * 25;
      sticker.targetOffsetX = (dx / Math.max(distance, 24)) * push;
      sticker.targetOffsetY = (dy / Math.max(distance, 24)) * push;
      sticker.targetX = Math.max(-1, Math.min(1, -dx / (sticker.size / 2))) * influence;
      sticker.targetY = Math.max(-1, Math.min(1, -dy / (sticker.size / 2))) * influence;
      sticker.targetHover = influence;
    }
  }

  function frame(now: number) {
    const delta = Math.min((now - previousFrameAt) / 16.67, 2);
    previousFrameAt = now;
    const smoothing = 1 - Math.pow(0.85, delta);
    const damping = Math.pow(0.7, delta);
    for (const sticker of stickers) {
      if (!sticker.visible || sticker.element.dataset.popped || shuffling) continue;
      const { pose } = sticker;
      const moving =
        Math.abs(sticker.targetOffsetX - sticker.offsetX) +
          Math.abs(sticker.targetOffsetY - sticker.offsetY) +
          Math.abs(sticker.velocityX) +
          Math.abs(sticker.velocityY) >
        0.001;
      if (moving) {
        sticker.velocityX += (sticker.targetOffsetX - sticker.offsetX) * 0.042 * delta;
        sticker.velocityY += (sticker.targetOffsetY - sticker.offsetY) * 0.042 * delta;
        sticker.velocityX *= damping;
        sticker.velocityY *= damping;
        sticker.offsetX += sticker.velocityX * delta;
        sticker.offsetY += sticker.velocityY * delta;
        sticker.element.style.translate = `${sticker.offsetX}px ${sticker.offsetY}px`;
      }
      const deforming =
        Math.abs(pose.x - sticker.targetX) +
          Math.abs(pose.y - sticker.targetY) +
          Math.abs(pose.hover - sticker.targetHover) >
        0.001;
      if (!deforming) continue;
      pose.x += (sticker.targetX - pose.x) * smoothing;
      pose.y += (sticker.targetY - pose.y) * smoothing;
      pose.hover += (sticker.targetHover - pose.hover) * smoothing;
      renderJellySticker(sticker.context, sticker.texture, pose);
    }
    animationFrame = requestAnimationFrame(frame);
  }

  function relocate(element: HTMLElement) {
    const sticker = stickers.find((entry) => entry.element === element);
    if (!sticker) return;
    element.style.removeProperty('width');
    sticker.placement = randomizeStickerPlacement(element, elements);
    resizeSticker(sticker);
    sticker.offsetX = sticker.offsetY = 0;
    sticker.velocityX = sticker.velocityY = 0;
    resetStickerPointer(sticker);
    element.style.removeProperty('translate');
    measure();
  }

  function pop(element: HTMLElement) {
    if (disposed || shuffling || pops.has(element)) return;
    if (document.activeElement === element) {
      elements
        .find(
          (other) =>
            other !== element && !other.dataset.popped && other.getBoundingClientRect().width > 0,
        )
        ?.focus({ preventScroll: true });
    }
    const cancel = popHolidaySticker(
      element,
      () => !reducedMotion.matches && !document.hidden,
      () => relocate(element),
      () => {
        pops.delete(element);
        measure();
      },
    );
    pops.set(element, cancel);
    const sticker = stickers.find((entry) => entry.element === element);
    if (sticker) resetStickerPointer(sticker);
  }

  function eventSticker(event: Event) {
    if (!(event.target instanceof Element)) return null;
    const element = event.target.closest<HTMLElement>('.holiday-sticker');
    return element && scene.contains(element) ? element : null;
  }

  function doubleClick(event: MouseEvent) {
    const element = eventSticker(event);
    if (!element) return;
    event.preventDefault();
    pop(element);
  }

  function keyboardClick(event: MouseEvent) {
    if (event.detail !== 0) return;
    const element = eventSticker(event);
    if (element) pop(element);
  }

  function tap(event: PointerEvent) {
    if (event.pointerType === 'mouse') return;
    const element = eventSticker(event);
    if (!element) return;
    const now = performance.now();
    if (
      lastTap &&
      lastTap.element === element &&
      now - lastTap.time < 350 &&
      Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 24
    ) {
      event.preventDefault();
      lastTap = undefined;
      pop(element);
    } else {
      lastTap = { element, time: now, x: event.clientX, y: event.clientY };
    }
  }

  function stopShuffle() {
    cancelShuffle?.();
    cancelShuffle = undefined;
    shuffling = false;
  }

  function rearrange(arrange?: () => void, effect: GatherEffect = 'vortex') {
    if (disposed) return;
    dragging.cancel();
    stopShuffle();
    resetPointer();
    for (const sticker of stickers) {
      sticker.offsetX = sticker.offsetY = 0;
      sticker.velocityX = sticker.velocityY = 0;
      sticker.element.style.removeProperty('translate');
    }
    cancelShuffle = shuffleHolidayStickers(
      elements,
      !reducedMotion.matches && !document.hidden,
      () => {
        cancelShuffle = undefined;
        shuffling = false;
        measure();
      },
      arrange,
      effect,
    );
    shuffling = cancelShuffle !== undefined;
    measure();
  }

  function shuffle() {
    if (!scene.dataset.gathered) {
      rearrange();
      return;
    }
    rearrange(() => {
      delete scene.dataset.gathered;
      for (const sticker of stickers) resizeSticker(sticker);
    });
  }

  function gather(effect: GatherEffect = 'vortex') {
    rearrange(() => {
      scene.dataset.gathered = 'true';
      for (const element of elements) {
        delete element.dataset.scattered;
        element.style.removeProperty('--holiday-x');
        element.style.removeProperty('--holiday-y');
        element.style.removeProperty('width');
      }
      for (const sticker of stickers) {
        sticker.placement = null;
        resizeSticker(sticker);
      }
    }, effect);
  }

  function updatePlayback() {
    dragging.cancel();
    stopShuffle();
    cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    resetPointer();
    if (reducedMotion.matches) {
      for (const sticker of stickers) {
        sticker.offsetX = sticker.offsetY = 0;
        sticker.velocityX = sticker.velocityY = 0;
        sticker.pose = { x: 0, y: 0, hover: 0 };
        sticker.element.style.removeProperty('translate');
        renderJellySticker(sticker.context, sticker.texture, sticker.pose);
      }
    } else if (!document.hidden && stickers.length > 0) {
      measure();
      previousFrameAt = performance.now();
      animationFrame = requestAnimationFrame(frame);
    }
  }

  function loadSticker(element: HTMLElement, image: HTMLImageElement) {
    if (disposed) return;
    const canvas = element.querySelector('canvas');
    const context = canvas?.getContext('2d');
    // Keep the static artwork when canvas is unavailable.
    if (!canvas || !context) return;
    const sticker: StickerMotion = {
      element,
      context,
      texture: image,
      pose: { x: 0, y: 0, hover: 0 },
      centerX: 0,
      centerY: 0,
      size: 0,
      visible: false,
      targetX: 0,
      targetY: 0,
      targetHover: 0,
      placement: null,
      offsetX: 0,
      offsetY: 0,
      velocityX: 0,
      velocityY: 0,
      targetOffsetX: 0,
      targetOffsetY: 0,
    };
    resizeSticker(sticker);
    element.classList.add('is-ready');
    stickers.push(sticker);
    measure();
    if (!animationFrame && !reducedMotion.matches && !document.hidden) {
      previousFrameAt = performance.now();
      animationFrame = requestAnimationFrame(frame);
    }
  }

  const dragging = enableHolidayDragging(scene, {
    enabled: (element) => !disposed && !shuffling && !pops.has(element),
    start(element) {
      lastTap = undefined;
      resetPointer();
      const sticker = stickers.find((entry) => entry.element === element);
      if (!sticker) return;
      sticker.offsetX = sticker.offsetY = 0;
      sticker.velocityX = sticker.velocityY = 0;
      element.style.removeProperty('translate');
    },
    move(element, left, top, dx, dy) {
      const sticker = stickers.find((entry) => entry.element === element);
      if (!sticker) return;
      sticker.placement = moveStickerPlacement(element, left, top);
      sticker.targetX = Math.max(-1, Math.min(1, dx / 30));
      sticker.targetY = Math.max(-1, Math.min(1, dy / 30));
      sticker.targetHover = 0.8;
      measure();
    },
    finish(element) {
      const sticker = stickers.find((entry) => entry.element === element);
      if (sticker) resetStickerPointer(sticker);
      measure();
    },
  });

  scene.addEventListener('dblclick', doubleClick);
  scene.addEventListener('click', keyboardClick);
  scene.addEventListener('pointerup', tap);
  const sources = elements.map((element) => {
    const image = new Image();
    const load = () => loadSticker(element, image);
    const error = () => console.error('Не удалось загрузить стикер:', element.dataset.sticker);
    image.addEventListener('load', load, { once: true });
    image.addEventListener('error', error, { once: true });
    image.src = element.querySelector('img')!.src;
    return { image, load, error };
  });
  window.addEventListener('pointermove', movePointer, { passive: true });
  window.addEventListener('pointercancel', resetPointer);
  window.addEventListener('blur', resetPointer);
  window.addEventListener('resize', updateLayout, { passive: true });
  window.addEventListener('scroll', updateLayout, { passive: true });
  document.documentElement.addEventListener('pointerleave', resetPointer);
  document.addEventListener('visibilitychange', updatePlayback);
  reducedMotion.addEventListener('change', updatePlayback);

  function dispose() {
    disposed = true;
    dragging.dispose();
    stopShuffle();
    for (const cancel of pops.values()) cancel();
    pops.clear();
    delete scene.dataset.gathered;
    for (const element of elements) {
      delete element.dataset.scattered;
      element.style.removeProperty('--holiday-x');
      element.style.removeProperty('--holiday-y');
      element.style.removeProperty('width');
    }
    scene.removeEventListener('dblclick', doubleClick);
    scene.removeEventListener('click', keyboardClick);
    scene.removeEventListener('pointerup', tap);
    cancelAnimationFrame(animationFrame);
    for (const { image, load, error } of sources) {
      image.removeEventListener('load', load);
      image.removeEventListener('error', error);
    }
    window.removeEventListener('pointermove', movePointer);
    window.removeEventListener('pointercancel', resetPointer);
    window.removeEventListener('blur', resetPointer);
    window.removeEventListener('resize', updateLayout);
    window.removeEventListener('scroll', updateLayout);
    document.documentElement.removeEventListener('pointerleave', resetPointer);
    document.removeEventListener('visibilitychange', updatePlayback);
    reducedMotion.removeEventListener('change', updatePlayback);
  }

  return { shuffle, gather, dispose };
}
