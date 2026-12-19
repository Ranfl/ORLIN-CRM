import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatRupiah,
  getInitials,
  filterCustomers,
  paginateItems,
  filterServices,
  computeServiceKpis,
  filterTransactions,
  filterAnalysisCustomers,
  filterCampaigns,
  filterNotifications,
  filterUsers,
  computeUserStats,
} from '../src/utils/crmLogic.js';
import {
  CUSTOMERS_DATA,
  SERVICES_DATA,
  TRANSACTIONS_DATA,
  ANALYSIS_DETAIL_CUSTOMERS,
  INITIAL_CAMPAIGNS,
  INITIAL_NOTIFICATIONS,
  INITIAL_USERS,
  OFFICIAL_PRICING_SERVICES,
} from '../src/data/mockData.js';

test('formatRupiah formats Indonesian currency accurately', () => {
  assert.equal(formatRupiah(150000), 'Rp 150.000');
  assert.equal(formatRupiah(0), 'Rp 0');
});

test('getInitials extracts up to 2 uppercase letters', () => {
  assert.equal(getInitials('Ayu Lestari'), 'AL');
  assert.equal(getInitials('Owner ORLIN Atelier'), 'OO');
  assert.equal(getInitials(''), 'OR');
});

test('filterCustomers filters by segment, status, and search query', () => {
  assert.equal(filterCustomers(CUSTOMERS_DATA, 'all', '').length, 10);
  assert.equal(filterCustomers(CUSTOMERS_DATA, 'vvip', '').length, 2);
  assert.equal(filterCustomers(CUSTOMERS_DATA, 'at-risk', '').length, 2);
  assert.equal(filterCustomers(CUSTOMERS_DATA, 'inactive', '').length, 1);
  assert.equal(filterCustomers(CUSTOMERS_DATA, 'all', 'CUS000007').length, 1);
  assert.equal(filterCustomers(CUSTOMERS_DATA, 'all', 'nadia').length, 1);
});

test('paginateItems slices cleanly and reports accurate showing range', () => {
  const page1 = paginateItems(CUSTOMERS_DATA, 1, 8);
  assert.equal(page1.pageItems.length, 8);
  assert.equal(page1.totalPages, 2);
  assert.equal(page1.showingText, '1 - 8');

  const page2 = paginateItems(CUSTOMERS_DATA, 2, 8);
  assert.equal(page2.pageItems.length, 2);
  assert.equal(page2.showingText, '9 - 10');
});

test('filterServices and computeServiceKpis reflect active/inactive items', () => {
  const kpis = computeServiceKpis(SERVICES_DATA);
  assert.equal(kpis.total, 8);
  assert.equal(kpis.activeCount, 7);
  assert.equal(kpis.inactiveCount, 1);
  assert.equal(kpis.maxTx, 342);

  assert.equal(filterServices(SERVICES_DATA, 'inactive', '').length, 1);
  assert.equal(filterServices(SERVICES_DATA, 'all', 'scalp').length, 3);
});

test('filterTransactions matches query and date bounds', () => {
  assert.equal(filterTransactions(TRANSACTIONS_DATA, { startDate: '2026-11-01', endDate: '2026-11-30' }).length, 5);
  assert.equal(filterTransactions(TRANSACTIONS_DATA, { searchQuery: 'Clarissa' }).length, 1);
  assert.equal(filterTransactions(TRANSACTIONS_DATA, { startDate: '2026-11-09', endDate: '2026-11-09' }).length, 2);
});

test('filterAnalysisCustomers filters by segment and search', () => {
  assert.equal(filterAnalysisCustomers(ANALYSIS_DETAIL_CUSTOMERS, 'ALL', '').length, 8);
  assert.equal(filterAnalysisCustomers(ANALYSIS_DETAIL_CUSTOMERS, 'VVIP', '').length, 2);
  assert.equal(filterAnalysisCustomers(ANALYSIS_DETAIL_CUSTOMERS, 'AT_RISK', 'kartika').length, 1);
});

test('filterCampaigns and filterNotifications return expected counts', () => {
  assert.equal(filterCampaigns(INITIAL_CAMPAIGNS, 'ALL', '').length, 5);
  assert.equal(filterCampaigns(INITIAL_CAMPAIGNS, 'Active', '').length, 1);
  assert.equal(filterCampaigns(INITIAL_CAMPAIGNS, 'Completed', '').length, 2);
  assert.equal(filterCampaigns(INITIAL_CAMPAIGNS, 'ALL', 'keratin').length, 1);

  assert.equal(filterNotifications(INITIAL_NOTIFICATIONS, 'all').length, 5);
  assert.equal(filterNotifications(INITIAL_NOTIFICATIONS, 'unread').length, 4);
  assert.equal(filterNotifications(INITIAL_NOTIFICATIONS, 'crm').length, 2);
});

test('filterUsers and computeUserStats match seed dataset', () => {
  const stats = computeUserStats(INITIAL_USERS);
  assert.equal(stats.total, 6);
  assert.equal(stats.owners, 2);
  assert.equal(stats.activeStaff, 3);

  assert.equal(filterUsers(INITIAL_USERS, 'Owner', '').length, 2);
  assert.equal(filterUsers(INITIAL_USERS, 'Staff', 'rina').length, 1);
});

test('OFFICIAL_PRICING_SERVICES maintains exact 10 hair, 4 facial, 2 bridal split', () => {
  assert.equal(OFFICIAL_PRICING_SERVICES.length, 16);
  assert.equal(OFFICIAL_PRICING_SERVICES.filter((s) => s.cat === 'hair').length, 10);
  assert.equal(OFFICIAL_PRICING_SERVICES.filter((s) => s.cat === 'facial').length, 4);
  assert.equal(OFFICIAL_PRICING_SERVICES.filter((s) => s.cat === 'bridal').length, 2);
});
