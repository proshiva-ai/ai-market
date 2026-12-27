import * as THREE from 'three';

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = Math.min(8, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

export function createGrassTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#8FB074';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle organic lawn grain
  for (let i = 0; i < 1800; i += 1) {
    const x = (i * 73) % 256;
    const y = (i * 137 + Math.floor(i / 256) * 29) % 256;
    const tone = i % 3 === 0 ? '#84A568' : i % 3 === 1 ? '#99B97E' : '#7C9E61';
    ctx.fillStyle = tone;
    ctx.fillRect(x, y, 4, 4);
  }
  return configureTexture(canvas, anisotropy, 18, 18, true);
}

export function createRoadTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);
  ctx.fillStyle = '#40464F';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle asphalt aggregate noise
  for (let i = 0; i < 2400; i += 1) {
    const x = (i * 97) % 512;
    const y = (i * 53) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Shoulder lines
  ctx.fillStyle = '#EAE6DC';
  ctx.fillRect(0, 14, 512, 6);
  ctx.fillRect(0, 236, 512, 6);

  // Center dashed lane dividers
  ctx.fillStyle = '#F0C75E';
  for (let x = 16; x < 512; x += 64) {
    ctx.fillRect(x, 124, 34, 8);
  }

  const tex = configureTexture(canvas, anisotropy, 6, 1, true);
  return tex;
}

export function createSidewalkTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#D5D0C3';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#BAB4A6';
  ctx.lineWidth = 3;
  for (let x = 0; x <= 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  return configureTexture(canvas, anisotropy, 12, 4, true);
}

export function createSignTexture(
  title: string,
  subtitle: string,
  bgColor: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 128);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 128);

  // Crisp architectural bottom stripe
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, 108, 512, 8);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 44px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(title, 256, 54);

  if (subtitle) {
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = '500 20px "DM Sans", system-ui, sans-serif';
    ctx.fillText(subtitle, 256, 90);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

export function createLotSignTexture(lotId: string, label: string, anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 128);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#222831';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 112);

  ctx.fillStyle = '#222831';
  ctx.textAlign = 'center';
  ctx.font = '700 34px "IBM Plex Mono", monospace';
  ctx.fillText(lotId, 128, 56);

  ctx.fillStyle = '#6D747D';
  ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
  ctx.fillText(label, 128, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

export function createAwningTexture(hexColor: string, anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 128);
  const stripeW = 32;
  for (let x = 0; x < 256; x += stripeW) {
    ctx.fillStyle = (x / stripeW) % 2 === 0 ? hexColor : '#F7F6F1';
    ctx.fillRect(x, 0, stripeW, 128);
  }
  const tex = configureTexture(canvas, anisotropy, 2, 1, true);
  return tex;
}

export function createFloorTileTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#F5F4EF';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#EBE9E0';
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      if (((x + y) / 64) % 2 === 0) {
        ctx.fillRect(x, y, 64, 64);
      }
    }
  }
  ctx.strokeStyle = '#DDD9CC';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  return configureTexture(canvas, anisotropy, 4, 4, true);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(34,40,49,0.42)');
  grad.addColorStop(0.6, 'rgba(34,40,49,0.16)');
  grad.addColorStop(1, 'rgba(34,40,49,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createBuildingFacadeTexture(
  baseHex: string,
  windowHex: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle floor separator bands
  ctx.fillStyle = 'rgba(34,40,49,0.08)';
  for (let y = 0; y < 256; y += 64) {
    ctx.fillRect(0, y, 256, 5);
  }

  // Crisp architectural windows
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      const wx = 18 + col * 60;
      const wy = 16 + row * 64;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(wx - 2, wy - 2, 34, 38);
      ctx.fillStyle = windowHex;
      ctx.fillRect(wx, wy, 30, 34);
      // Light window diagonal reflection
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.moveTo(wx, wy + 22);
      ctx.lineTo(wx + 20, wy);
      ctx.lineTo(wx + 30, wy);
      ctx.lineTo(wx, wy + 34);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = configureTexture(canvas, anisotropy, 1, 1, true);
  return tex;
}
