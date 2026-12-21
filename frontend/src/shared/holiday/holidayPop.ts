import { cloneHolidayArtwork } from './holidayArtwork';

const colors = ['#a4e6cf', '#ff7969', '#f4d781', '#fff4da', '#f6a4c4'];
const shapes = ['✦', '✳', '●'];

export function popHolidaySticker(
  element: HTMLElement,
  motionAllowed: () => boolean,
  relocate: () => void,
  onFinish: () => void,
) {
  const rect = element.getBoundingClientRect();
  const animations: Animation[] = [];
  let overlay: HTMLDivElement | undefined;
  let timer = 0;
  let finished = false;
  element.dataset.popped = 'true';

  function clearBurst() {
    for (const animation of animations) {
      animation.onfinish = null;
      animation.cancel();
    }
    animations.length = 0;
    overlay?.remove();
    overlay = undefined;
  }

  function cleanup() {
    if (finished) return;
    finished = true;
    window.clearTimeout(timer);
    clearBurst();
    delete element.dataset.popped;
  }

  function complete() {
    cleanup();
    onFinish();
  }

  if (motionAllowed()) {
    overlay = document.createElement('div');
    overlay.className = 'holiday-effect-layer holiday-pop-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    document.body.append(overlay);
    const artwork = cloneHolidayArtwork(element);
    artwork.style.width = `${rect.width}px`;
    artwork.style.left = `${rect.left}px`;
    artwork.style.top = `${rect.top}px`;
    overlay.append(artwork);
    animations.push(
      artwork.animate(
        [
          { transform: 'scale(1)', opacity: 1 },
          { transform: 'scale(1.24, 0.82) rotate(-8deg)', opacity: 1, offset: 0.35 },
          { transform: 'scale(0.1, 1.35) rotate(12deg)', opacity: 0 },
        ],
        { duration: 360, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'both' },
      ),
    );

    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const ring = document.createElement('span');
    ring.className = 'holiday-pop-ring';
    ring.style.left = `${centerX}px`;
    ring.style.top = `${centerY}px`;
    overlay.append(ring);
    animations.push(
      ring.animate(
        [
          { transform: 'translate(-50%, -50%) scale(0.1)', opacity: 0.9 },
          { transform: 'translate(-50%, -50%) scale(2.4)', opacity: 0 },
        ],
        { duration: 650, easing: 'ease-out', fill: 'both' },
      ),
    );

    for (let index = 0; index < 18; index++) {
      const particle = document.createElement('span');
      particle.className = 'holiday-pop-particle';
      particle.textContent = shapes[index % shapes.length];
      particle.style.color = colors[index % colors.length];
      particle.style.left = `${centerX}px`;
      particle.style.top = `${centerY}px`;
      particle.style.fontSize = `${12 + (index % 4) * 3}px`;
      overlay.append(particle);
      const angle = (index / 18) * Math.PI * 2;
      const distance = rect.width * (0.55 + Math.random() * 0.55);
      const x = Math.cos(angle) * distance;
      const y = Math.sin(angle) * distance;
      const animation = particle.animate(
        [
          { transform: 'translate(-50%, -50%) scale(0.2)', opacity: 0 },
          {
            transform: `translate(calc(-50% + ${x * 0.35}px), calc(-50% + ${y * 0.35}px)) scale(1.2) rotate(30deg)`,
            opacity: 1,
            offset: 0.22,
          },
          {
            transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y + 55}px)) scale(0.15) rotate(${index % 2 === 0 ? 160 : -160}deg)`,
            opacity: 0,
          },
        ],
        { duration: 1100, delay: 60, easing: 'ease-out', fill: 'both' },
      );
      animations.push(animation);
    }
    animations[animations.length - 1].onfinish = clearBurst;
  }

  timer = window.setTimeout(() => {
    clearBurst();
    relocate();
    delete element.dataset.popped;
    if (!motionAllowed()) {
      complete();
      return;
    }
    const artwork = element.querySelector<HTMLElement>('.holiday-travel')!;
    const appear = artwork.animate(
      [
        { transform: 'scale(0.65)', opacity: 0 },
        { transform: 'scale(1.08)', opacity: 1, offset: 0.65 },
        { transform: 'scale(1)', opacity: 1 },
      ],
      { duration: 550, easing: 'cubic-bezier(0.2, 0.7, 0.25, 1)', fill: 'both' },
    );
    animations.push(appear);
    appear.onfinish = complete;
  }, 10000);

  return cleanup;
}
