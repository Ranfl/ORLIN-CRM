import test from 'node:test';
import assert from 'node:assert/strict';
import { MODULES, readPage, resolvePage } from '../src/routing/routes.js';
import { validateLogin, validatePasswordChange } from '../src/auth/policy.js';
const anonymous = { status: 'anonymous', user: null };
const owner = { status: 'authenticated', user: { role: 'owner', mustChangePassword: false } };
const staff = { status: 'authenticated', user: { role: 'staff', mustChangePassword: false } };
const forced = { status: 'authenticated', user: { role: 'staff', mustChangePassword: true } };

test('landing allowed and internal routes require login or validation', () => {
  assert.equal(resolvePage('landing-page', anonymous), 'landing-page');
  for (const page of Object.keys(MODULES)) {
    assert.equal(resolvePage(page, anonymous), 'login');
    assert.equal(resolvePage(page, { status: 'checking', user: null }), 'session-status');
    assert.equal(resolvePage(page, { status: 'error', user: null }), 'session-status');
  }
});
test('owner-only direct link is forbidden for staff', () => {
  assert.equal(resolvePage('manajemen-user', staff), 'forbidden');
  assert.equal(resolvePage('manajemen-user', owner), 'manajemen-user');
  assert.equal(resolvePage('customers', staff), 'customers');
});
test('password change cannot be bypassed by a route', () => {
  for (const page of [...Object.keys(MODULES), 'login', 'landing-page', 'signup'])
    assert.equal(resolvePage(page, forced), 'change-password');
  assert.equal(resolvePage('change-password', anonymous), 'login');
  assert.equal(resolvePage('change-password', owner), 'change-password');
});
test('hash navigation wins over legacy query; anchors stay on landing', () => {
  assert.equal(readPage({ hash: '#customers', search: '?page=dashboard' }), 'customers');
  assert.equal(readPage({ hash: '#faq', search: '' }), 'landing-page');
  assert.equal(readPage({ hash: '', search: '?page=signup' }), 'change-password');
  assert.equal(readPage({ hash: '#__proto__', search: '' }), 'landing-page');
});
test('login policy exactly permits existing short passwords, rejects missing or >72 byte', () => {
  assert.equal(validateLogin('owner', 'old'), '');
  assert.notEqual(validateLogin('', 'abc'), '');
  assert.notEqual(validateLogin('owner', 'é'.repeat(37)), '');
});
test('new password policy uses Unicode codepoints and byte count, matches backend', () => {
  assert.equal(validatePasswordChange('old', 'Abcd'.repeat(4), 'Abcd'.repeat(4)), '');
  assert.notEqual(validatePasswordChange('old', 'short', 'short'), '');
  assert.notEqual(validatePasswordChange('old', 'é'.repeat(37), 'é'.repeat(37)), '');
  assert.notEqual(validatePasswordChange('old', 'Abcd'.repeat(4), 'typo'), '');
  assert.notEqual(validatePasswordChange('a'.repeat(15), 'a'.repeat(15), 'a'.repeat(15)), '');
});
