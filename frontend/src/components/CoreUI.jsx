import React, { useEffect, useId, useRef, useState } from "react";
export const card =
  "bg-surface-container-lowest rounded-2xl p-5 sm:p-6 border border-outline-variant/25 shadow-xs";
export const input =
  "w-full min-h-10 rounded-lg bg-surface-container-lowest border border-outline-variant/40 px-3.5 py-2.5 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15";
const primary =
  "bg-gradient-to-r from-primary to-primary-container text-white hover:opacity-95 shadow-sm";
const secondary =
  "bg-surface-container-lowest border border-outline-variant/30 text-on-surface hover:border-primary/40 hover:text-primary";
export function Button({ children, icon, primary: solid = false, ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 min-h-10 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${solid ? primary : secondary}`}
      {...props}
    >
      {icon && (
        <span className="material-symbols-outlined text-[18px]">{icon}</span>
      )}
      {children}
    </button>
  );
}
export function IconAction({ icon, title, ...props }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      className="p-2 rounded-lg text-primary hover:bg-primary-fixed/50 disabled:opacity-50 cursor-pointer"
      {...props}
    >
      <span className="material-symbols-outlined text-[19px]">{icon}</span>
    </button>
  );
}
export function Header({ title, description, children }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl sm:text-[28px] font-bold text-on-surface break-words">
          {title}
        </h1>
        <p className="text-sm text-on-surface-variant mt-1">{description}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">{children}</div>
    </div>
  );
}
export function Kpi({ label, value, hint, icon }) {
  return (
    <div className="bg-surface-container-lowest rounded-2xl p-4 sm:p-5 border border-outline-variant/20 shadow-xs min-w-0">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-on-surface-variant">
            {label}
          </div>
          <div className="text-xl sm:text-2xl font-bold tabular-nums text-on-surface mt-1 break-words">
            {value}
          </div>
        </div>
        {icon && (
          <span className="material-symbols-outlined text-primary text-[24px]">
            {icon}
          </span>
        )}
      </div>
      {hint && (
        <div className="text-[11px] text-on-surface-variant mt-2">{hint}</div>
      )}
    </div>
  );
}
export function SummaryStrip({ items }) {
  const columns =
    items.length <= 2
      ? "sm:grid-cols-2"
      : items.length === 3
        ? "sm:grid-cols-3"
        : "sm:grid-cols-2 lg:grid-cols-4";
  return (
    <dl
      className={
        card +
        " !p-0 grid grid-cols-1 " +
        columns +
        " divide-y sm:divide-y-0 gap-0"
      }
    >
      {items.map(({ label, value, hint }) => (
        <div key={label} className="px-4 py-3 min-w-0">
          <dt className="text-xs font-semibold text-on-surface-variant">
            {label}
          </dt>
          <dd className="text-lg font-bold tabular-nums break-words mt-1">
            {value}
          </dd>
          {hint && (
            <dd className="text-xs text-on-surface-variant mt-1">{hint}</dd>
          )}
        </div>
      ))}
    </dl>
  );
}
export function Disclosure({
  title,
  children,
  className = "",
  initialOpen = false,
}) {
  return (
    <details
      open={initialOpen || undefined}
      className={card + " !p-0 " + className}
    >
      <summary className="cursor-pointer select-none px-4 py-3 text-sm font-semibold text-on-surface hover:text-primary">
        {title}
      </summary>
      <div className="px-4 pb-4 pt-3 border-t border-outline-variant/20 space-y-3">
        {children}
      </div>
    </details>
  );
}
export function Status({ value }) {
  const yes = ["active", "completed", "scheduled"].includes(value);
  const label =
    {
      active: "Aktif",
      inactive: "Nonaktif",
      completed: "Selesai",
      cancelled: "Dibatalkan",
      scheduled: "Terjadwal",
      draft: "Draft",
      pending: "Menunggu",
      processing: "Diproses",
      failed: "Gagal",
    }[value] || value;
  return (
    <span
      className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold ${yes ? "bg-emerald-100 text-emerald-800" : "bg-surface-container-high text-on-surface-variant"}`}
    >
      {label}
    </span>
  );
}
export function Tabs({ value, onChange, options }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map(([id, label]) => (
        <button
          type="button"
          aria-pressed={id === value}
          key={id}
          onClick={() => onChange(id)}
          className={`rounded-lg min-h-9 px-4 py-2 text-sm font-semibold cursor-pointer ${id === value ? "bg-primary text-white" : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
export function Search({ value, onChange, placeholder }) {
  return (
    <div className="flex items-center gap-2 bg-surface-container-low border border-outline-variant/25 rounded-lg min-h-10 px-3.5 py-2 min-w-0 w-full sm:w-64">
      <span className="material-symbols-outlined text-outline text-[18px]">
        search
      </span>
      <input
        maxLength={150}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="bg-transparent outline-none text-sm w-full"
      />
    </div>
  );
}
export function Resource({
  resource,
  children,
  empty,
  message = "Tidak ada data.",
}) {
  if (resource.status === "loading")
    return (
      <div
        role="status"
        className="py-10 px-4 text-sm text-on-surface-variant text-center"
      >
        Memuat data...
      </div>
    );
  if (resource.status === "error")
    return (
      <div
        role="alert"
        className="p-4 rounded-xl bg-red-50 text-red-800 text-sm space-y-2"
      >
        <p>{resource.error?.message}</p>
        <Button onClick={resource.reload}>Coba lagi</Button>
      </div>
    );
  if (resource.status === "idle") return null;
  if (empty)
    return (
      <p className="py-8 text-center text-sm text-on-surface-variant">
        {message}
      </p>
    );
  return children;
}
export function Table({ headers, children }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-outline-variant/20">
      <table
        className={
          "w-full text-left border-collapse " +
          (headers.length <= 4
            ? "min-w-[420px]"
            : headers.length === 5
              ? "min-w-[560px]"
              : "min-w-[700px]")
        }
      >
        <thead>
          <tr className="bg-surface-container-low/90 border-b border-outline-variant/25 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
            {headers.map((h) => (
              <th key={h} scope="col" className="py-3 px-4">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant/15 text-sm">
          {children}
        </tbody>
      </table>
    </div>
  );
}
export const Cell = ({ children, className = "" }) => (
  <td className={"py-3 px-4 " + className}>{children}</td>
);
export function Pagination({ p, page, onChange }) {
  if (!p) return null;
  const total = Number(p.totalData),
    pages = Number(p.totalPages),
    current = Number(p.page || page);
  return (
    <div className="flex flex-wrap gap-2 justify-between items-center pt-4 text-xs text-on-surface-variant">
      <span>
        {total
          ? `${(current - 1) * p.limit + 1}–${Math.min(current * p.limit, total)} dari ${total}`
          : "0 data"}
      </span>
      <div className="flex items-center gap-2">
        <Button disabled={current <= 1} onClick={() => onChange(current - 1)}>
          Sebelumnya
        </Button>
        <span>
          {current} / {Math.max(1, pages)}
        </span>
        <Button
          disabled={current >= pages}
          onClick={() => onChange(current + 1)}
        >
          Selanjutnya
        </Button>
      </div>
    </div>
  );
}
export function Dialog({
  title,
  onClose,
  busy = false,
  children,
  wide = false,
}) {
  const ref = useRef(null),
    titleId = useId();
  useEffect(() => {
    const d = ref.current;
    const previous = document.activeElement;
    d.showModal();
    return () => {
      d.close();
      previous?.focus?.();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      className={`m-auto w-[calc(100%_-_2rem)] ${wide ? "max-w-4xl" : "max-w-lg"} max-h-[90vh] overflow-auto rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 sm:p-6 text-on-surface shadow-2xl backdrop:bg-[#211713]/50 backdrop:backdrop-blur-sm`}
    >
      <div className="flex items-center justify-between gap-3 border-b border-outline-variant/20 pb-4 mb-4">
        <h2 id={titleId} className="text-xl font-bold">
          {title}
        </h2>
        <IconAction
          icon="close"
          title="Tutup"
          onClick={onClose}
          disabled={busy}
        />
      </div>
      {children}
    </dialog>
  );
}
export function Field({ label, children }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-xs font-bold text-on-surface-variant">
        {label}
      </span>
      {children}
    </label>
  );
}
export function ErrorNote({ error }) {
  return error ? (
    <p role="alert" className="bg-red-50 text-red-800 rounded-xl p-3 text-xs">
      {error.message || error}
    </p>
  ) : null;
}
export function useTask() {
  const lock = useRef(false),
    mounted = useRef(true),
    controller = useRef(null);
  const [state, setState] = useState({ busy: false, error: null });
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      controller.current?.abort();
    };
  }, []);
  async function run(fn) {
    if (lock.current) return;
    lock.current = true;
    controller.current = new AbortController();
    setState({ busy: true, error: null });
    try {
      return await fn(controller.current.signal);
    } catch (error) {
      if (mounted.current) setState({ busy: false, error });
      return undefined;
    } finally {
      lock.current = false;
      if (mounted.current) setState((prev) => ({ ...prev, busy: false }));
    }
  }
  return {
    ...state,
    run,
    clear: () => {
      if (!lock.current) setState({ busy: false, error: null });
    },
  };
}
