export interface AvatarPresetMeta {
  id: string;
  label: string;
  bgGradient: string;
  ringColor: string;
  glyph: 'king' | 'queen' | 'knight' | 'rook' | 'crown' | 'logo';
}

export const AVATAR_PRESETS: AvatarPresetMeta[] = [
  {
    id: 'preset:crown',
    label: 'Mahkota Emas',
    bgGradient: 'linear-gradient(135deg, #2d1f07 0%, #0f172a 100%)',
    ringColor: '#fbbf24',
    glyph: 'crown',
  },
  {
    id: 'preset:king',
    label: 'Raja Obsidian',
    bgGradient: 'linear-gradient(135deg, #1e293b 0%, #090d16 100%)',
    ringColor: '#f5c451',
    glyph: 'king',
  },
  {
    id: 'preset:queen',
    label: 'Ratu Safir',
    bgGradient: 'linear-gradient(135deg, #0c4a6e 0%, #172554 100%)',
    ringColor: '#38bdf8',
    glyph: 'queen',
  },
  {
    id: 'preset:knight',
    label: 'Ksatria Zamrud',
    bgGradient: 'linear-gradient(135deg, #064e3b 0%, #0f172a 100%)',
    ringColor: '#34d399',
    glyph: 'knight',
  },
  {
    id: 'preset:rook',
    label: 'Benteng Rubi',
    bgGradient: 'linear-gradient(135deg, #4c0519 0%, #17101c 100%)',
    ringColor: '#fb7185',
    glyph: 'rook',
  },
  {
    id: 'preset:logo',
    label: 'Lambang Nusantara',
    bgGradient: 'linear-gradient(135deg, #1c1917 0%, #090d16 100%)',
    ringColor: '#fde68a',
    glyph: 'logo',
  },
];

export function isPresetAvatar(photoUrl?: string | null): boolean {
  return Boolean(photoUrl && photoUrl.startsWith('preset:'));
}

export function getPresetAvatarMeta(photoUrl?: string | null): AvatarPresetMeta | null {
  if (!photoUrl || !photoUrl.startsWith('preset:')) return null;
  return AVATAR_PRESETS.find((p) => p.id === photoUrl) ?? null;
}

export function isValidAvatarDataOrUrl(value?: string | null): boolean {
  if (!value) return false;
  if (value.startsWith('preset:')) {
    return AVATAR_PRESETS.some((p) => p.id === value);
  }
  if (value.startsWith('https://') && value.length <= 512) return true;
  if (
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value) &&
    value.length <= 20000
  ) {
    return true;
  }
  return false;
}

/**
 * Compresses any uploaded image file client-side into an 88x88 square WebP/JPEG data URL
 * guaranteed under 18 KB so mobile uploads are fast and sync cleanly without bloating Firestore.
 */
export async function compressAvatarFileToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pilih file gambar (JPG, PNG, atau WebP).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Ukuran gambar terlalu besar (maksimal 15 MB).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      el.src = objectUrl;
    });

    const size = 88;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung pemrosesan gambar.');
    }

    const srcMin = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const sx = Math.max(0, Math.floor(((img.naturalWidth || img.width) - srcMin) / 2));
    const sy = Math.max(0, Math.floor(((img.naturalHeight || img.height) - srcMin) / 2));

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, srcMin, srcMin, 0, 0, size, size);

    const qualities = [0.72, 0.56, 0.4];
    for (const mime of ['image/webp', 'image/jpeg'] as const) {
      for (const q of qualities) {
        const dataUrl = canvas.toDataURL(mime, q);
        if (
          dataUrl.startsWith(`data:${mime};base64,`) &&
          dataUrl.length <= 18500
        ) {
          return dataUrl;
        }
      }
    }
    throw new Error('Gambar terlalu kompleks untuk dikompresi.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
