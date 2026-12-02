import { CELL_SIZE, FLOOR2_Y, GRID_SIZE, type GridSlot } from './constants';

export function gridToWorld(gx: number, gz: number, floor = 0): { x: number; y: number; z: number } {
  return {
    x: (gx - GRID_SIZE / 2 + 0.5) * CELL_SIZE,
    y: floor * FLOOR2_Y,
    z: (gz - GRID_SIZE / 2 + 0.5) * CELL_SIZE,
  };
}

export function worldToGrid(wx: number, wz: number): { gx: number; gz: number } {
  const gx = Math.floor(wx / CELL_SIZE + GRID_SIZE / 2);
  const gz = Math.floor(wz / CELL_SIZE + GRID_SIZE / 2);
  return { gx, gz };
}

export function isReservedEntrance(gx: number, gz: number, floor: number): boolean {
  return floor === 0 && (gx === 6 || gx === 7) && gz === 13;
}

export function findGridPath(
  grid: GridSlot[][][],
  floor: number,
  startGx: number,
  startGz: number,
  endGx: number,
  endGz: number,
): Array<{ gx: number; gz: number }> {
  const sx = Math.max(0, Math.min(GRID_SIZE - 1, startGx));
  const sz = Math.max(0, Math.min(GRID_SIZE - 1, startGz));
  const ex = Math.max(0, Math.min(GRID_SIZE - 1, endGx));
  const ez = Math.max(0, Math.min(GRID_SIZE - 1, endGz));

  if (sx === ex && sz === ez) return [{ gx: ex, gz: ez }];

  const key = (x: number, z: number) => x * 100 + z;
  const open: Array<{ x: number; z: number; g: number; f: number }> = [
    { x: sx, z: sz, g: 0, f: Math.abs(ex - sx) + Math.abs(ez - sz) },
  ];
  const cameFrom = new Map<number, number>();
  const gScore = new Map<number, number>([[key(sx, sz), 0]]);
  const closed = new Set<number>();
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (open.length > 0) {
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift()!;
    const ck = key(cur.x, cur.z);

    if (cur.x === ex && cur.z === ez) {
      const path: Array<{ gx: number; gz: number }> = [];
      let currKey: number | undefined = ck;
      while (currKey !== undefined) {
        const px = Math.floor(currKey / 100);
        const pz = currKey % 100;
        path.unshift({ gx: px, gz: pz });
        currKey = cameFrom.get(currKey);
      }
      if (path.length > 1) path.shift();
      return path;
    }

    closed.add(ck);

    for (const [dx, dz] of dirs) {
      const nx = cur.x + dx;
      const nz = cur.z + dz;
      if (nx < 0 || nx >= GRID_SIZE || nz < 0 || nz >= GRID_SIZE) continue;
      const nk = key(nx, nz);
      if (closed.has(nk)) continue;

      const cell = grid[floor][nx][nz];
      const stepCost = cell === null || (nx === ex && nz === ez) ? 1 : 4;
      const tentG = cur.g + stepCost;

      const existingScore = gScore.get(nk);
      if (existingScore === undefined || tentG < existingScore) {
        cameFrom.set(nk, ck);
        gScore.set(nk, tentG);
        const h = Math.abs(ex - nx) + Math.abs(ez - nz);
        const existing = open.find((o) => o.x === nx && o.z === nz);
        if (existing) {
          existing.g = tentG;
          existing.f = tentG + h;
        } else {
          open.push({ x: nx, z: nz, g: tentG, f: tentG + h });
        }
      }
    }
  }

  return [{ gx: ex, gz: ez }];
}
