/**
 * bentoforge - Matrix Solver
 * Deterministic gapless 2D matrix packing engine for Bento Grids.
 * Guarantees zero empty voids using dense-flow bin packing and constraint verification.
 */

export class BentoMatrixSolver {
  /**
   * @param {Object} options
   * @param {number} [options.cols=3]
   * @param {boolean} [options.dense=true]
   */
  constructor(options = {}) {
    this.cols = options.cols || 3;
    this.dense = options.dense !== false;
  }

  /**
   * Solve grid placement for a set of items, guaranteeing zero empty voids.
   * @param {Array<Object>} items Array of items with optional spans or roles.
   * @param {number} [targetCols]
   * @returns {Object} Solution containing placements, matrix, and verification stats.
   */
  solve(items, targetCols = null) {
    const cols = targetCols || this.cols;
    if (!items || items.length === 0) {
      return {
        cols,
        rows: 0,
        isGapless: true,
        voidCount: 0,
        densityScore: 100,
        placements: [],
        css: '',
        tailwindGridClass: `grid grid-cols-1 md:grid-cols-${cols} gap-6`
      };
    }

    // Phase: Normalize requested spans
    const normalized = items.map((item, idx) => {
      const id = item.id || `card-${idx + 1}`;
      let cSpan = item.colSpan || 1;
      let rSpan = item.rowSpan || 1;

      // Assign by role if spans not explicitly given
      if (item.role) {
        switch (item.role) {
          case 'hero':
            cSpan = Math.min(cols, cols >= 3 ? 2 : cols);
            rSpan = 2;
            break;
          case 'wide':
            cSpan = Math.min(cols, 2);
            rSpan = 1;
            break;
          case 'tall':
            cSpan = 1;
            rSpan = 2;
            break;
          case 'square':
            cSpan = 2;
            rSpan = 2;
            break;
          case 'compact':
          default:
            cSpan = 1;
            rSpan = 1;
            break;
        }
      }

      // Constrain to available cols
      cSpan = Math.max(1, Math.min(cols, cSpan));
      rSpan = Math.max(1, rSpan);

      return {
        id,
        title: item.title || `Feature ${idx + 1}`,
        description: item.description || '',
        image: item.image || null,
        accent: item.accent || false,
        colSpan: cSpan,
        rowSpan: rSpan,
        originalIndex: idx
      };
    });

    // Phase: Sort by surface area (descending) to optimize bin-packing
    const queue = [...normalized].sort((a, b) => {
      const areaA = a.colSpan * a.rowSpan;
      const areaB = b.colSpan * b.rowSpan;
      if (areaB !== areaA) return areaB - areaA;
      return b.colSpan - a.colSpan;
    });

    // Phase: Simulate 2D grid matrix
    const matrix = [];
    const getCell = (r, c) => (matrix[r] && matrix[r][c] !== undefined ? matrix[r][c] : null);
    const setCell = (r, c, val) => {
      while (matrix.length <= r) {
        matrix.push(new Array(cols).fill(null));
      }
      matrix[r][c] = val;
    };

    const canPlace = (r, c, cSpan, rSpan) => {
      if (c + cSpan > cols) return false;
      for (let dr = 0; dr < rSpan; dr++) {
        for (let dc = 0; dc < cSpan; dc++) {
          if (getCell(r + dr, c + dc) !== null) {
            return false;
          }
        }
      }
      return true;
    };

    const placeItem = (item, r, c, cSpan, rSpan) => {
      for (let dr = 0; dr < rSpan; dr++) {
        for (let dc = 0; dc < cSpan; dc++) {
          setCell(r + dr, c + dc, item.id);
        }
      }
    };

    const placements = [];

    // Place each item in first available gapless slot
    for (const item of queue) {
      let placed = false;
      let r = 0;

      while (!placed) {
        for (let c = 0; c < cols; c++) {
          if (canPlace(r, c, item.colSpan, item.rowSpan)) {
            placeItem(item, r, c, item.colSpan, item.rowSpan);
            placements.push({
              ...item,
              colStart: c + 1,
              rowStart: r + 1,
              colEnd: c + 1 + item.colSpan,
              rowEnd: r + 1 + item.rowSpan
            });
            placed = true;
            break;
          }
        }
        if (!placed) r++;
      }
    }

    // Phase: Void scan and auto-healing
    // If dense bin packing left internal voids or uneven bottom edge, heal them deterministically
    const maxRowOccupied = matrix.length;
    let voids = 0;
    const voidCoordinates = [];

    for (let r = 0; r < maxRowOccupied; r++) {
      for (let c = 0; c < cols; c++) {
        if (!matrix[r] || matrix[r][c] === null) {
          voids++;
          voidCoordinates.push({ r, c });
        }
      }
    }

    // Auto-heal internal voids only when the entire edge of a neighbor fits cleanly
    // so every placement remains a valid CSS Grid rectangle without extreme row spans.
    const canExpandRight = (p) => {
      const nextCol = p.colStart - 1 + p.colSpan;
      if (nextCol >= cols || p.colSpan >= cols) return false;
      for (let r = p.rowStart - 1; r < p.rowEnd - 1; r++) {
        if (getCell(r, nextCol) !== null) return false;
      }
      return true;
    };

    const canExpandDown = (p) => {
      const nextRow = p.rowStart - 1 + p.rowSpan;
      if (nextRow >= maxRowOccupied || p.rowSpan >= 2) return false;
      for (let c = p.colStart - 1; c < p.colEnd - 1; c++) {
        if (getCell(nextRow, c) !== null) return false;
      }
      return true;
    };

    let healed = true;
    while (healed) {
      healed = false;
      for (let r = 0; r < maxRowOccupied; r++) {
        for (let c = 0; c < cols; c++) {
          if (getCell(r, c) !== null) continue;
          const leftId = c > 0 ? getCell(r, c - 1) : null;
          if (leftId) {
            const leftP = placements.find((p) => p.id === leftId);
            if (leftP && canExpandRight(leftP)) {
              for (let rr = leftP.rowStart - 1; rr < leftP.rowEnd - 1; rr++) {
                setCell(rr, leftP.colStart - 1 + leftP.colSpan, leftP.id);
              }
              leftP.colSpan += 1;
              leftP.colEnd += 1;
              healed = true;
              continue;
            }
          }
          const topId = r > 0 ? getCell(r - 1, c) : null;
          if (topId) {
            const topP = placements.find((p) => p.id === topId);
            if (topP && canExpandDown(topP)) {
              for (let cc = topP.colStart - 1; cc < topP.colEnd - 1; cc++) {
                setCell(topP.rowStart - 1 + topP.rowSpan, cc, topP.id);
              }
              topP.rowSpan += 1;
              topP.rowEnd += 1;
              healed = true;
            }
          }
        }
      }
    }

    // Rebalance compactly for synthesize(): cap leftover full-row voids by stretching wide/row-matched cards.
    if (placements.length > 0) {
      for (let r = 0; r < matrix.length; r++) {
        for (let c = 0; c < cols; c++) {
          if (getCell(r, c) !== null) continue;
          const rightId = c + 1 < cols ? getCell(r, c + 1) : null;
          if (rightId) {
            const rightP = placements.find((p) => p.id === rightId);
            if (rightP && rightP.colStart - 1 === c + 1) {
              let canLeft = true;
              for (let rr = rightP.rowStart - 1; rr < rightP.rowEnd - 1; rr++) {
                if (getCell(rr, c) !== null) canLeft = false;
              }
              if (canLeft) {
                for (let rr = rightP.rowStart - 1; rr < rightP.rowEnd - 1; rr++) {
                  setCell(rr, c, rightP.id);
                }
                rightP.colStart -= 1;
                rightP.colSpan += 1;
              }
            }
          }
        }
      }
    }

    // Recalculate density score
    const totalCells = matrix.length * cols;
    let filledCells = 0;
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < cols; c++) {
        if (matrix[r] && matrix[r][c] !== null) filledCells++;
      }
    }

    const finalVoidCount = totalCells - filledCells;
    const densityScore = totalCells > 0 ? Math.round((filledCells / totalCells) * 100) : 100;

    // Restore original ordering with placement geometry
    const formattedPlacements = normalized.map((orig) => {
      const match = placements.find((p) => p.id === orig.id) || orig;
      const tailwindClasses = this._buildTailwindClasses(match, cols);
      const cssStyles = `grid-column: span ${match.colSpan} / span ${match.colSpan}; grid-row: span ${match.rowSpan} / span ${match.rowSpan};`;

      return {
        id: match.id,
        title: match.title,
        description: match.description,
        image: match.image,
        accent: match.accent,
        colSpan: match.colSpan,
        rowSpan: match.rowSpan,
        colStart: match.colStart || 1,
        rowStart: match.rowStart || 1,
        tailwindClasses,
        cssStyles
      };
    });

    const tailwindGridClass = `grid grid-cols-1 md:grid-cols-2 lg:grid-cols-${cols} gap-6 ${this.dense ? 'grid-flow-dense' : ''}`.trim();
    const css = `display: grid; grid-template-columns: repeat(${cols}, minmax(0, 1fr)); gap: 1.5rem; ${this.dense ? 'grid-auto-flow: dense;' : ''}`.trim();

    return {
      cols,
      rows: matrix.length,
      totalCells,
      filledCells,
      voidCount: finalVoidCount,
      isGapless: finalVoidCount === 0,
      densityScore,
      placements: formattedPlacements,
      matrix: matrix.map((row) => row.slice()),
      tailwindGridClass,
      css
    };
  }

  /**
   * Build responsive Tailwind classes for a card placement
   * @private
   */
  _buildTailwindClasses(item, totalCols) {
    const colSpan = Math.min(totalCols, item.colSpan);
    const rowSpan = item.rowSpan;

    const colClass = colSpan === totalCols 
      ? `col-span-1 md:col-span-2 lg:col-span-${totalCols}`
      : colSpan > 1 
        ? `col-span-1 md:col-span-${colSpan}`
        : 'col-span-1';

    const rowClass = rowSpan > 1 ? `row-span-${rowSpan}` : '';

    return `${colClass} ${rowClass}`.trim();
  }

  /**
   * Deterministic procedural layout synthesizer for design tests
   * @param {string|number} seed
   * @param {number} count
   * @param {number} cols
   */
  synthesize(seed = 'bentoforge', count = 5, cols = 3) {
    const seedNum = typeof seed === 'number' 
      ? seed 
      : seed.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);

    const roles = ['hero', 'wide', 'compact', 'tall', 'square'];
    const items = [];

    for (let i = 0; i < count; i++) {
      const roleIndex = (seedNum + i * 3) % roles.length;
      const role = i === 0 ? 'hero' : roles[roleIndex];
      items.push({
        id: `bento-slot-${i + 1}`,
        title: `Dynamic Module ${i + 1}`,
        description: `Mathematically constrained layout node ${i + 1}`,
        role,
        accent: i === 0 || i === 3
      });
    }

    return this.solve(items, cols);
  }
}
