// QR Model 2, version 5, byte mode, error correction L, mask 0.
// One block: 108 data codewords + 26 Reed-Solomon codewords.
// QrSvg adds the required quiet zone outside this 37 x 37 matrix.
export function qrGrid(value: string): boolean[][] {
  const bytes = new TextEncoder().encode(value);
  if (!bytes.length || bytes.length > 106) throw new Error('QR links must contain 1–106 UTF-8 bytes.');
  const bits: number[] = [];
  const put = (v: number, n: number) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
  put(4, 4); put(bytes.length, 8);
  bytes.forEach((b) => put(b, 8));
  put(0, Math.min(4, 864 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((v, bit) => (v << 1) | bit, 0));
  for (let pad = 0; data.length < 108; pad++) data.push(pad % 2 ? 0x11 : 0xec);
  const mul = (a: number, b: number) => {
    let product = 0;
    for (let i = 7; i >= 0; i--) { product = (product << 1) ^ ((product >>> 7) * 0x11d); product ^= ((b >>> i) & 1) * a; }
    return product;
  };
  const divisor = Array<number>(26).fill(0); divisor[25] = 1;
  let root = 1;
  for (let i = 0; i < 26; i++) {
    for (let j = 0; j < 26; j++) { divisor[j] = mul(divisor[j], root); if (j < 25) divisor[j] ^= divisor[j + 1]; }
    root = mul(root, 2);
  }
  const ecc = Array<number>(26).fill(0);
  for (const b of data) {
    const factor = b ^ ecc.shift()!; ecc.push(0);
    divisor.forEach((v, i) => { ecc[i] ^= mul(v, factor); });
  }
  const codewords = [...data, ...ecc];
  const n = 37, grid = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
  const reserved = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
  const set = (x: number, y: number, on: boolean) => { grid[y][x] = on; reserved[y][x] = true; };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [33, 3], [3, 33]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
      if (x >= 0 && x < n && y >= 0 && y < n) set(x, y, d !== 2 && d !== 4);
    }
  }
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(30 + dx, 30 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  // L (01), mask 000, BCH(15,5), XOR format mask 0x5412.
  const format = 0x77c4, bit = (i: number) => ((format >>> i) & 1) !== 0;
  for (let i = 0; i <= 5; i++) set(8, i, bit(i));
  set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i));
  set(8, n - 8, true);
  let index = 0;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vertical = 0; vertical < n; vertical++) {
      const y = ((right + 1) & 2) === 0 ? n - 1 - vertical : vertical;
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        if (reserved[y][x]) continue;
        const on = index < codewords.length * 8 && ((codewords[index >>> 3] >>> (7 - (index & 7))) & 1) !== 0;
        grid[y][x] = on !== ((x + y) % 2 === 0); index++;
      }
    }
  }
  return grid;
}
