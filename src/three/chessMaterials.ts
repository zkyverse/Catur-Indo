import * as THREE from 'three';

export interface ChessMaterialsBundle {
  whitePieceMain: THREE.MeshPhysicalMaterial;
  whitePieceAccent: THREE.MeshStandardMaterial;
  blackPieceMain: THREE.MeshPhysicalMaterial;
  blackPieceAccent: THREE.MeshStandardMaterial;
  lightSquare: THREE.MeshStandardMaterial;
  darkSquare: THREE.MeshStandardMaterial;
  boardFrame: THREE.MeshStandardMaterial;
  brassTrim: THREE.MeshStandardMaterial;
  pedestalStone: THREE.MeshStandardMaterial;
  shardWhite: THREE.MeshStandardMaterial;
  shardBlack: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function createWoodOrMarbleTexture(
  baseHex: string,
  veinHex: string,
  accentHex: string,
  size: number = 256,
  veinCount: number = 22,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle organic grain / marble veins
  for (let i = 0; i < veinCount; i++) {
    const y0 = (i / veinCount) * size;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    const amp = 6 + (i % 5) * 3;
    const freq = 0.02 + (i % 3) * 0.008;
    for (let x = 0; x <= size; x += 8) {
      const y = y0 + Math.sin(x * freq + i * 1.7) * amp;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = i % 3 === 0 ? accentHex : veinHex;
    ctx.globalAlpha = i % 4 === 0 ? 0.18 : 0.1;
    ctx.lineWidth = i % 3 === 0 ? 1.8 : 1.0;
    ctx.stroke();
  }

  ctx.globalAlpha = 0.06;
  for (let i = 0; i < 420; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const rx = Math.abs(x) * size;
    const ry = Math.abs(y) * size;
    ctx.fillStyle = i % 2 === 0 ? veinHex : accentHex;
    ctx.fillRect(rx, ry, 2, 1.5);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createMicroBumpTexture(size: number = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = 122 + Math.floor((Math.sin(i * 0.37) * 0.5 + 0.5) * 18);
    img.data[i] = n;
    img.data[i + 1] = n;
    img.data[i + 2] = n;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createBoardCoordinateTexture(
  isFlipped: boolean = false,
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Rich walnut frame surface
  ctx.fillStyle = '#251710';
  ctx.fillRect(0, 0, size, size);

  // Inner subtle gold border
  ctx.strokeStyle = '#c89b49';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, size - 96, size - 96);

  ctx.fillStyle = '#d9b56e';
  ctx.font = '600 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const files = isFlipped
    ? ['H', 'G', 'F', 'E', 'D', 'C', 'B', 'A']
    : ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const ranks = isFlipped
    ? ['1', '2', '3', '4', '5', '6', '7', '8']
    : ['8', '7', '6', '5', '4', '3', '2', '1'];

  const boardInner = size - 128;
  const cell = boardInner / 8;

  for (let i = 0; i < 8; i++) {
    const pos = 64 + cell * (i + 0.5);
    // Bottom & top file letters
    ctx.fillText(files[i], pos, size - 26);
    ctx.save();
    ctx.translate(pos, 26);
    ctx.rotate(Math.PI);
    ctx.fillText(files[i], 0, 0);
    ctx.restore();

    // Left & right rank numbers
    ctx.fillText(ranks[i], 26, pos);
    ctx.save();
    ctx.translate(size - 26, pos);
    ctx.rotate(Math.PI);
    ctx.fillText(ranks[i], 0, 0);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createChessMaterials(maxAnisotropy: number): ChessMaterialsBundle {
  const lightMap = createWoodOrMarbleTexture('#f0e4cc', '#d4be9b', '#faf5eb', 512, 22);
  lightMap.anisotropy = maxAnisotropy;

  const darkMap = createWoodOrMarbleTexture('#3f2517', '#26150c', '#5b3925', 512, 30);
  darkMap.anisotropy = maxAnisotropy;

  const bumpMap = createMicroBumpTexture(128);

  const whitePieceMain = new THREE.MeshPhysicalMaterial({
    color: 0xe6d6b8,
    roughness: 0.3,
    metalness: 0.04,
    clearcoat: 0.42,
    clearcoatRoughness: 0.22,
    bumpMap,
    bumpScale: 0.005,
  });

  const whitePieceAccent = new THREE.MeshStandardMaterial({
    color: 0xd4a248,
    roughness: 0.28,
    metalness: 0.85,
  });

  const blackPieceMain = new THREE.MeshPhysicalMaterial({
    color: 0x1e222a,
    roughness: 0.24,
    metalness: 0.08,
    clearcoat: 0.6,
    clearcoatRoughness: 0.16,
    bumpMap,
    bumpScale: 0.005,
  });

  const blackPieceAccent = new THREE.MeshStandardMaterial({
    color: 0xc89541,
    roughness: 0.26,
    metalness: 0.88,
  });

  const lightSquare = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: lightMap,
    bumpMap,
    bumpScale: 0.006,
    roughness: 0.45,
    metalness: 0.02,
  });

  const darkSquare = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: darkMap,
    bumpMap,
    bumpScale: 0.008,
    roughness: 0.4,
    metalness: 0.04,
  });

  const boardFrameTex = createBoardCoordinateTexture(false);
  boardFrameTex.anisotropy = maxAnisotropy;

  const boardFrame = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: boardFrameTex,
    roughness: 0.45,
    metalness: 0.08,
  });

  const brassTrim = new THREE.MeshStandardMaterial({
    color: 0xd4a652,
    roughness: 0.25,
    metalness: 0.88,
  });

  const pedestalStone = new THREE.MeshStandardMaterial({
    color: 0x0f1219,
    roughness: 0.88,
    metalness: 0.05,
  });

  const shardWhite = new THREE.MeshStandardMaterial({
    color: 0xf4ead8,
    emissive: 0xd9a84e,
    emissiveIntensity: 0.35,
    roughness: 0.3,
    metalness: 0.2,
  });

  const shardBlack = new THREE.MeshStandardMaterial({
    color: 0x262b35,
    emissive: 0xc2410c,
    emissiveIntensity: 0.4,
    roughness: 0.3,
    metalness: 0.25,
  });

  return {
    whitePieceMain,
    whitePieceAccent,
    blackPieceMain,
    blackPieceAccent,
    lightSquare,
    darkSquare,
    boardFrame,
    brassTrim,
    pedestalStone,
    shardWhite,
    shardBlack,
    dispose: () => {
      lightMap.dispose();
      darkMap.dispose();
      bumpMap.dispose();
      boardFrameTex.dispose();
      whitePieceMain.dispose();
      whitePieceAccent.dispose();
      blackPieceMain.dispose();
      blackPieceAccent.dispose();
      lightSquare.dispose();
      darkSquare.dispose();
      boardFrame.dispose();
      brassTrim.dispose();
      pedestalStone.dispose();
      shardWhite.dispose();
      shardBlack.dispose();
    },
  };
}
