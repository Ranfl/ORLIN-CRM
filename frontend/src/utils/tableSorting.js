// Single-column Excel-style sorting. Data lists that are paginated by the
// server pass the selected sort key/direction to that server instead.
export function nextSort(current, key) {
  return { sortBy: key, sortDirection: current?.sortBy === key && current.sortDirection === 'asc' ? 'desc' : 'asc' };
}

const textCollator = new Intl.Collator('id-ID', { sensitivity: 'base', numeric: true });
export function sortRows(rows, sort, fields) {
  const field = fields[sort?.sortBy];
  if (!field) return [...rows];
  const direction = sort.sortDirection === 'desc' ? -1 : 1;
  const get = typeof field === 'function' ? field : field.get;
  const type = typeof field === 'function' ? 'text' : field.type;
  function value(row) {
    const raw = get(row);
    if (raw == null || raw === '') return null;
    if (type === 'number') {
      const number = Number(raw);
      return Number.isFinite(number) ? number : null;
    }
    if (type === 'date') {
      const time = Date.parse(raw);
      return Number.isFinite(time) ? time : null;
    }
    return String(raw);
  }
  return rows.map((row, index) => ({ row, index, value: value(row) })).sort((a, b) => {
    // Empty values are always at the end, and ties preserve source order.
    if (a.value == null || b.value == null) return a.value == null && b.value == null ? a.index - b.index : a.value == null ? 1 : -1;
    const cmp = type === 'number' || type === 'date' ? (a.value > b.value ? 1 : a.value < b.value ? -1 : 0) : textCollator.compare(a.value, b.value);
    return cmp * direction || a.index - b.index;
  }).map(entry => entry.row);
}

export function serviceNames(items = []) {
  return [...items].sort((a, b) => textCollator.compare(a.service?.serviceName || '', b.service?.serviceName || ''));
}
