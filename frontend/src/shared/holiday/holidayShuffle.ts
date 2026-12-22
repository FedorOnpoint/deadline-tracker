import { cloneHolidayArtwork } from './holidayArtwork';
import { createGatherEffects, type GatherEffect } from './holidayGatherEffects';

function smooth(progress: number) {
  const value = Math.max(0, Math.min(1, progress));
  return value * value * value * (value * (value * 6 - 15) + 10);
}

export function shuffleHolidayStickers(
  elements: HTMLElement[],
  motionAllowed: boolean,
  onFinish: () => void,
  arrange?: () => void,
  effect: GatherEffect = 'vortex',
) {
  const before = elements.map((element) => ({
    rect: element.getBoundingClientRect(),
    idle: new DOMMatrixReadOnly(
      getComputedStyle(element.querySelector<HTMLElement>('.holiday-float')!).transform,
    ),
    slot: element.dataset.slot!,
  }));
  if (arrange) {
    arrange();
  } else {
    elements.forEach((element, index) => {
      element.dataset.slot = before[before.length - 1 - index].slot;
    });
  }
  if (!motionAllowed) return;

  const overlay = document.createElement('div');
  overlay.className = 'holiday-effect-layer holiday-vortex-overlay';
  overlay.setAttribute('aria-hidden', 'true');
  document.body.append(overlay);
  const lighting = createGatherEffects(overlay, effect);
  const centerX = window.innerWidth / 2;
  const centerY = Math.min(window.innerHeight * 0.43, 420);
  const radius = Math.min(window.innerWidth * 0.28, window.innerHeight * 0.25, 240);
  const flights = elements.flatMap((element, index) => {
    const from = before[index].rect;
    const to = element.getBoundingClientRect();
    if (!from.width || !to.width || element.dataset.popped) return [];
    const artwork = cloneHolidayArtwork(element);
    artwork.style.width = `${from.width}px`;
    overlay.append(artwork);
    element.style.visibility = 'hidden';
    return [
      {
        element,
        artwork,
        from,
        idle: before[index].idle,
        float: artwork.querySelector<HTMLElement>('.holiday-float')!,
        sourceFloat: element.querySelector<HTMLElement>('.holiday-float')!,
        phase: (index * Math.PI * 2) / elements.length + Math.random() * 0.45,
        inclination: (index - 2.5) * 0.52,
        speed: 0.85 + index * 0.13,
      },
    ];
  });
  let animationFrame = 0;
  let finished = false;
  const startedAt = performance.now();
  const durationSeconds = effect === 'vortex' ? 2.6 : 3.2;

  function cleanup() {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(animationFrame);
    overlay.remove();
    for (const flight of flights) flight.element.style.removeProperty('visibility');
  }

  function frame(now: number) {
    const elapsedSeconds = Math.min((now - startedAt) / 1000, durationSeconds);
    const progress = elapsedSeconds / durationSeconds;
    const time = elapsedSeconds * 3;
    const points: { x: number; y: number }[] = [];

    // Loading cards can change the scrollbar width; follow the current destination.
    const destinations = flights.map((flight) => ({
      rect: flight.element.getBoundingClientRect(),
      idle: new DOMMatrixReadOnly(getComputedStyle(flight.sourceFloat).transform),
    }));
    for (const [index, flight] of flights.entries()) {
      const { from, phase, speed, inclination, artwork } = flight;
      const { rect: to, idle } = destinations[index];
      const localProgress =
        effect === 'comet'
          ? Math.max(0, (progress - index * 0.025) / (1 - index * 0.025))
          : progress;
      const enter = smooth(localProgress / (effect === 'vortex' ? 0.23 : 0.4));
      const leave = smooth(
        (localProgress - (effect === 'portal' ? 0.6 : 0.52)) / (effect === 'portal' ? 0.4 : 0.48),
      );
      const orbitWeight = enter * (1 - leave);
      const angle =
        effect === 'comet' ? localProgress * 7 - 3 + index * 0.25 : time * speed + phase;
      let orbitX = Math.cos(angle) * radius + Math.sin(time * 1.73 + phase) * radius * 0.2;
      let orbitY = Math.sin(angle * 1.31 + phase) * radius * 0.78;
      let orbitZ = Math.sin(angle * 0.91 + phase * 1.7) * radius * 0.65;
      if (effect === 'electric' || effect === 'supernova') {
        const collapse = Math.pow(1 - Math.min(localProgress / 0.5, 1), 1.5);
        const spin = angle * (effect === 'electric' ? 2 : 0.7);
        orbitX = Math.cos(spin) * radius * collapse;
        orbitY = Math.sin(spin) * radius * collapse;
        orbitZ *= collapse;
      } else if (effect === 'portal') {
        orbitX = Math.cos(angle) * radius;
        orbitY = Math.sin(angle) * radius * 0.5;
        orbitZ = Math.cos(angle) * radius * 0.4;
      } else if (effect === 'comet') {
        orbitX = Math.cos(angle) * radius * 1.5;
        orbitY = Math.sin(angle) * radius * 0.7;
        orbitZ = Math.sin(angle) * radius * 0.25;
      }
      const tilt = inclination + Math.sin(time * 0.43 + phase) * 0.4;
      const rotatedY = orbitY * Math.cos(tilt) - orbitZ * Math.sin(tilt);
      const rotatedZ = orbitY * Math.sin(tilt) + orbitZ * Math.cos(tilt);
      const perspective = 850 / (850 - rotatedZ);
      const orbitCenterX = centerX + orbitX * perspective;
      const orbitCenterY = centerY + rotatedY * perspective;
      const startX = from.left + from.width / 2;
      const startY = from.top + from.height / 2;
      const endX = to.left + to.width / 2;
      const endY = to.top + to.height / 2;
      const gatheredX = startX + (orbitCenterX - startX) * enter;
      const gatheredY = startY + (orbitCenterY - startY) * enter;
      const x = gatheredX + (endX - gatheredX) * leave - from.width / 2;
      const y = gatheredY + (endY - gatheredY) * leave - from.height / 2;
      let scale =
        1 + (to.width / from.width - 1) * smooth(progress) + (perspective - 1) * orbitWeight;
      if (effect === 'portal') scale *= 1 - 0.82 * Math.sin((Math.PI * orbitWeight) / 2);
      if (effect === 'electric' || effect === 'supernova') scale *= 1 - 0.55 * orbitWeight;
      const rotation = Math.sin(angle * 0.67) * 42 * orbitWeight;
      const settle = smooth(progress);
      const idleX = flight.idle.e + (idle.e - flight.idle.e) * settle;
      const idleY = flight.idle.f + (idle.f - flight.idle.f) * settle;
      const startAngle = Math.atan2(flight.idle.b, flight.idle.a);
      const endAngle = Math.atan2(idle.b, idle.a);
      const idleAngle = startAngle + (endAngle - startAngle) * settle;
      // Match the live sticker's idle pose before removing the flight layer.
      flight.float.style.transform = `translate(${idleX / scale}px, ${idleY / scale}px) rotate(${idleAngle}rad)`;
      artwork.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${rotation}deg) scale(${scale})`;
      artwork.style.zIndex = String(Math.round(rotatedZ + radius * 2));
      points.push({ x: x + from.width / 2, y: y + from.height / 2 });
    }
    lighting.draw(progress, elapsedSeconds, points);
    if (progress === 1) {
      cleanup();
      onFinish();
    } else {
      animationFrame = requestAnimationFrame(frame);
    }
  }

  if (flights.length === 0) {
    cleanup();
    return;
  }
  frame(startedAt);
  return cleanup;
}
