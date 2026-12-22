import { cloneHolidayArtwork } from './holidayArtwork';

function smooth(progress: number) {
  const value = Math.max(0, Math.min(1, progress));
  return value * value * value * (value * (value * 6 - 15) + 10);
}

export function shuffleHolidayStickers(
  elements: HTMLElement[],
  motionAllowed: boolean,
  onFinish: () => void,
  arrange?: () => void,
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
  const durationSeconds = 2.6;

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
    const enter = smooth(progress / 0.23);
    const leave = smooth((progress - 0.52) / 0.48);
    const orbitWeight = enter * (1 - leave);
    const time = elapsedSeconds * 3;

    // Loading cards can change the scrollbar width; follow the current destination.
    const destinations = flights.map((flight) => ({
      rect: flight.element.getBoundingClientRect(),
      idle: new DOMMatrixReadOnly(getComputedStyle(flight.sourceFloat).transform),
    }));
    for (const [index, flight] of flights.entries()) {
      const { from, phase, speed, inclination, artwork } = flight;
      const { rect: to, idle } = destinations[index];
      const angle = time * speed + phase;
      const orbitX = Math.cos(angle) * radius + Math.sin(time * 1.73 + phase) * radius * 0.2;
      const orbitY = Math.sin(angle * 1.31 + phase) * radius * 0.78;
      const orbitZ = Math.sin(angle * 0.91 + phase * 1.7) * radius * 0.65;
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
      const scale =
        1 + (to.width / from.width - 1) * smooth(progress) + (perspective - 1) * orbitWeight;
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
    }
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
