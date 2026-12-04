/** Squarified treemap (Bruls et al.). 값이 큰 것부터 넣어 정사각형에 가깝게 자른다. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function squarify<T>(items: { value: number; data: T }[], rect: Rect): (Rect & { data: T })[] {
  const list = items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
  const total = list.reduce((s, i) => s + i.value, 0);
  if (!list.length || rect.w <= 0 || rect.h <= 0) return [];
  const scale = (rect.w * rect.h) / total;
  const areas = list.map((i) => ({ area: i.value * scale, data: i.data }));
  const out: (Rect & { data: T })[] = [];
  let free = { ...rect };
  let row: typeof areas = [];

  const worst = (r: typeof areas, side: number) => {
    const s = r.reduce((a, b) => a + b.area, 0);
    const max = Math.max(...r.map((x) => x.area));
    const min = Math.min(...r.map((x) => x.area));
    return Math.max((side * side * max) / (s * s), (s * s) / (side * side * min));
  };
  const layoutRow = (r: typeof areas) => {
    const s = r.reduce((a, b) => a + b.area, 0);
    if (free.w >= free.h) {
      const w = s / free.h;
      let y = free.y;
      for (const x of r) {
        const h = x.area / w;
        out.push({ x: free.x, y, w, h, data: x.data });
        y += h;
      }
      free = { x: free.x + w, y: free.y, w: free.w - w, h: free.h };
    } else {
      const h = s / free.w;
      let x0 = free.x;
      for (const x of r) {
        const w = x.area / h;
        out.push({ x: x0, y: free.y, w, h, data: x.data });
        x0 += w;
      }
      free = { x: free.x, y: free.y + h, w: free.w, h: free.h - h };
    }
  };

  for (const a of areas) {
    const side = Math.min(free.w, free.h);
    if (!row.length || worst([...row, a], side) <= worst(row, side)) {
      row.push(a);
    } else {
      layoutRow(row);
      row = [a];
    }
  }
  if (row.length) layoutRow(row);
  return out;
}
