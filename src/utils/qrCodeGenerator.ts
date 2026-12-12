/**
 * Pure TypeScript ISO/IEC 18004 QR Code Matrix & SVG Generator (Error Correction Level M, Versions 1-9).
 * Works 100% offline with zero external dependencies or API calls.
 */

export interface QrMatrix {
  version: number;
  size: number;
  modules: boolean[][];
}

// GF(256) lookup tables for Reed-Solomon ECC (primitive polynomial 0x11d)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(deg: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < deg; i += 1) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEcc(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i += 1) {
    const factor = data[i] ^ res[0];
    res.copyWithin(0, 1);
    res[ecCount - 1] = 0;
    for (let j = 0; j < ecCount; j += 1) {
      res[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return res;
}

interface VersionBlockSpec {
  count: number;
  dataCodewords: number;
  ecCodewords: number;
}

// ISO/IEC 18004 Level M (15% recovery) Version 1-9 block layouts
const VERSION_SPECS_M: Record<number, { align: number[]; blocks: VersionBlockSpec[] }> = {
  1: { align: [], blocks: [{ count: 1, dataCodewords: 16, ecCodewords: 10 }] },
  2: { align: [6, 18], blocks: [{ count: 1, dataCodewords: 28, ecCodewords: 16 }] },
  3: { align: [6, 22], blocks: [{ count: 1, dataCodewords: 44, ecCodewords: 26 }] },
  4: { align: [6, 26], blocks: [{ count: 2, dataCodewords: 32, ecCodewords: 18 }] },
  5: { align: [6, 30], blocks: [{ count: 2, dataCodewords: 43, ecCodewords: 24 }] },
  6: { align: [6, 34], blocks: [{ count: 4, dataCodewords: 27, ecCodewords: 16 }] },
  7: { align: [6, 22, 38], blocks: [{ count: 4, dataCodewords: 31, ecCodewords: 18 }] },
  8: {
    align: [6, 24, 42],
    blocks: [
      { count: 2, dataCodewords: 38, ecCodewords: 22 },
      { count: 2, dataCodewords: 39, ecCodewords: 22 },
    ],
  },
  9: {
    align: [6, 26, 46],
    blocks: [
      { count: 3, dataCodewords: 36, ecCodewords: 22 },
      { count: 2, dataCodewords: 37, ecCodewords: 22 },
    ],
  },
};

function selectVersionForBytes(byteLength: number): number {
  for (let v = 1; v <= 9; v += 1) {
    const totalData = VERSION_SPECS_M[v].blocks.reduce(
      (s, b) => s + b.count * b.dataCodewords,
      0
    );
    // 4-bit mode + 8-bit count + 4-bit terminator worst-case header = 2 bytes overhead
    if (byteLength + 2 <= totalData) return v;
  }
  return 9;
}

function encodeDataCodewords(bytes: Uint8Array, version: number): Uint8Array {
  const totalData = VERSION_SPECS_M[version].blocks.reduce(
    (s, b) => s + b.count * b.dataCodewords,
    0
  );
  const cappedLen = Math.min(bytes.length, totalData - 2);
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i -= 1) bits.push((val >>> i) & 1);
  };

  // Byte mode indicator (0100) + 8-bit character count (V1-V9)
  pushBits(0b0100, 4);
  pushBits(cappedLen, 8);
  for (let i = 0; i < cappedLen; i += 1) pushBits(bytes[i], 8);

  // Terminator up to 4 zero bits
  const remToByte = Math.min(4, totalData * 8 - bits.length);
  for (let i = 0; i < remToByte; i += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = new Uint8Array(totalData);
  for (let i = 0; i < bits.length / 8; i += 1) {
    let b = 0;
    for (let j = 0; j < 8; j += 1) b = (b << 1) | bits[i * 8 + j];
    codewords[i] = b;
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  for (let i = bits.length / 8; i < totalData; i += 1) {
    codewords[i] = padBytes[padIdx % 2];
    padIdx += 1;
  }
  return codewords;
}

function interleaveCodewords(dataCodewords: Uint8Array, version: number): Uint8Array {
  const specs = VERSION_SPECS_M[version].blocks;
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;

  for (const grp of specs) {
    for (let c = 0; c < grp.count; c += 1) {
      const slice = dataCodewords.slice(offset, offset + grp.dataCodewords);
      offset += grp.dataCodewords;
      dataBlocks.push(slice);
      ecBlocks.push(rsComputeEcc(slice, grp.ecCodewords));
    }
  }

  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  const maxEcLen = Math.max(...ecBlocks.map((b) => b.length));
  const out: number[] = [];
  for (let i = 0; i < maxDataLen; i += 1) {
    for (const blk of dataBlocks) {
      if (i < blk.length) out.push(blk[i]);
    }
  }
  for (let i = 0; i < maxEcLen; i += 1) {
    for (const blk of ecBlocks) {
      if (i < blk.length) out.push(blk[i]);
    }
  }
  return new Uint8Array(out);
}

function placeFinder(grid: (boolean | null)[][], r: number, c: number) {
  const n = grid.length;
  for (let dr = -1; dr <= 7; dr += 1) {
    for (let dc = -1; dc <= 7; dc += 1) {
      const rr = r + dr;
      const cc = c + dc;
      if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
      if (dr === -1 || dr === 7 || dc === -1 || dc === 7) {
        grid[rr][cc] = false;
      } else {
        const outer = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        grid[rr][cc] = outer || inner;
      }
    }
  }
}

function placeAlignment(grid: (boolean | null)[][], r: number, c: number) {
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      grid[r + dr][c + dc] = dist === 2 || dist === 0;
    }
  }
}

