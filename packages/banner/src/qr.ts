// Placeholder QR pattern, 21x21. TODO: real encoding
let grid: boolean[][] | null = null;
export function qrGrid(): boolean[][] {
  if (grid) return grid;
  const n = 21;
  let seed = 20261116;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const finder = (x: number, y: number): boolean | null => {
    const fx = x < 8 && y < 8 ? [0, 0] : x > 12 && y < 8 ? [14, 0] : x < 8 && y > 12 ? [0, 14] : null;
    if (!fx) return null;
    const dx = x - fx[0], dy = y - fx[1];
    if (dx > 6 || dy > 6 || dx < 0 || dy < 0) return false;
    return dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx > 1 && dx < 5 && dy > 1 && dy < 5);
  };
  grid = [];
  for (let y = 0; y < n; y++) {
    const row: boolean[] = [];
    for (let x = 0; x < n; x++) { const f = finder(x, y); row.push(f === null ? rnd() < 0.48 : f); }
    grid.push(row);
  }
  return grid;
}
