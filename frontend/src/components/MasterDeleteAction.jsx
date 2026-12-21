import React, { useState } from 'react';
import { Button, IconAction, Dialog, Field, ErrorNote, input, useTask } from './CoreUI.jsx';
import { deleteMasterPermanently } from '../api/masterDeletion.js';

export default function MasterDeleteAction({ kind, record, onDeleted }) {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const task = useTask();
  const label = kind === 'customer' ? 'pelanggan' : 'layanan';
  const name = kind === 'customer' ? record.name : record.serviceName;
  const code = kind === 'customer' ? record.customerCode : record.serviceCode;
  const close = () => {
    if (!task.busy) { setOpen(false); setConfirmation(''); task.clear(); }
  };
  const remove = () => task.run(async signal => {
    if (confirmation !== 'HAPUS') return;
    let result;
    try {
      result = await deleteMasterPermanently(kind, record.id, { signal });
    } catch (error) {
      if (!signal.aborted) setConfirmation('');
      throw error;
    }
    if (signal.aborted) return;
    setConfirmation('');
    setOpen(false);
    onDeleted(result.message);
  });
  return <>
    <IconAction icon="delete" title={`Hapus permanen ${label}`}
      className="p-2 rounded-lg text-red-700 hover:bg-red-50 cursor-pointer disabled:opacity-50"
      onClick={() => { task.clear(); setConfirmation(''); setOpen(true); }}/>
    {open && <Dialog title={`Hapus permanen ${label}`} onClose={close} busy={task.busy}>
      <div className="space-y-4 whitespace-normal">
        <p className="text-sm">Anda akan menghapus <b>{name}</b> ({code}) secara permanen.</p>
        <p className="text-sm text-on-surface-variant">Data dengan riwayat transaksi atau relasi bisnis tidak dapat dihapus. Gunakan Nonaktifkan untuk data tersebut. Penghapusan yang berhasil tidak dapat dibatalkan.</p>
        <Field label="Ketik HAPUS untuk konfirmasi">
          <input className={input} value={confirmation} onChange={event => setConfirmation(event.target.value)}
            disabled={task.busy} autoComplete="off" spellCheck={false}/>
        </Field>
        <ErrorNote error={task.error}/>
        {task.error && !task.error.status && <p className="text-xs text-on-surface-variant">Status penghapusan belum diketahui. Tutup dialog dan muat ulang daftar sebelum mencoba lagi.</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button disabled={task.busy} onClick={close}>Batal</Button>
          <button type="button" disabled={task.busy || confirmation !== 'HAPUS' || Boolean(task.error && !task.error.status)}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50 disabled:cursor-not-allowed"
            onClick={remove}>{task.busy ? 'Menghapus...' : 'Hapus permanen'}</button>
        </div>
      </div>
    </Dialog>}
  </>;
}
