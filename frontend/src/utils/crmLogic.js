export function formatRupiah(amount) {
  return 'Rp ' + Number(amount || 0).toLocaleString('id-ID');
}

export function getInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'OR';
  return parts
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function filterCustomers(customers, statusFilter = 'all', searchQuery = '') {
  const q = String(searchQuery || '').toLowerCase().trim();
  return customers.filter((c) => {
    let matchesFilter = true;
    if (statusFilter === 'active') matchesFilter = c.status === 'active';
    else if (statusFilter === 'inactive') matchesFilter = c.status === 'inactive';
    else if (statusFilter === 'vvip') matchesFilter = c.segment.toLowerCase() === 'vvip';
    else if (statusFilter === 'loyal') matchesFilter = c.segment.toLowerCase() === 'loyal';
    else if (statusFilter === 'at-risk') matchesFilter = c.segment.toLowerCase() === 'at-risk';

    const matchesQuery =
      !q ||
      c.code.toLowerCase().includes(q) ||
      c.name.toLowerCase().includes(q) ||
      c.whatsapp.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.segment.toLowerCase().includes(q);

    return matchesFilter && matchesQuery;
  });
}

export function paginateItems(items, currentPage = 1, pageSize = 8) {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const endIdx = Math.min(startIdx + pageSize, total);
  return {
    pageItems: items.slice(startIdx, endIdx),
    total,
    totalPages,
    currentPage: safePage,
    startIdx,
    endIdx,
    showingText: total === 0 ? '0' : `${startIdx + 1} - ${endIdx}`,
  };
}

export function filterServices(services, statusFilter = 'all', searchQuery = '') {
  const q = String(searchQuery || '').toLowerCase().trim();
  return services.filter((item) => {
    const matchesFilter = statusFilter === 'all' || item.status === statusFilter;
    const matchesQuery =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.duration.toLowerCase().includes(q);
    return matchesFilter && matchesQuery;
  });
}

export function computeServiceKpis(services) {
  const total = services.length;
  const activeCount = services.filter((s) => s.status === 'active').length;
  const inactiveCount = total - activeCount;
  const maxTx = Math.max(...services.map((s) => s.transactions), 1);
  return { total, activeCount, inactiveCount, maxTx };
}

export function filterTransactions(transactions, { searchQuery = '', startDate = '', endDate = '' } = {}) {
  const q = String(searchQuery || '').trim().toLowerCase();
  return transactions.filter((t) => {
    const matchQuery =
      !q ||
      t.code.toLowerCase().includes(q) ||
      t.customerCode.toLowerCase().includes(q) ||
      t.customerName.toLowerCase().includes(q) ||
      t.items.join(', ').toLowerCase().includes(q);
    const matchStart = !startDate || t.date >= startDate;
    const matchEnd = !endDate || t.date <= endDate;
    return matchQuery && matchStart && matchEnd;
  });
}

export function filterAnalysisCustomers(customers, segment = 'ALL', searchQuery = '') {
  const q = String(searchQuery || '').trim().toLowerCase();
  return customers.filter((c) => {
    const matchesSegment = segment === 'ALL' || c.segment === segment;
    const matchesSearch =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.id.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q);
    return matchesSegment && matchesSearch;
  });
}

export function filterCampaigns(campaigns, statusFilter = 'ALL', searchQuery = '') {
  const q = String(searchQuery || '').trim().toLowerCase();
  return campaigns.filter((c) => {
    const matchStatus = statusFilter === 'ALL' || c.status === statusFilter;
    const matchQuery =
      !q ||
      c.id.toLowerCase().includes(q) ||
      c.title.toLowerCase().includes(q) ||
      c.segment.toLowerCase().includes(q);
    return matchStatus && matchQuery;
  });
}

export function filterNotifications(notifications, filter = 'all') {
  return notifications.filter((n) => {
    if (filter === 'unread') return n.unread;
    if (filter !== 'all') return n.category === filter;
    return true;
  });
}

export function filterUsers(users, roleFilter = 'all', searchQuery = '') {
  const q = String(searchQuery || '').trim().toLowerCase();
  return users.filter((u) => {
    const matchRole = roleFilter === 'all' || u.role === roleFilter;
    const matchQuery =
      !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    return matchRole && matchQuery;
  });
}

export function computeUserStats(users) {
  return {
    total: users.length,
    owners: users.filter((u) => u.role === 'Owner').length,
    activeStaff: users.filter((u) => u.role === 'Staff' && u.status === 'Active').length,
  };
}
