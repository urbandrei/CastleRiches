/**
 * Find all matches in the grid.
 * Gems match purely by their color type.
 * Overlays (archer/soldier) ride along with the gem and trigger unit spawns.
 */
export function findMatches(grid, rows, cols) {
  const matchGroups = [];

  // Horizontal runs
  for (let r = 0; r < rows; r++) {
    let runStart = 0;
    for (let c = 1; c <= cols; c++) {
      const prev = c > 0 ? grid[r][c - 1] : null;
      const curr = c < cols ? grid[r][c] : null;
      if (!(prev && curr && prev.type === curr.type)) {
        if (c - runStart >= 3) {
          const cells = [];
          for (let i = runStart; i < c; i++) cells.push({ row: r, col: i });
          matchGroups.push(cells);
        }
        runStart = c;
      }
    }
  }

  // Vertical runs
  for (let c = 0; c < cols; c++) {
    let runStart = 0;
    for (let r = 1; r <= rows; r++) {
      const prev = r > 0 ? grid[r - 1][c] : null;
      const curr = r < rows ? grid[r][c] : null;
      if (!(prev && curr && prev.type === curr.type)) {
        if (r - runStart >= 3) {
          const cells = [];
          for (let i = runStart; i < r; i++) cells.push({ row: i, col: c });
          matchGroups.push(cells);
        }
        runStart = r;
      }
    }
  }

  if (matchGroups.length === 0) return [];

  return matchGroups.map(cells => {
    let hasArcher = false;
    let hasSoldier = false;
    for (const cell of cells) {
      const gem = grid[cell.row][cell.col];
      if (gem) {
        if (gem.overlay === 'archer') hasArcher = true;
        if (gem.overlay === 'soldier') hasSoldier = true;
      }
    }
    return {
      cells,
      hasArcher,
      hasSoldier,
      regularCount: cells.length,
      length: cells.length,
    };
  });
}
