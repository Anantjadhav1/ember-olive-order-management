import * as THREE from 'three';

/**
 * Procedural textures for the signature dessert, painted on 2D canvases at start-up.
 * No image files are downloaded, so the scene stays light and needs nothing beyond 'self'.
 */

/** Deterministic random numbers, so every visitor sees the same cake. */
export function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(width: number, height: number) {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  const context = element.getContext('2d');
  if (!context) throw new Error('2D canvas is not available');
  return { element, context };
}

function toTexture(
  element: HTMLCanvasElement,
  { color = true, repeat = [1, 1] as [number, number] } = {},
) {
  const texture = new THREE.CanvasTexture(element);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** Speckled pores, drawn tileably (anything crossing an edge is drawn again on the far side). */
function pores(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  random: () => number,
  {
    count,
    minSize,
    maxSize,
    colors,
  }: { count: number; minSize: number; maxSize: number; colors: string[] },
) {
  for (let index = 0; index < count; index += 1) {
    const x = random() * width;
    const y = random() * height;
    const radius = minSize + random() ** 2 * (maxSize - minSize);
    context.fillStyle = colors[Math.floor(random() * colors.length)] ?? colors[0]!;
    for (const dx of [-width, 0, width]) {
      for (const dy of [-height, 0, height]) {
        const px = x + dx;
        const py = y + dy;
        if (px < -radius || px > width + radius || py < -radius || py > height + radius) continue;
        context.beginPath();
        context.ellipse(
          px,
          py,
          radius,
          radius * (0.6 + random() * 0.5),
          random() * Math.PI,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
    }
  }
}

export interface DessertTextures {
  crust: THREE.Texture;
  crustBump: THREE.Texture;
  crumb: THREE.Texture;
  crumbBump: THREE.Texture;
  cream: THREE.Texture;
  creamBump: THREE.Texture;
  sprite: THREE.Texture;
  contactShadow: THREE.Texture;
  dispose(): void;
}

export function createDessertTextures(anisotropy: number): DessertTextures {
  const random = seededRandom(20261021);

  // Baked chocolate sponge, outside: deep cocoa with a fine, slightly glossy crumb.
  const crust = canvas(512, 256);
  crust.context.fillStyle = '#3a1d12';
  crust.context.fillRect(0, 0, 512, 256);
  pores(crust.context, 512, 256, random, {
    count: 2600,
    minSize: 0.6,
    maxSize: 2.6,
    colors: ['#2a130b', '#24100a', '#4a2618', '#552d1c', '#321a10'],
  });
  const crustBump = canvas(512, 256);
  crustBump.context.fillStyle = '#808080';
  crustBump.context.fillRect(0, 0, 512, 256);
  pores(crustBump.context, 512, 256, seededRandom(7), {
    count: 2400,
    minSize: 0.6,
    maxSize: 2.8,
    colors: ['#3a3a3a', '#555555', '#b0b0b0'],
  });

  // Inside the sponge: a lighter, open crumb with visible air pockets.
  const crumb = canvas(512, 512);
  crumb.context.fillStyle = '#4a2617';
  crumb.context.fillRect(0, 0, 512, 512);
  pores(crumb.context, 512, 512, random, {
    count: 3400,
    minSize: 0.8,
    maxSize: 4.5,
    colors: ['#2b140c', '#331a0f', '#5c3220', '#3c1e12'],
  });
  const crumbBump = canvas(512, 512);
  crumbBump.context.fillStyle = '#a0a0a0';
  crumbBump.context.fillRect(0, 0, 512, 512);
  pores(crumbBump.context, 512, 512, seededRandom(11), {
    count: 3000,
    minSize: 0.8,
    maxSize: 4.8,
    colors: ['#202020', '#404040'],
  });

  // Whipped vanilla cream: warm ivory with soft, swirled streaks.
  const cream = canvas(512, 256);
  const gradient = cream.context.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, '#f7eedf');
  gradient.addColorStop(1, '#efe2cc');
  cream.context.fillStyle = gradient;
  cream.context.fillRect(0, 0, 512, 256);
  const creamBump = canvas(512, 256);
  creamBump.context.fillStyle = '#808080';
  creamBump.context.fillRect(0, 0, 512, 256);
  for (let index = 0; index < 220; index += 1) {
    const y = random() * 256;
    const light = random() > 0.5;
    for (const target of [cream.context, creamBump.context]) {
      target.strokeStyle =
        target === cream.context
          ? light
            ? 'rgba(255,252,245,0.35)'
            : 'rgba(214,193,160,0.18)'
          : light
            ? 'rgba(200,200,200,0.5)'
            : 'rgba(60,60,60,0.35)';
      target.lineWidth = 1 + random() * 3;
      target.beginPath();
      target.moveTo(-20, y);
      for (let x = 0; x <= 540; x += 30) {
        target.lineTo(x, y + Math.sin(x / 40 + index) * 4);
      }
      target.stroke();
    }
  }

  // Soft round sprite for the floating embers.
  const sprite = canvas(64, 64);
  const glow = sprite.context.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.25, 'rgba(255,214,170,0.85)');
  glow.addColorStop(1, 'rgba(255,160,90,0)');
  sprite.context.fillStyle = glow;
  sprite.context.fillRect(0, 0, 64, 64);

  // Contact shadow under the plate.
  const shadow = canvas(256, 256);
  const shade = shadow.context.createRadialGradient(128, 128, 0, 128, 128, 128);
  shade.addColorStop(0, 'rgba(0,0,0,0.55)');
  shade.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  shade.addColorStop(1, 'rgba(0,0,0,0)');
  shadow.context.fillStyle = shade;
  shadow.context.fillRect(0, 0, 256, 256);

  const textures = {
    crust: toTexture(crust.element, { repeat: [3, 1] }),
    crustBump: toTexture(crustBump.element, { color: false, repeat: [3, 1] }),
    crumb: toTexture(crumb.element, { repeat: [1, 1] }),
    crumbBump: toTexture(crumbBump.element, { color: false }),
    cream: toTexture(cream.element, { repeat: [2, 1] }),
    creamBump: toTexture(creamBump.element, { color: false, repeat: [2, 1] }),
    sprite: toTexture(sprite.element),
    contactShadow: toTexture(shadow.element),
  };
  for (const texture of Object.values(textures)) texture.anisotropy = anisotropy;

  return {
    ...textures,
    dispose() {
      for (const texture of Object.values(textures)) texture.dispose();
    },
  };
}
