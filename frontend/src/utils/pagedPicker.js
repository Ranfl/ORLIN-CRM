// Pure helpers shared by paginated selectors. IDs are normalized for comparison
// but original records remain unchanged for existing APIs and form payloads.
export const pickerId = item => String(item?.id ?? '');
export const pickerQuery = value => String(value ?? '').trim();

export function mergePickerRows(previous, incoming) {
  const byId = new Map();
  for (const row of [...previous, ...incoming]) {
    const id = pickerId(row);
    if (id) byId.set(id, row);
  }
  return [...byId.values()];
}

export function readPickerPage(data, key, requestedPage) {
  const rows = data?.[key], p = data?.pagination;
  const page = Number(p?.page), totalPages = Number(p?.totalPages);
  if (!Array.isArray(rows) || !p || !Number.isSafeInteger(page) || page !== requestedPage ||
      !Number.isSafeInteger(totalPages) || totalPages < 0 || rows.some(row => !pickerId(row))) {
    throw new Error('Format halaman pilihan data tidak valid. Muat ulang untuk mencoba lagi.');
  }
  return {rows, page, hasMore:page < totalPages};
}

export function filterPickerRows(rows, query, label) {
  const tokens = pickerQuery(query).toLocaleLowerCase('id-ID').split(/\s+/).filter(Boolean);
  if (!tokens.length) return rows;
  return rows.filter(row => {
    const value = String(label(row)).toLocaleLowerCase('id-ID');
    return tokens.every(token => value.includes(token));
  });
}

export function pickerSelection(value, rows, selected, remembered) {
  const id = String(value ?? '');
  if (!id) return null;
  // Loaded server rows take priority; the parent's selected object and local
  // remembered selection allow values outside the currently loaded page.
  return rows.find(row => pickerId(row) === id)
    || (pickerId(selected) === id ? selected : null)
    || (pickerId(remembered) === id ? remembered : null)
    || null;
}

export function analysisPickerLabel(row) {
  return '#'+row.id+' · '+(row.name||row.analysisName||'Analisis pelanggan')+' · '+(row.referenceDate||'—');
}
