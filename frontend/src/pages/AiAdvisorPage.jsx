import React, { useState, useEffect, useRef } from "react";
import { advisorApi as api } from "../api/intelligence.js";
import { useResource } from "../hooks/useResource.js";
import {
  Header,
  Button,
  IconAction,
  Resource,
  Pagination,
  Dialog,
  Field,
  ErrorNote,
  useTask,
  card,
  input,
} from "../components/CoreUI.jsx";
import { askPayload, chatTitle } from "../utils/intelligenceLogic.js";
import { validRunId } from "../utils/analysisLogic.js";
import { showDate, numberText } from "../utils/coreLogic.js";
const suggestions = [
  "Apa segmen pelanggan yang perlu diprioritaskan berdasarkan hasil analisis terbaru?",
  "Rekomendasikan strategi comeback untuk pelanggan At Risk, beserta alasannya.",
  "Bantu susun contoh pesan promosi WhatsApp dan email untuk pelanggan Loyal.",
  "Apa yang perlu diperhatikan saat mengevaluasi campaign dan kualitas cluster?",
];
function ChatMessage({ message }) {
  const mine = message.role === "user";
  return (
    <div className={"flex gap-3 " + (mine ? "justify-end" : "justify-start")}>
      <div
        className={
          "max-w-[94%] sm:max-w-[86%] min-w-0 rounded-2xl p-4 " +
          (mine
            ? "bg-[#3A2218] text-white"
            : "bg-surface-container-low border border-outline-variant/20")
        }
      >
        <div className="flex flex-wrap gap-2 items-center mb-2 text-xs font-semibold">
          <span>
            {mine
              ? "Anda"
              : message.role === "assistant"
                ? "ORLINA AI"
                : "Sistem"}
          </span>
          <span className="opacity-70 font-normal">
            {showDate(message.createdAt)}
          </span>
        </div>
        <p className="text-sm leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
          {message.message}
        </p>
      </div>
    </div>
  );
}
export default function AiAdvisorPage({ onShowToast, onNavigate }) {
  const [sessionPage, setSessionPage] = useState(1),
    [selected, setSelected] = useState(null),
    [messagePage, setMessagePage] = useState(null),
    [draft, setDraft] = useState(""),
    [version, setVersion] = useState(0),
    [dialog, setDialog] = useState(null),
    [title, setTitle] = useState(""),
    [context, setContext] = useState(null);
  const task = useTask(),
    end = useRef(null),
    composer = useRef(null);
  const list = useResource(["advisor-sessions", sessionPage, version], (s) =>
    api.list({ page: sessionPage, limit: 12 }, s),
  );
  const detail = useResource(
    ["advisor-detail", selected, version],
    (s) => api.detail(selected, s),
    { enabled: !!selected },
  );
  const history = useResource(
    ["advisor-messages", selected, messagePage, version],
    async (s) => {
      const response = await api.messages(
        selected,
        { page: messagePage || 1, limit: 30 },
        s,
      );
      // Backend returns chronological pages; jump to the latest page on entry.
      const last = Math.max(1, Number(response.pagination?.totalPages) || 1);
      if (messagePage == null && last > 1)
        return api.messages(selected, { page: last, limit: 30 }, s);
      return response;
    },
    { enabled: !!selected },
  );
  const current = detail.data?.session;
  const rows = list.data?.sessions || [];
  const messages = history.data?.messages || [];
  const currentPage = history.data?.pagination?.page || 1;
  const onLastPage =
    currentPage >=
    Math.max(1, Number(history.data?.pagination?.totalPages) || 1);
  useEffect(() => {
    if (history.status === "ready" && onLastPage)
      end.current?.scrollIntoView({ block: "nearest" });
  }, [history.data, onLastPage]);
  function refresh() {
    setVersion((v) => v + 1);
  }
  function open(id) {
    if (task.busy) return;
    task.clear();
    setSelected(id ? String(id) : null);
    setMessagePage(null);
    setDraft("");
    setContext(null);
  }
  function create() {
    task.run(async (signal) => {
      const data = await api.create({}, signal);
      if (signal.aborted) return;
      const id = validRunId(data?.session?.id);
      if (!id) throw new Error("Sesi belum dapat dimuat. Segarkan riwayat.");
      setSelected(id);
      setMessagePage(null);
      setDraft("");
      setContext(null);
      setSessionPage(1);
      refresh();
    });
  }
  function send(e) {
    e.preventDefault();
    task.run(async (signal) => {
      const body = askPayload(draft, selected);
      try {
        const result = await api.ask(body, signal);
        if (signal.aborted) return;
        const id = validRunId(result?.session?.id);
        if (!id || typeof result?.answer !== "string")
          throw new Error(
            "Respons AI tidak lengkap. Segarkan riwayat sebelum mengulang.",
          );
        setSelected(id);
        setMessagePage(null);
        setDraft("");
        setContext({ id, ...result });
        setSessionPage(1);
        refresh();
      } catch (error) {
        if (!signal.aborted) {
          setSessionPage(1);
          setMessagePage(null);
          refresh();
        }
        throw error;
      }
    });
  }
  function manage() {
    task.run(async (signal) => {
      if (dialog === "rename")
        await api.rename(selected, chatTitle(title), signal);
      else if (dialog === "delete") await api.remove(selected, signal);
      if (signal.aborted) return;
      if (dialog === "delete") {
        setSelected(null);
        setDraft("");
        setMessagePage(null);
        setContext(null);
        setSessionPage(1);
      }
      setDialog(null);
      refresh();
      onShowToast(
        dialog === "delete" ? "Sesi dihapus." : "Judul sesi diperbarui.",
        "check_circle",
      );
    });
  }
  const canAsk =
    !task.busy &&
    (!selected || (current && history.status === "ready")) &&
    !!draft.trim();
  return (
    <div className="space-y-5">
      <Header
        title="AI Advisor"
        description="Konsultasi promosi dan CRM. Keputusan tetap di tangan Owner."
      >
        <Button
          icon="refresh"
          disabled={task.busy}
          onClick={() => {
            setMessagePage(null);
            refresh();
          }}
        >
          Segarkan riwayat
        </Button>
        <Button icon="add" primary disabled={task.busy} onClick={create}>
          Sesi baru
        </Button>
      </Header>
      <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-5">
        <aside className={card + " min-w-0 space-y-3 self-start !p-4"}>
          <div className="flex justify-between items-center">
            <h2 className="font-bold text-base">Percakapan</h2>
            <IconAction
              icon="edit_square"
              title="Mulai percakapan tanpa menyimpan sesi kosong"
              disabled={task.busy}
              onClick={() => open(null)}
            />
          </div>
          <Resource
            resource={list}
            empty={!rows.length}
            message="Belum ada sesi tersimpan."
          >
            <div className="space-y-2 max-h-[220px] lg:max-h-[460px] overflow-y-auto">
              {rows.map((s) => (
                <button
                  type="button"
                  key={s.id}
                  disabled={task.busy}
                  onClick={() => open(s.id)}
                  className={
                    "text-left w-full rounded-xl p-3 border text-xs disabled:opacity-60 " +
                    (String(s.id) === selected
                      ? "bg-primary-fixed/40 border-primary/30"
                      : "bg-surface-container-low border-transparent hover:border-primary/30")
                  }
                >
                  <b className="block truncate">{s.title || "Sesi #" + s.id}</b>
                  <p className="truncate text-on-surface-variant mt-1">
                    {s.lastMessage || "Belum ada pesan"}
                  </p>
                  <p className="text-[11px] text-on-surface-variant mt-2">
                    {numberText(s.totalMessages)} pesan ·{" "}
                    {showDate(s.updatedAt)}
                  </p>
                </button>
              ))}
            </div>
          </Resource>
          <Pagination
            p={list.data?.pagination}
            page={sessionPage}
            onChange={setSessionPage}
          />
        </aside>
        <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/25 shadow-xs min-w-0 overflow-hidden flex flex-col">
          <div className="bg-surface-container-low p-4 border-b border-outline-variant/20 flex flex-wrap justify-between gap-3 items-start">
            <div className="min-w-0">
              <div className="flex gap-2 items-center">
                <span className="material-symbols-outlined text-primary">
                  auto_awesome
                </span>
                <h2 className="text-base font-bold break-words [overflow-wrap:anywhere]">
                  {current?.title ||
                    (selected ? "Sesi #" + selected : "Percakapan baru")}
                </h2>
              </div>
            </div>
            {current && (
              <div className="flex gap-2">
                <Button
                  icon="edit"
                  disabled={task.busy}
                  onClick={() => {
                    task.clear();
                    setTitle(current.title || "");
                    setDialog("rename");
                  }}
                >
                  Ubah judul
                </Button>
                <Button
                  icon="delete"
                  disabled={task.busy}
                  onClick={() => {
                    task.clear();
                    setDialog("delete");
                  }}
                >
                  Hapus
                </Button>
              </div>
            )}
          </div>
          <div className="p-4 sm:p-6 space-y-4 min-h-[340px] max-h-[560px] overflow-y-auto">
            {!selected && (
              <div className="space-y-4">
                <h3 className="text-lg font-bold">
                  Apa yang ingin Anda analisis?
                </h3>
                <p className="text-sm text-on-surface-variant">
                  Tanyakan RFM, tren transaksi, atau strategi promosi. AI tidak
                  membuat atau mengirim campaign.
                </p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {suggestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={task.busy}
                      onClick={() => {
                        setDraft(q);
                        composer.current?.focus();
                      }}
                      className="rounded-xl border border-outline-variant/25 p-3 text-sm text-left hover:bg-primary-fixed/30"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {selected && (
              <>
                <Resource resource={detail} />
                <Resource
                  resource={history}
                  empty={!messages.length}
                  message="Sesi baru. Mulai dengan pertanyaan tentang CRM."
                >
                  {messages.map((m) => (
                    <ChatMessage key={m.id} message={m} />
                  ))}
                </Resource>
                {history.status === "ready" && (
                  <Pagination
                    p={history.data?.pagination}
                    page={currentPage}
                    onChange={(p) => setMessagePage(p)}
                  />
                )}
              </>
            )}
            {task.busy && (
              <p role="status" className="text-sm text-primary">
                Memproses permintaan ke server…
              </p>
            )}
            <div ref={end} />
          </div>
          {context?.id === selected && (
            <details className="bg-surface-container-low px-4 py-2 text-xs text-on-surface-variant space-y-1">
              <summary className="font-semibold cursor-pointer">
                Konteks & model jawaban terakhir
              </summary>
              <p>
                Referensi: {context.context?.referenceDate || "—"} · analysis #
                {context.context?.analysisRunId ?? "—"} ·{" "}
                {context.context?.analysisMode || "—"}
              </p>
              <p>
                Model: {context.model || "—"} · Token:{" "}
                {numberText(context.usage?.totalTokens)} ·{" "}
                {showDate(context.generatedAt)}
              </p>
              {context.context?.analysisRunId && (
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(
                      "analysis-detail",
                      false,
                      context.context.analysisRunId,
                    )
                  }
                  className="font-bold text-primary hover:underline"
                >
                  Tinjau analysis run →
                </button>
              )}
            </details>
          )}
          <form
            onSubmit={send}
            className="border-t border-outline-variant/25 p-4 space-y-3"
          >
            <ErrorNote error={!dialog && task.error} />
            {task.error && !dialog && (
              <p className="text-xs text-on-surface-variant">
                Jika terjadi timeout/konflik, periksa riwayat sesi sebelum
                mengirim ulang. Kuota dan history ditentukan backend.
              </p>
            )}
            <label className="sr-only" htmlFor="advisor-prompt">
              Pertanyaan AI
            </label>
            <textarea
              ref={composer}
              id="advisor-prompt"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={2000}
              rows={3}
              disabled={task.busy}
              placeholder="Tanyakan strategi promosi, segmen atau laporan CRM…"
              className={input + " resize-y"}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-on-surface-variant">
                {draft.length}/2000 · Jangan masukkan kontak pelanggan atau
                rahasia.
              </p>
              <Button type="submit" primary icon="send" disabled={!canAsk}>
                {task.busy ? "Memproses…" : "Kirim"}
              </Button>
            </div>
          </form>
        </section>
      </div>
      {dialog && (
        <Dialog
          title={
            dialog === "rename" ? "Ubah judul sesi" : "Hapus sesi percakapan"
          }
          busy={task.busy}
          onClose={() => setDialog(null)}
        >
          <div className="space-y-4">
            {dialog === "rename" ? (
              <Field label="Judul">
                <input
                  value={title}
                  maxLength={200}
                  className={input}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={task.busy}
                />
              </Field>
            ) : (
              <p className="text-sm">
                Hapus sesi <b>{current?.title || "#" + selected}</b> beserta
                seluruh percakapannya? Tindakan ini tidak dapat dibatalkan.
              </p>
            )}
            <ErrorNote error={task.error} />
            <div className="flex justify-end gap-2">
              <Button disabled={task.busy} onClick={() => setDialog(null)}>
                Batal
              </Button>
              <Button
                primary
                disabled={task.busy || (dialog === "rename" && !title.trim())}
                onClick={manage}
              >
                {dialog === "rename" ? "Simpan" : "Hapus sesi"}
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
