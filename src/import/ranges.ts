/** Expande "1-3,7" -> [1,2,3,7]. Lanza si un rango está invertido. */
export function expandRanges(spec: string): number[] {
  const out: number[] = [];
  for (const part of spec.split(",")) {
    const [a, b] = part.split("-").map((s) => Number.parseInt(s.trim(), 10));
    if (a === undefined || Number.isNaN(a)) throw new Error(`Rango inválido: "${part}"`);
    const end = b === undefined || Number.isNaN(b) ? a : b;
    if (end < a) throw new Error(`Rango invertido: "${part}"`);
    for (let n = a; n <= end; n++) out.push(n);
  }
  return out;
}

/** Compacta [1,2,3,7] -> "1-3, 7" (para informes). */
export function compactRanges(nums: number[]): string {
  const sorted = [...new Set(nums)].sort((x, y) => x - y);
  const parts: string[] = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j]! + 1) j++;
    parts.push(i === j ? `${sorted[i]}` : `${sorted[i]}-${sorted[j]}`);
    i = j + 1;
  }
  return parts.join(", ");
}
