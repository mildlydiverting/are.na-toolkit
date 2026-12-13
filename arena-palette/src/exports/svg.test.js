import { describe, it, expect } from 'vitest';
import { createSvgContext } from './svg.js';

describe('createSvgContext', () => {
  it('writes rectangles, circles and paths with their colour and transform', () => {
    const ctx = createSvgContext(100, () => '');
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(1, 2, 3, 4);
    ctx.beginPath();
    ctx.arc(5, 6, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(10, 20);
    ctx.rotate(Math.PI);
    ctx.fill({ svgD: 'M0 0L1 1Z' });
    ctx.restore();
    const svg = ctx.toSvg();
    expect(svg).toContain('<rect x="1" y="2" width="3" height="4" fill="#ff0000"/>');
    expect(svg).toContain('<circle cx="5" cy="6" r="7" fill="#ff0000"/>');
    expect(svg).toContain('<path d="M0 0L1 1Z" fill="#ff0000" transform="translate(10 20) rotate(180)"/>');
    expect(svg).toContain('viewBox="0 0 100 100"');
  });
  it('escapes text and restores opacity', () => {
    const ctx = createSvgContext(100, () => 'data:x');
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.drawImage({ width: 2, height: 2 }, 0, 0, 100, 100);
    ctx.restore();
    ctx.font = '400 28px Karla, sans-serif';
    ctx.fillText('<a & b>', 0, 0);
    const svg = ctx.toSvg();
    expect(svg).toContain('opacity="0.5" href="data:x"');
    expect(svg).toContain('&lt;a &amp; b&gt;');
    expect(svg).not.toContain('<text x="0" y="0" font-family="Karla, sans-serif" font-size="28" fill="#000000" opacity');
  });
});
