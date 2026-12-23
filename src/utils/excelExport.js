const MIN_COLUMN_WIDTH = 10;
const MAX_COLUMN_WIDTH = 50;
const COLUMN_PADDING = 2;

export const loadXlsx = async () => (await import('xlsx-js-style')).default;

export const autoFitWorksheet = (XLSX, worksheet) => {
  const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1');
  const columns = [];
  const mergedAnchors = new Set(
    (worksheet['!merges'] || [])
      .filter(({ s, e }) => e.c > s.c)
      .map(({ s }) => XLSX.utils.encode_cell(s))
  );

  for (let column = range.s.c; column <= range.e.c; column += 1) {
    let maxLength = 0;

    for (let row = range.s.r; row <= range.e.r; row += 1) {
      const address = XLSX.utils.encode_cell({ r: row, c: column });
      const cell = worksheet[address];
      if (!cell) continue;

      const style = cell.s || {};
      cell.s = {
        ...style,
        alignment: {
          ...style.alignment,
          wrapText: true
        }
      };

      if (mergedAnchors.has(address)) continue;

      const value = cell.w ?? (cell.v === undefined || cell.v === null ? '' : String(cell.v));
      const longestLine = String(value)
        .split(/\r\n|\n|\r/)
        .reduce((longest, line) => Math.max(longest, line.length), 0);
      maxLength = Math.max(maxLength, longestLine);
    }

    columns.push({
      wch: Math.min(
        MAX_COLUMN_WIDTH,
        Math.max(MIN_COLUMN_WIDTH, maxLength + COLUMN_PADDING)
      )
    });
  }

  worksheet['!cols'] = columns;
};
