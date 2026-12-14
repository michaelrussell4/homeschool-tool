import { describe, expect, it } from 'vitest';
import { generateMaze } from '../src/generators/maze.js';

describe('maze generator', () => {
  it('is deterministic for identical seeds and respects dimensions', () => {
    const a = generateMaze({ cols: 14, rows: 12, seed: 'maze-42' });
    const b = generateMaze({ cols: 14, rows: 12, seed: 'maze-42' });
    expect(a).toEqual(b);
    expect(a.cols).toBe(14);
    expect(a.rows).toBe(12);
    expect(a.cells[0][0].N).toBe(false);
    expect(a.cells[11][13].S).toBe(false);
  });

  it('creates a fully connected spanning-tree maze and a valid wall-free solution path', () => {
    const maze = generateMaze({ cols: 18, rows: 16, seed: 'verify-bfs' });
    const { cols, rows, cells, solutionPath } = maze;

    // BFS reachability from (0, 0) must visit all cols * rows cells
    const visited = new Set(['0,0']);
    const queue = [{ r: 0, c: 0 }];
    const dirs = [
      { key: 'N', dr: -1, dc: 0 },
      { key: 'E', dr: 0, dc: 1 },
      { key: 'S', dr: 1, dc: 0 },
      { key: 'W', dr: 0, dc: -1 }
    ];

    while (queue.length > 0) {
      const cur = queue.shift();
      for (const dir of dirs) {
        if (cells[cur.r][cur.c][dir.key]) continue;
        const nr = cur.r + dir.dr;
        const nc = cur.c + dir.dc;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        const key = `${nr},${nc}`;
        if (!visited.has(key)) {
          visited.add(key);
          queue.push({ r: nr, c: nc });
        }
      }
    }

    expect(visited.size).toBe(cols * rows);

    // Solution path must start at (0,0), end at (rows-1, cols-1), and never cross walls
    expect(solutionPath[0]).toEqual({ r: 0, c: 0 });
    expect(solutionPath[solutionPath.length - 1]).toEqual({ r: rows - 1, c: cols - 1 });

    for (let i = 0; i < solutionPath.length - 1; i += 1) {
      const a = solutionPath[i];
      const b = solutionPath[i + 1];
      const dr = b.r - a.r;
      const dc = b.c - a.c;
      expect(Math.abs(dr) + Math.abs(dc)).toBe(1);

      if (dr === -1) expect(cells[a.r][a.c].N).toBe(false);
      if (dr === 1) expect(cells[a.r][a.c].S).toBe(false);
      if (dc === 1) expect(cells[a.r][a.c].E).toBe(false);
      if (dc === -1) expect(cells[a.r][a.c].W).toBe(false);
    }
  });
});