function drawFormatBits(grid: boolean[][], maskPattern: number) {
  // Error correction Level M (00) + mask (3 bits) -> 5 bits -> BCH(15,5) masked with 0x5412
  const data = (0b00 << 3) | maskPattern;
  let rem = data << 10;
  const gen = 0b10100110111;
  for (let i = 14; i >= 10; i -= 1) {
    if ((rem >>> i) & 1) rem ^= gen << (i - 10);
  }
  const format = ((data << 10) | rem) ^ 0x5412;
  const bit = (idx: number) => ((format >>> idx) & 1) === 1;
  const n = grid.length;

  // First copy around top-left finder
  const tlCoords: [number, number][] = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ];
  for (let i = 0; i < 15; i += 1) {
    const [r, c] = tlCoords[i];
    grid[r][c] = bit(14 - i);
  }

  // Second copy around bottom-left & top-right finders
  for (let i = 0; i < 7; i += 1) {
    grid[n - 1 - i][8] = bit(14 - i);
  }
  grid[n - 8][8] = true; // Dark module
  for (let i = 0; i < 8; i += 1) {
    grid[8][n - 8 + i] = bit(7 - i);
  }
}

function drawVersionBitsIfNeeded(grid: (boolean | null)[][], version: number) {
  if (version < 7) return;
  let rem = version << 12;
  const gen = 0b1111100100101;
  for (let i = 17; i >= 12; i -= 1) {
    if ((rem >>> i) & 1) rem ^= gen << (i - 12);
  }
  const bits = (version << 12) | rem;
  const n = grid.length;
  for (let i = 0; i < 18; i += 1) {
    const v = ((bits >>> i) & 1) === 1;
    const row = Math.floor(i / 3);
    const col = n - 11 + (i % 3);
    grid[row][col] = v;
    grid[col][row] = v;
  }
}

function reserveFormatAreas(grid: (boolean | null)[][]) {
  const n = grid.length;
  for (let i = 0; i <= 8; i += 1) {
    if (grid[8][i] === null) grid[8][i] = false;
    if (grid[i][8] === null) grid[i][8] = false;
  }
  for (let i = n - 8; i < n; i += 1) {
    if (grid[8][i] === null) grid[8][i] = false;
    if (grid[i][8] === null) grid[i][8] = false;
  }
  grid[n - 8][8] = true;
}

