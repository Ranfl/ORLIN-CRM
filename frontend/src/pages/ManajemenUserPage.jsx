import React, { useState } from "react";
import { userApi } from "../api/users.js";
import {
  profilePayload,
  passwordPayload,
  summarizeUsers,
  filterUserList,
  sortUserList,
} from "../utils/usersLogic.js";
import { nextSort } from "../utils/tableSorting.js";
import { useResource } from "../hooks/useResource.js";
import {
  Header,
  SummaryStrip,
  IconAction,
  Tabs,
  Search,
  Status,
  Resource,
  Table,
  Cell,
  Pagination,
  Dialog,
  Field,
  Button,
  ErrorNote,
  useTask,
  card,
  input,
} from "../components/CoreUI.jsx";

const blank = {
  name: "",
  username: "",
  email: "",
  password: "",
  confirmation: "",
};
const fmtDate = (value) => {
  const date = value ? new Date(value) : null;
  return date && !isNaN(date.getTime())
    ? new Intl.DateTimeFormat("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Jakarta",
      }).format(date) + " WIB"
    : "—";
};
const initials = (name) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((v) => [...v][0] || "")
    .join("")
    .toUpperCase();

function UserDialog({ mode, target, onClose, onSaved, onRefresh }) {
  const [form, setForm] = useState(() =>
    mode === "edit"
      ? {
          ...blank,
          name: target.name,
          username: target.username,
          email: target.email || "",
        }
      : { ...blank },
  );
  const [reveal, setReveal] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const task = useTask();
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const close = () => {
    setForm({ ...blank });
    onClose();
  };
  const submit = (e) => {
    e.preventDefault();
    if (uncertain) return;
    void task.run(async (signal) => {
      let result;
      try {
        if (mode === "create")
          result = await userApi.create(
            {
              ...profilePayload(form),
              password: passwordPayload(form.password, form.confirmation),
            },
            signal,
          );
        else if (mode === "edit")
          result = await userApi.update(target, profilePayload(form), signal);
        else if (mode === "reset")
          result = await userApi.resetPassword(
            target,
            passwordPayload(form.password, form.confirmation),
            signal,
          );
        else result = await userApi.status(target, !target.isActive, signal);
      } catch (error) {
        // Failed transport cannot tell us whether the server already committed.
        if (error.status === 0 || error.status >= 500) {
          setUncertain(true);
          onRefresh();
        }
        throw error;
      } finally {
        setForm((f) => ({ ...f, password: "", confirmation: "" }));
        setReveal(false);
      }
      if (!signal.aborted)
        onSaved(result.message || "Perubahan akun berhasil disimpan.");
    });
  };
  const title = {
    create: "Tambah akun staff",
    edit: "Edit akun staff",
    reset: "Reset password staff",
    status: target?.isActive ? "Nonaktifkan akun staff" : "Aktifkan akun staff",
  }[mode];
  return (
    <Dialog title={title} onClose={close} busy={task.busy}>
      <form onSubmit={submit} className="space-y-4">
        {target && (
          <p className="text-sm text-on-surface-variant wrap-break-word">
            {target.name} · @{target.username}
          </p>
        )}
        {["create", "edit"].includes(mode) && (
          <>
            <Field label="Nama lengkap">
              <input
                className={input}
                required
                maxLength={100}
                value={form.name}
                disabled={task.busy}
                onChange={(e) => set("name", e.target.value)}
                autoComplete="off"
              />
            </Field>
            <Field label="Username">
              <input
                className={input}
                required
                maxLength={100}
                value={form.username}
                disabled={task.busy}
                onChange={(e) => set("username", e.target.value)}
                autoComplete="off"
              />
            </Field>
            <Field label="Email (opsional)">
              <input
                className={input}
                type="email"
                maxLength={150}
                value={form.email}
                disabled={task.busy}
                onChange={(e) => set("email", e.target.value)}
                autoComplete="off"
              />
            </Field>
          </>
        )}
        {["create", "reset"].includes(mode) && (
          <>
            <Field label="Password sementara">
              <input
                className={input}
                required
                type={reveal ? "text" : "password"}
                autoComplete="new-password"
                disabled={task.busy}
                value={form.password}
                onChange={(e) => set("password", e.target.value)}
              />
            </Field>
            <Field label="Konfirmasi password">
              <input
                className={input}
                required
                type={reveal ? "text" : "password"}
                autoComplete="new-password"
                disabled={task.busy}
                value={form.confirmation}
                onChange={(e) => set("confirmation", e.target.value)}
              />
            </Field>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={reveal}
                onChange={(e) => setReveal(e.target.checked)}
                disabled={task.busy}
              />{" "}
              Tampilkan password
            </label>
            <p className="text-xs text-on-surface-variant">
              Minimal 15 karakter, maksimal 72 byte UTF-8. Sampaikan kata sandi
              sementara secara aman kepada staff. Staff wajib menggantinya saat
              login berikutnya.
              {mode === "reset" ? " Seluruh sesi lama akan dicabut." : ""}
            </p>
          </>
        )}
        {mode === "create" && (
          <p className="text-xs text-on-surface-variant">
            Role: Staff · Status awal: Aktif. Owner tidak dapat dibuat dari
            halaman ini.
          </p>
        )}
        {mode === "status" && (
          <p className="text-sm">
            {target.isActive
              ? "Akun ini tidak dapat login dan seluruh sesi aktif akan dicabut. Data transaksi dan riwayat tetap tersimpan."
              : "Akun staff dapat login kembali. Sesi lama yang telah dicabut tidak dipulihkan."}
          </p>
        )}
        <ErrorNote error={task.error} />
        {uncertain && (
          <p role="alert" className="text-xs text-on-surface-variant">
            Hasil perubahan belum dapat dipastikan. Tutup dialog dan periksa
            data terbaru sebelum mengulangi operasi. Untuk reset password,
            konfirmasi dengan staff.
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={close} disabled={task.busy}>
            {uncertain ? "Tutup" : "Batal"}
          </Button>
          <Button primary type="submit" disabled={task.busy || uncertain}>
            {task.busy
              ? "Memproses..."
              : mode === "status"
                ? "Konfirmasi"
                : mode === "reset"
                  ? "Reset password"
                  : "Simpan"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export default function ManajemenUserPage({ user, onShowToast }) {
  const owner = user?.role === "owner";
  const resource = useResource(
    ["users", user?.id],
    (signal) => userApi.list(signal),
    { enabled: owner },
  );
  const [role, setRole] = useState("all"),
    [status, setStatus] = useState("all"),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(1);
  const [dialog, setDialog] = useState(null);
  const [sort, setSort] = useState(null);
  if (!owner)
    return (
      <p role="alert">Akses dibatasi. Hanya Owner yang dapat mengelola akun.</p>
    );
  const users = resource.data || [],
    stats = summarizeUsers(users),
    filtered = sortUserList(filterUserList(users, role, status, search), sort);
  const limit = 20,
    totalPages = Math.ceil(filtered.length / limit),
    current = Math.min(page, Math.max(1, totalPages));
  const rows = filtered.slice((current - 1) * limit, current * limit);
  const metric = (value) => (resource.status === "ready" ? value : "—");
  const open = (mode, target = null) => setDialog({ mode, target });
  return (
    <div className="space-y-6">
      <Header
        title="Manajemen User"
      >
        <Button
          icon="refresh"
          onClick={resource.reload}
          disabled={resource.status === "loading"}
        >
          Muat ulang
        </Button>
        <Button
          primary
          icon="person_add"
          onClick={() => open("create")}
          disabled={resource.status !== "ready"}
        >
          Tambah Staff
        </Button>
      </Header>
      <SummaryStrip
        items={[
          { icon: "groups", label: "Total akun", value: metric(stats.total) },
          {
            icon: "verified_user",
            label: "Aktif",
            value: metric(stats.active),
          },
          {
            icon: "person_off",
            label: "Nonaktif",
            value: metric(stats.inactive),
          },
          { icon: "badge", label: "Total staff", value: metric(stats.staff) },
        ]}
      />
      <section className={card + " min-w-0 space-y-4"}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs
            value={role}
            onChange={(v) => {
              setRole(v);
              setPage(1);
            }}
            options={[
              ["all", "Semua akun"],
              ["owner", "Owner"],
              ["staff", "Staff"],
            ]}
          />
          <div className="flex flex-wrap gap-2 items-center w-full md:w-auto">
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              aria-label="Filter status akun"
              className={input + " sm:w-auto"}
            >
              <option value="all">Semua status</option>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>
            <Search
              value={search}
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              placeholder="Cari nama, username, email"
            />
          </div>
        </div>
        <Resource
          resource={resource}
          empty={!rows.length}
          message="Tidak ada akun yang sesuai dengan pencarian."
        >
          <Table
            headers={[
              "Pengguna",
              "Role",
              "Status",
              "Keamanan",
              "Dibuat",
              "Aksi",
            ]}
            sortKeys={["name","role","status","password","created_at",null]}
            sort={sort}
            onSort={(key) => {setSort((old)=>nextSort(old,key));setPage(1);}}
          >
            {rows.map((u) => (
              <tr
                key={String(u.id)}
                className="hover:bg-surface-container-low/40"
              >
                <Cell>
                  <div className="flex items-center gap-3 min-w-45">
                    <div
                      className="w-9 h-9 rounded-full bg-linear-to-br from-primary to-primary-container text-white font-bold flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      {initials(u.name)}
                    </div>
                    <div className="min-w-0 max-w-62.5">
                      <p className="font-bold wrap-break-word">{u.name}</p>
                      <p className="text-on-surface-variant wrap-break-word">
                        @{u.username}
                      </p>
                      {u.email && (
                        <p className="text-on-surface-variant break-all">
                          {u.email}
                        </p>
                      )}
                    </div>
                  </div>
                </Cell>
                <Cell>
                  <span className="font-medium">
                    {u.role === "owner" ? "Owner" : "Staff"}
                  </span>
                </Cell>
                <Cell>
                  <Status value={u.isActive ? "active" : "inactive"} />
                </Cell>
                <Cell>
                  {u.mustChangePassword ? (
                    <span className="font-semibold text-primary">
                      Wajib ganti password
                    </span>
                  ) : (
                    <span className="text-on-surface-variant">
                      Password telah diatur
                    </span>
                  )}
                </Cell>
                <Cell className="whitespace-nowrap">
                  {fmtDate(u.created_at)}
                </Cell>
                <Cell>
                  {u.role === "staff" ? (
                    <div className="flex whitespace-nowrap">
                      <IconAction
                        icon="edit"
                        title="Edit akun staff"
                        onClick={() => open("edit", u)}
                      />
                      <IconAction
                        icon="key"
                        title="Reset password staff"
                        onClick={() => open("reset", u)}
                      />
                      <IconAction
                        icon={u.isActive ? "person_off" : "person_add"}
                        title={
                          u.isActive
                            ? "Nonaktifkan akun staff"
                            : "Aktifkan kembali akun staff"
                        }
                        onClick={() => open("status", u)}
                      />
                    </div>
                  ) : (
                    <span className="text-on-surface-variant">
                      Akun terlindungi
                    </span>
                  )}
                </Cell>
              </tr>
            ))}
          </Table>
          <Pagination
            p={{ page: current, limit, totalData: filtered.length, totalPages }}
            page={current}
            onChange={setPage}
          />
        </Resource>
      </section>
      {dialog && (
        <UserDialog
          {...dialog}
          onClose={() => setDialog(null)}
          onRefresh={resource.reload}
          onSaved={(message) => {
            setDialog(null);
            resource.reload();
            onShowToast?.(message, "check_circle");
          }}
        />
      )}
    </div>
  );
}
