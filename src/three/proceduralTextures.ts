import * as THREE from 'three';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createWalnutTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = makeCanvas(512, 512);
  const [rCanvas, rCtx] = makeCanvas(512, 512);

  // Rich dark walnut base
  ctx.fillStyle = '#2b1a10';
  ctx.fillRect(0, 0, 512, 512);

  rCtx.fillStyle = '#707070';
  rCtx.fillRect(0, 0, 512, 512);

  // Cathedral wood grain streaks
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 512;
    const width = 1 + Math.random() * 4;
    const alpha = 0.04 + Math.random() * 0.14;
    const dark = Math.random() > 0.35;
    ctx.fillStyle = dark ? `rgba(14, 7, 3, ${alpha})` : `rgba(88, 55, 32, ${alpha * 0.7})`;

    ctx.beginPath();
    ctx.moveTo(x, 0);
    const wave = (Math.random() - 0.5) * 26;
    ctx.bezierCurveTo(x + wave, 170, x - wave, 340, x + (Math.random() - 0.5) * 10, 512);
    ctx.lineWidth = width;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.stroke();

    rCtx.strokeStyle = dark ? 'rgba(150, 150, 150, 0.12)' : 'rgba(70, 70, 70, 0.12)';
    rCtx.lineWidth = width;
    rCtx.beginPath();
    rCtx.moveTo(x, 0);
    rCtx.bezierCurveTo(x + wave, 170, x - wave, 340, x, 512);
    rCtx.stroke();
  }

  // Subtle plank seams
  ctx.fillStyle = 'rgba(10, 5, 2, 0.45)';
  for (let p = 1; p < 4; p++) {
    ctx.fillRect(p * 128 - 1, 0, 2, 512);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

export function createParquetFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#1e130c';
  ctx.fillRect(0, 0, 512, 512);

  const plankW = 64;
  const plankH = 128;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 8; col++) {
      const shade = 22 + ((row * 7 + col * 13) % 16);
      ctx.fillStyle = `rgb(${shade + 12}, ${Math.floor(shade * 0.72)}, ${Math.floor(shade * 0.45)})`;
      ctx.fillRect(col * plankW + 1, row * plankH + 1, plankW - 2, plankH - 2);

      // Grain inside plank
      ctx.strokeStyle = 'rgba(10, 6, 3, 0.25)';
      ctx.lineWidth = 1;
      for (let g = 0; g < 6; g++) {
        const gx = col * plankW + 6 + g * 9;
        ctx.beginPath();
        ctx.moveTo(gx, row * plankH + 2);
        ctx.lineTo(gx + (Math.random() - 0.5) * 4, (row + 1) * plankH - 2);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 10);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRunnerRugTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 1024);
  ctx.fillStyle = '#251512';
  ctx.fillRect(0, 0, 512, 1024);

  // Subtle woven antique border
  ctx.strokeStyle = 'rgba(197, 155, 95, 0.35)';
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, 464, 976);

  ctx.strokeStyle = 'rgba(140, 88, 52, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, 428, 940);

  // Fine woven fiber texture
  for (let y = 0; y < 1024; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,235,205,0.025)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, 512, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPageBlockTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#e7dcc7';
  ctx.fillRect(0, 0, 256, 512);

  for (let x = 0; x < 256; x += 2) {
    const shade = 212 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${shade}, ${shade - 10}, ${shade - 26})`;
    ctx.fillRect(x, 0, 1, 512);
  }

  // Subtle top/bottom aging
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, 'rgba(90, 62, 32, 0.18)');
  grad.addColorStop(0.08, 'rgba(90, 62, 32, 0)');
  grad.addColorStop(0.92, 'rgba(90, 62, 32, 0)');
  grad.addColorStop(1, 'rgba(90, 62, 32, 0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createShelfBookSpineTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 512);
  ctx.fillStyle = '#c8bfb0';
  ctx.fillRect(0, 0, 128, 512);

  // Subtle leather grain
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 128, Math.random() * 512, 2, 2);
  }

  // Gold foil spine bands & title block
  ctx.fillStyle = 'rgba(214, 178, 118, 0.85)';
  ctx.fillRect(10, 52, 108, 4);
  ctx.fillRect(10, 64, 108, 2);
  ctx.fillRect(10, 148, 108, 3);
  ctx.fillRect(10, 442, 108, 2);
  ctx.fillRect(10, 452, 108, 4);

  // Dark spine label plate
  ctx.fillStyle = 'rgba(22, 14, 10, 0.45)';
  ctx.fillRect(14, 78, 100, 58);

  // Edge shading for rounded spine illusion
  const edgeGrad = ctx.createLinearGradient(0, 0, 128, 0);
  edgeGrad.addColorStop(0, 'rgba(0,0,0,0.42)');
  edgeGrad.addColorStop(0.22, 'rgba(255,255,255,0.08)');
  edgeGrad.addColorStop(0.78, 'rgba(0,0,0,0.04)');
  edgeGrad.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, 128, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createDustSpriteTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(64, 64);
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 234, 194, 0.95)');
  grad.addColorStop(0.35, 'rgba(229, 186, 118, 0.45)');
  grad.addColorStop(1, 'rgba(229, 186, 118, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLightShaftTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 512);
  const vGrad = ctx.createLinearGradient(0, 0, 0, 512);
  vGrad.addColorStop(0, 'rgba(255, 214, 145, 0.24)');
  vGrad.addColorStop(0.45, 'rgba(245, 195, 118, 0.11)');
  vGrad.addColorStop(1, 'rgba(245, 195, 118, 0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 256, 512);

  // Soft horizontal fade edges
  ctx.globalCompositeOperation = 'destination-in';
  const hGrad = ctx.createLinearGradient(0, 0, 256, 0);
  hGrad.addColorStop(0, 'rgba(0,0,0,0)');
  hGrad.addColorStop(0.3, 'rgba(0,0,0,1)');
  hGrad.addColorStop(0.7, 'rgba(0,0,0,1)');
  hGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 256, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 126);
  grad.addColorStop(0, 'rgba(5, 3, 2, 0.72)');
  grad.addColorStop(0.55, 'rgba(8, 5, 3, 0.3)');
  grad.addColorStop(1, 'rgba(8, 5, 3, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHeroSpineTexture(
  title: string,
  author: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 1024);

  // Rich oxblood/espresso Morocco leather spine
  ctx.fillStyle = '#2c1912';
  ctx.fillRect(0, 0, 256, 1024);

  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(Math.random() * 256, Math.random() * 1024, 2, 2);
  }

  // Raised gold-ruled bands
  ctx.fillStyle = '#c59b5f';
  const bands = [95, 112, 220, 804, 912, 929];
  for (const y of bands) {
    ctx.fillRect(22, y, 212, 5);
  }

  // Spine vertical title
  ctx.save();
  ctx.translate(128, 512);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#e7cfa0';
  ctx.font = '600 28px "Google Sans", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const shortTitle = title.length > 34 ? `${title.slice(0, 31)}...` : title;
  ctx.fillText(shortTitle, 0, -10);

  ctx.fillStyle = 'rgba(216, 180, 118, 0.78)';
  ctx.font = '500 17px "Google Sans", "Plus Jakarta Sans", sans-serif';
  const shortAuthor = author.length > 28 ? `${author.slice(0, 25)}...` : author;
  ctx.fillText(shortAuthor.toUpperCase(), 0, 24);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createArchivalClothCoverTexture(
  title: string,
  author: string,
  year: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(768, 1152);

  // Archival linen cloth binding (when no publisher cover image exists)
  const bg = ctx.createLinearGradient(0, 0, 768, 1152);
  bg.addColorStop(0, '#2a1b13');
  bg.addColorStop(1, '#180f0a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 768, 1152);

  // Fine cloth weave
  ctx.fillStyle = 'rgba(255, 240, 215, 0.025)';
  for (let y = 0; y < 1152; y += 4) {
    ctx.fillRect(0, y, 768, 1);
  }
  for (let x = 0; x < 768; x += 4) {
    ctx.fillRect(x, 0, 1, 1152);
  }

  // Blind-debossed + gold foil border rules
  ctx.strokeStyle = 'rgba(197, 155, 95, 0.65)';
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 48, 672, 1056);
  ctx.strokeStyle = 'rgba(197, 155, 95, 0.3)';
  ctx.lineWidth = 1;
  ctx.strokeRect(64, 64, 640, 1024);

  // Archival cloth note
  ctx.fillStyle = 'rgba(197, 155, 95, 0.72)';
  ctx.font = '500 18px "Google Sans", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ARCHIVAL EDITION', 384, 150);

  // Title wrapping
  ctx.fillStyle = '#f3ece0';
  ctx.font = '600 54px "Google Sans", "Plus Jakarta Sans", sans-serif';
  const words = title.split(' ');
  const lines: string[] = [];
  let currentLine = '';
  for (const w of words) {
    const test = currentLine ? `${currentLine} ${w}` : w;
    if (ctx.measureText(test).width > 540) {
      if (currentLine) lines.push(currentLine);
      currentLine = w;
    } else {
      currentLine = test;
    }
  }
  if (currentLine) lines.push(currentLine);

  const startY = 470 - (lines.length * 68) / 2;
  lines.slice(0, 6).forEach((line, idx) => {
    ctx.fillText(line, 384, startY + idx * 70);
  });

  // Hairline ornament
  ctx.fillStyle = 'rgba(197, 155, 95, 0.6)';
  ctx.fillRect(324, 790, 120, 2);

  // Author & Year
  ctx.fillStyle = '#d8b476';
  ctx.font = '500 30px "Google Sans", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(author, 384, 860);

  if (year) {
    ctx.fillStyle = 'rgba(229, 217, 195, 0.55)';
    ctx.font = '400 20px "JetBrains Mono", monospace';
    ctx.fillText(year, 384, 980);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
