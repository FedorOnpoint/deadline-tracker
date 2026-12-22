export const gatherEffects = [
  { value: 'vortex', label: 'Вихрь' },
  { value: 'electric', label: 'Электрическая буря' },
  { value: 'portal', label: 'Портал' },
  { value: 'comet', label: 'Кометный дождь' },
  { value: 'supernova', label: 'Сверхновая' },
] as const;

export type GatherEffect = (typeof gatherEffects)[number]['value'];
type FlightPoint = { x: number; y: number };

export function createGatherEffects(layer: HTMLElement, effect: GatherEffect) {
  const canvas = document.createElement('canvas');
  canvas.className = 'holiday-gather-glow';
  layer.prepend(canvas);
  const context = canvas.getContext('2d');
  if (!context) return { draw() {} };
  const width = window.innerWidth;
  const height = window.innerHeight;
  const density = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  context.scale(density, density);
  const centerX = width / 2;
  const centerY = Math.min(height * 0.43, 420);
  const radius = Math.min(width * 0.3, height * 0.3, 280);
  const trails: FlightPoint[][] = [];
  const colors = {
    vortex: ['#9df4d5', '#77b9ff'],
    electric: ['#66e9ff', '#bd8bff'],
    portal: ['#cc8aff', '#669bff'],
    comet: ['#ffd684', '#ff9774'],
    supernova: ['#ffb3da', '#ffe4a3'],
  }[effect];

  function stroke(points: FlightPoint[], color: string, thickness: number, glow = 12) {
    if (!points.length) return;
    context!.beginPath();
    points.forEach((point, index) => {
      if (index === 0) context!.moveTo(point.x, point.y);
      else context!.lineTo(point.x, point.y);
    });
    context!.strokeStyle = color;
    context!.lineWidth = thickness;
    context!.lineCap = 'round';
    context!.shadowColor = color;
    context!.shadowBlur = glow;
    context!.stroke();
    context!.shadowBlur = 0;
  }

  return {
    draw(progress: number, time: number, points: FlightPoint[]) {
      const intensity = Math.sin(Math.PI * progress);
      context.clearRect(0, 0, width, height);
      context.globalCompositeOperation = 'source-over';
      context.fillStyle = `rgba(6, 9, 25, ${intensity * 0.18})`;
      context.fillRect(0, 0, width, height);
      context.globalCompositeOperation = 'lighter';
      context.globalAlpha = intensity;

      const halo = context.createRadialGradient(
        centerX,
        centerY,
        0,
        centerX,
        centerY,
        radius * 1.8,
      );
      halo.addColorStop(0, colors[0] + '32');
      halo.addColorStop(0.35, colors[1] + '1a');
      halo.addColorStop(1, colors[1] + '00');
      context.fillStyle = halo;
      context.fillRect(0, 0, width, height);

      points.forEach((point, index) => {
        const trail = (trails[index] ??= []);
        trail.push(point);
        if (trail.length > 22) trail.shift();
        const color = colors[index % colors.length];
        context.globalAlpha = intensity * 0.32;
        stroke(trail, color, effect === 'comet' ? 12 : 5, 18);
        context.globalAlpha = intensity * 0.85;
        stroke(trail.slice(-12), color, 1.5, 9);

        if (effect === 'electric' && progress < 0.76) {
          const bolt = Array.from({ length: 13 }, (_, step) => {
            const fraction = step / 12;
            const jitter =
              Math.sin(fraction * Math.PI) * Math.sin(time * 21 + step * 7 + index) * 18;
            return {
              x: centerX + (point.x - centerX) * fraction + jitter,
              y: centerY + (point.y - centerY) * fraction - jitter * 0.7,
            };
          });
          stroke(bolt, color, 3, 18);
          stroke(bolt, '#eaffff', 0.8, 4);
        }

        if (effect === 'comet' || effect === 'supernova') {
          for (let spark = 0; spark < 5; spark++) {
            const angle = time * 2 + index * 1.7 + spark * 2.4;
            const distance = 12 + spark * 9;
            const x = point.x + Math.cos(angle) * distance;
            const y = point.y + Math.sin(angle) * distance;
            context.fillStyle = spark % 2 ? '#fff5dd' : color;
            context.globalAlpha = intensity * (1 - spark / 6);
            context.beginPath();
            context.arc(x, y, 1.2 + (spark % 2), 0, Math.PI * 2);
            context.fill();
          }
        }
      });

      if (effect === 'portal' || effect === 'vortex') {
        const opening = Math.sin(Math.PI * Math.min(progress / 0.88, 1));
        const ringRadius = radius * Math.max(0.05, opening);
        for (let ring = 0; ring < 3; ring++) {
          const ringPoints = Array.from({ length: 100 }, (_, index) => {
            const angle = (index / 99) * Math.PI * 2 + time * (ring % 2 ? -2 : 2);
            const ripple = 1 + Math.sin(angle * 7 + time * 3) * 0.035;
            return {
              x: centerX + Math.cos(angle) * ringRadius * (1 + ring * 0.1) * ripple,
              y: centerY + Math.sin(angle) * ringRadius * (effect === 'portal' ? 0.5 : 0.75),
            };
          });
          context.globalAlpha = intensity * (0.65 - ring * 0.16);
          stroke(ringPoints, colors[ring % 2], ring === 0 ? 2 : 1, 16);
        }
      }

      if (effect === 'supernova' || effect === 'electric') {
        const burst = Math.max(0, Math.min(1, (progress - 0.4) / 0.5));
        const flash = Math.exp(-Math.pow((progress - 0.49) * 14, 2));
        const flashRadius = Math.max(1, radius * (0.15 + flash * 1.7));
        const light = context.createRadialGradient(
          centerX,
          centerY,
          0,
          centerX,
          centerY,
          flashRadius,
        );
        light.addColorStop(0, '#ffffff');
        light.addColorStop(0.12, colors[0] + 'bb');
        light.addColorStop(1, colors[1] + '00');
        context.globalAlpha = flash * 0.8;
        context.fillStyle = light;
        context.fillRect(0, 0, width, height);
        for (let ray = 0; ray < 44; ray++) {
          const angle = ray * 2.39996;
          const distance = radius * burst * (0.9 + (ray % 5) * 0.16);
          context.globalAlpha = Math.sin(Math.PI * burst) * 0.75;
          stroke(
            [
              {
                x: centerX + Math.cos(angle) * distance * 0.75,
                y: centerY + Math.sin(angle) * distance * 0.75,
              },
              { x: centerX + Math.cos(angle) * distance, y: centerY + Math.sin(angle) * distance },
            ],
            colors[ray % 2],
            1.5,
            10,
          );
        }
      }
      context.globalAlpha = 1;
    },
  };
}
