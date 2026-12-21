type Point = { x: number; y: number };

export type JellyPose = { x: number; y: number; hover: number };

// Draw an image triangle into a deformed triangle using an affine mapping.
function drawTriangle(
  ctx: CanvasRenderingContext2D,
  texture: HTMLImageElement,
  source: [Point, Point, Point],
  target: [Point, Point, Point],
) {
  const [a, b, c] = source;
  const [p, q, r] = target;
  const denominator = a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y);
  const coefficient = (v1: number, v2: number, v3: number) => [
    (v1 * (b.y - c.y) + v2 * (c.y - a.y) + v3 * (a.y - b.y)) / denominator,
    (v1 * (c.x - b.x) + v2 * (a.x - c.x) + v3 * (b.x - a.x)) / denominator,
    (v1 * (b.x * c.y - c.x * b.y) + v2 * (c.x * a.y - a.x * c.y) + v3 * (a.x * b.y - b.x * a.y)) /
      denominator,
  ];
  const x = coefficient(p.x, q.x, r.x);
  const y = coefficient(p.y, q.y, r.y);
  ctx.save();
  ctx.beginPath();
  // Slightly overlap triangle edges to avoid hairline gaps in the mesh.
  const center = { x: (p.x + q.x + r.x) / 3, y: (p.y + q.y + r.y) / 3 };
  for (const [index, point] of target.entries()) {
    const dx = point.x - center.x;
    const dy = point.y - center.y;
    const length = Math.hypot(dx, dy) || 1;
    const px = point.x + (dx / length) * 0.45;
    const py = point.y + (dy / length) * 0.45;
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.clip();
  ctx.transform(x[0], y[0], x[1], y[1], x[2], y[2]);
  ctx.drawImage(texture, 0, 0);
  ctx.restore();
}

export function renderJellySticker(
  ctx: CanvasRenderingContext2D,
  texture: HTMLImageElement,
  { x, y, hover }: JellyPose,
) {
  const size = ctx.canvas.width;
  ctx.clearRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  // Flat stickers need one resample, without seams from the deformation mesh.
  if (Math.abs(x) + Math.abs(y) + Math.abs(hover) < 0.005) {
    ctx.drawImage(texture, size * 0.12, size * 0.12, size * 0.76, size * 0.76);
    return;
  }
  const segments = 12;
  const points: Point[] = [];
  const angleX = -y * 0.45;
  const angleY = x * 0.45;
  const scale = 1 + hover * 0.06;
  for (let row = 0; row <= segments; row++) {
    for (let col = 0; col <= segments; col++) {
      const u = col / segments;
      const v = row / segments;
      const px = (u - 0.5) * size * 0.76;
      const py = (v - 0.5) * size * 0.76;
      const distance = (u - (x + 1) / 2) ** 2 + (v - (y + 1) / 2) ** 2;
      const z = Math.exp(-distance * 6) * size * 0.34 * hover;
      const tiltedX = px * Math.cos(angleY) + z * Math.sin(angleY);
      const tiltedZ = -px * Math.sin(angleY) + z * Math.cos(angleY);
      const tiltedY = py * Math.cos(angleX) - tiltedZ * Math.sin(angleX);
      const depth = py * Math.sin(angleX) + tiltedZ * Math.cos(angleX);
      const perspective = (size * 2.3) / (size * 2.3 - depth);
      points.push({
        x: size / 2 + tiltedX * perspective * scale,
        y: size / 2 + tiltedY * perspective * scale,
      });
    }
  }
  for (let row = 0; row < segments; row++) {
    for (let col = 0; col < segments; col++) {
      const index = row * (segments + 1) + col;
      const a = {
        x: (col / segments) * texture.naturalWidth,
        y: (row / segments) * texture.naturalHeight,
      };
      const b = { x: ((col + 1) / segments) * texture.naturalWidth, y: a.y };
      const c = { x: a.x, y: ((row + 1) / segments) * texture.naturalHeight };
      const d = { x: b.x, y: c.y };
      drawTriangle(
        ctx,
        texture,
        [a, b, c],
        [points[index], points[index + 1], points[index + segments + 1]],
      );
      drawTriangle(
        ctx,
        texture,
        [b, d, c],
        [points[index + 1], points[index + segments + 2], points[index + segments + 1]],
      );
    }
  }
}
