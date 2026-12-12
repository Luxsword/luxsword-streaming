/**
 * Keep the original pack's geometry and motion, but rasterize card faces at
 * their displayed size. Scaling a small preserve-3d surface can blur images
 * in Firefox, especially when the same surface is enlarged again for zoom.
 * These rules are appended to the original HTML rather than replacing it.
 */
export const packCardRenderingStyles = `
.card {
  --pack-surface-scale: 1.6;
  width: calc(var(--cw) * 1.6);
  height: calc(var(--ch) * 1.6);
  margin: calc(var(--ch) * -.8) 0 0 calc(var(--cw) * -.8);
  transform: translateY(15.625%) scale(.5);
}
.rise .card { transform: translateY(-28.75%) scale(.5625); }
.fan .card { transform: translate(var(--x), var(--y)) rotate(var(--r)); }
.fan .card:hover {
  transform: translate(var(--x), calc(var(--y) - 10px)) rotate(var(--r)) scale(1.03125);
}
/* final() runs after the original flip and rank cinematic. At rest, avoid
 * keeping two opposite rotateY(180deg) surfaces composited in Firefox. */
.card.flipped.fin { transform-style: flat; }
.card.flipped.fin .inner { transform: none; transform-style: flat; transition: none; }
.card.flipped.fin .front { transform: none; backface-visibility: visible; }
.card.flipped.fin .back { display: none; }
.big {
  --pack-surface-scale: calc(var(--k, 2) * 1.6);
  width: min(80vw, 320px);
  height: calc(min(80vw, 320px) * 1.5);
  transform: none;
}
.card .face, .big .face {
  border-radius: calc(10px * var(--pack-surface-scale));
  box-shadow: 0 0 calc(14px * var(--pack-surface-scale)) #000a;
}
.card .front, .card .back, .big .front {
  border-width: calc(2px * var(--pack-surface-scale));
}
.card .front, .big .front { font-size: calc(11px * var(--pack-surface-scale)); }
.card .front i, .big .front i { font-size: calc(17px * var(--pack-surface-scale)) !important; }
.card .front s, .big .front s { padding: calc(2px * var(--pack-surface-scale)); }
.front img { display: block; image-rendering: auto; }
/* Preserve the original glow sizes after moving scale into layout dimensions. */
@keyframes wait { 50% { box-shadow: 0 0 calc(28px * var(--pack-surface-scale, 1)) calc(4px * var(--pack-surface-scale, 1)) #00e5ffcc; } }
@keyframes gE { 50% { box-shadow: 0 0 calc(8px * var(--pack-surface-scale, 1)) var(--c); } }
@keyframes gD { 50% { box-shadow: 0 0 calc(16px * var(--pack-surface-scale, 1)) var(--c); } }
@keyframes gB { 50% { box-shadow: 0 0 calc(26px * var(--pack-surface-scale, 1)) calc(2px * var(--pack-surface-scale, 1)) var(--c); } }
@keyframes gA { 50% { box-shadow: 0 0 calc(34px * var(--pack-surface-scale, 1)) calc(5px * var(--pack-surface-scale, 1)) var(--c), 0 0 calc(60px * var(--pack-surface-scale, 1)) var(--c); } }
@keyframes gS { 50% { box-shadow: 0 0 calc(44px * var(--pack-surface-scale, 1)) calc(8px * var(--pack-surface-scale, 1)) var(--c), 0 0 calc(90px * var(--pack-surface-scale, 1)) calc(10px * var(--pack-surface-scale, 1)) #38c6ff; } }
`;
