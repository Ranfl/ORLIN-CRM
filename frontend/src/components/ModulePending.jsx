import React from 'react';
import { MODULES } from '../routing/routes.js';

// The supplied page files are retained for the next integrations.
// Never mount mock business actions in an authenticated CRM.
export default function ModulePending({ page, user }) {
  const module = MODULES[page];
  return (
    <section className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-on-surface">
          {page === 'dashboard' ? `Selamat datang, ${user.name}` : module.title}
        </h1>
        {page === 'dashboard' && <p className="mt-2 text-sm text-on-surface-variant">Portal manajemen pelanggan ORLIN.</p>}
      </div>
      <div className="rounded-3xl bg-surface-container-lowest border border-outline-variant/25 p-6 sm:p-10 shadow-sm flex flex-col items-start gap-3" role="status">
        <span className="material-symbols-outlined rounded-2xl bg-primary-fixed p-3 text-primary text-3xl">{module.icon}</span>
        <h2 className="font-serif text-2xl font-bold text-on-surface">{module.title}</h2>
        <p className="text-sm text-on-surface-variant max-w-lg">Integrasi modul ini belum diaktifkan pada checkpoint frontend saat ini. Tidak ada data simulasi yang ditampilkan sebagai data bisnis.</p>
      </div>
    </section>
  );
}