function shouldMask(maskPattern: number, r: number, c: number): boolean {
  switch (maskPattern) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

function evaluatePenalty(grid: boolean[][]): number {
  const n = grid.length;
  let penalty = 0;
  for (let r = 0; r < n; r += 1) {
    let rowRun = 1;
    let colRun = 1;
    for (let c = 1; c < n; c += 1) {
      if (grid[r][c] === grid[r][c - 1]) rowRun += 1;
      else {
        if (rowRun >= 5) penalty += rowRun - 2;
        rowRun = 1;
      }
      if (grid[c][r] === grid[c - 1][r]) colRun += 1;
      else {
        if (colRun >= 5) penalty += colRun - 2;
        colRun = 1;
      }
    }
    if (rowRun >= 5) penalty += rowRun - 2;
    if (colRun >= 5) penalty += colRun - 2;
  }
  for (let r = 0; r < n - 1; r += 1) {
    for (let c = 0; c < n - 1; c += 1) {
      const b = grid[r][c];
      if (b === grid[r][c + 1] && b === grid[r + 1][c] && b === grid[r + 1][c + 1]) {
        penalty += 3;
      }
    }
  }
  return penalty;
}

/**
 * Generates an ISO/IEC 18004 QR Code matrix for any UTF-8 text or shop catalogue URL.
 */
export function generateQrMatrix(text: string): QrMatrix {
  const utf8 = new TextEncoder().encode(text);
  const version = selectVersionForBytes(utf8.length);
  const size = version * 4 + 17;

  const dataCw = encodeDataCodewords(utf8, version);
  const finalCw = interleaveCodewords(dataCw, version);

  const template: (boolean | null)[][] = Array.from({ length: size }, () =>
    Array<boolean | null>(size).fill(null)
  );

  placeFinder(template, 0, 0);
  placeFinder(template, 0, size - 7);
  placeFinder(template, size - 7, 0);

  // Alignment patterns
  const alignCoords = VERSION_SPECS_M[version].align;
  for (const r of alignCoords) {
    for (const c of alignCoords) {
      if (template[r][c] === null) placeAlignment(template, r, c);
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    const bit = i % 2 === 0;
    if (template[6][i] === null) template[6][i] = bit;
    if (template[i][6] === null) template[i][6] = bit;
  }

  reserveFormatAreas(template);
  drawVersionBitsIfNeeded(template, version);

  const isReserved = template.map((row) => row.map((cell) => cell !== null));

  // Place data bits in upward/downward zigzag
  let bitIdx = 0;
  const totalBits = finalCw.length * 8;
  for (let colRight = size - 1; colRight > 0; colRight -= 2) {
    if (colRight === 6) colRight -= 1;
    const upward = ((size - 1 - colRight) >> 1) % 2 === 0;
    for (let step = 0; step < size; step += 1) {
      const r = upward ? size - 1 - step : step;
      for (const c of [colRight, colRight - 1]) {
        if (!isReserved[r][c]) {
          let val = false;
          if (bitIdx < totalBits) {
            const cwByte = finalCw[bitIdx >> 3];
            val = ((cwByte >>> (7 - (bitIdx & 7))) & 1) === 1;
            bitIdx += 1;
          }
          template[r][c] = val;
        }
      }
    }
  }

  // Pick optimal mask (0..7)
  let bestPenalty = Infinity;
  let bestModules: boolean[][] = [];
  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = template.map((row, r) =>
      row.map((val, c) => {
        const bit = Boolean(val);
        return isReserved[r][c] ? bit : shouldMask(mask, r, c) ? !bit : bit;
      })
    );
    drawFormatBits(candidate, mask);
    const p = evaluatePenalty(candidate);
    if (p < bestPenalty) {
      bestPenalty = p;
      bestModules = candidate;
    }
  }

  return {
    version,
    size,
    modules: bestModules,
  };
}

/**
 * Builds a clean standalone SVG string representing the QR Code with a 4-module quiet zone.
 */
export function buildQrSvgString(text: string, fgColor = '#0f172a', bgColor = '#ffffff'): string {
  const { size, modules } = generateQrMatrix(text);
  const quiet = 4;
  const full = size + quiet * 2;
  const rects: string[] = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (modules[r][c]) {
        rects.push(`<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1"/>`);
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${full} ${full}" shape-rendering="crispEdges"><rect width="${full}" height="${full}" fill="${bgColor}"/><g fill="${fgColor}">${rects.join('')}</g></svg>`;
}
