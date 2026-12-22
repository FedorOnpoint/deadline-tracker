import { useEffect, useRef } from 'react';

export function HolidaySnowfall() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const surface = canvas.current!;
    const context = surface.getContext('2d');
    if (!context) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let width = 0;
    let height = 0;
    let animationFrame = 0;
    let previousTime = 0;
    let lightTheme = false;
    let flakes: { x: number; y: number; radius: number; phase: number; opacity: number }[] = [];

    const glow = document.createElement('canvas');
    glow.width = glow.height = 24;
    const glowContext = glow.getContext('2d');
    if (!glowContext) return;

    function updateAppearance() {
      lightTheme = document.documentElement.dataset.theme === 'light';
      const gradient = glowContext!.createRadialGradient(12, 12, 0, 12, 12, 12);
      gradient.addColorStop(0, lightTheme ? '#638aa3' : '#ffffff');
      gradient.addColorStop(0.35, lightTheme ? '#8fb4cadd' : '#e0f0ebdd');
      gradient.addColorStop(1, lightTheme ? '#8fb4ca00' : '#d5e9e300');
      glowContext!.clearRect(0, 0, 24, 24);
      glowContext!.fillStyle = gradient;
      glowContext!.fillRect(0, 0, 24, 24);
    }

    function resize() {
      width = document.documentElement.clientWidth;
      height = window.innerHeight;
      const density = Math.min(window.devicePixelRatio || 1, 2);
      surface.width = Math.round(width * density);
      surface.height = Math.round(height * density);
      context!.setTransform(density, 0, 0, density, 0, 0);
      flakes = Array.from(
        { length: Math.min(72, Math.max(24, Math.round((width * height) / 22000))) },
        () => ({
          x: Math.random() * width,
          y: Math.random() * height,
          radius: 0.7 + Math.random() * 2.3,
          phase: Math.random() * Math.PI * 2,
          opacity: 0.25 + Math.random() * 0.45,
        }),
      );
    }

    function frame(now: number) {
      const elapsed = previousTime ? Math.min((now - previousTime) / 1000, 0.05) : 0;
      previousTime = now;
      context!.clearRect(0, 0, width, height);
      for (const flake of flakes) {
        flake.y += (10 + flake.radius * 8) * elapsed;
        if (flake.y > height + 12) {
          flake.y = -12;
          flake.x = Math.random() * width;
        }
        const x = flake.x + Math.sin(now / 6000 + flake.phase) * (8 + flake.radius * 5);
        const size = flake.radius * 4;
        context!.globalAlpha = flake.opacity + (lightTheme ? 0.15 : 0);
        context!.drawImage(glow, x - size / 2, flake.y - size / 2, size, size);
      }
      animationFrame = requestAnimationFrame(frame);
    }

    function updatePlayback() {
      cancelAnimationFrame(animationFrame);
      previousTime = 0;
      context!.clearRect(0, 0, width, height);
      if (!reducedMotion.matches && !document.hidden) {
        animationFrame = requestAnimationFrame(frame);
      }
    }

    updateAppearance();
    const themeObserver = new MutationObserver(updateAppearance);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    resize();
    updatePlayback();
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', updatePlayback);
    reducedMotion.addEventListener('change', updatePlayback);
    return () => {
      cancelAnimationFrame(animationFrame);
      themeObserver.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', updatePlayback);
      reducedMotion.removeEventListener('change', updatePlayback);
    };
  }, []);

  return <canvas className="holiday-snowfall" ref={canvas} aria-hidden="true" />;
}
