// Shared pigment ramps for cloth, skin, metal, foliage and magic at sprite size.
// The near-black inks lean violet. Bone and brass keep separate highlights.
const pigments = [
  0x171820, 0x27232f, 0x393143, 0x514257, 0x74576e, 0xa57994, 0xd4a8ba,
  0x252c3b, 0x39435b, 0x535e7a, 0x7787a7, 0xaebccd, 0xdce3de,
  0x353039, 0x51484b, 0x71676a, 0x948a86, 0xbcb2a2, 0xe0d5bd, 0xffefd4,
  0x37242a, 0x573339, 0x794342, 0xa45b4e, 0xc47a59, 0xe39c75, 0xf3c49e,
  0x4c3730, 0x6e4d38, 0x956945, 0xb58a52, 0xd6ac65, 0xf1d38c,
  0x263531, 0x394d42, 0x546547, 0x758253, 0x9a9e69, 0xc1bd84,
  0x233d48, 0x35565e, 0x53797a, 0x78a4a0, 0xa5ccbd, 0xd3e7d0,
  0x413451, 0x605075, 0x88749a, 0xb2a1be, 0xd7c9dc,
  0x803c49, 0xbd5354, 0xe87a49, 0xf5aa51,
];

// Five bits per channel are sufficient to pick an ink. Cache swatches across
// sources so importing a wardrobe does not search the palette for every pixel.
const swatches = new Uint8Array(32 ** 3);
function pigmentFor(red: number, green: number, blue: number): number {
  const key = ((red >> 3) << 10) | ((green >> 3) << 5) | (blue >> 3);
  if (swatches[key]) return pigments[swatches[key]! - 1]!;
  const r = (red & 248) + 4, g = (green & 248) + 4, b = (blue & 248) + 4;
  let best = 0, nearest = Infinity;
  for (const [index, color] of pigments.entries()) {
    const dr = r - (color >> 16), dg = g - ((color >> 8) & 255), db = b - (color & 255);
    const distance = 3 * dr * dr + 4 * dg * dg + 2 * db * db;
    if (distance < nearest) { nearest = distance; best = index; }
  }
  swatches[key] = best + 1;
  return pigments[best]!;
}

/** Apply once to a native illustration, before composing outfits or animation frames. */
export function applySpritePalette(image: ImageData): void {
  const pixels = image.data;
  for (let i = 0; i < pixels.length; i += 4) {
    if (!pixels[i + 3]) continue;
    const color = pigmentFor(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!);
    pixels[i] = color >> 16;
    pixels[i + 1] = (color >> 8) & 255;
    pixels[i + 2] = color & 255;
  }
}
