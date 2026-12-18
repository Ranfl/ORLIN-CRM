const { httpError } = require("./account");

const WIB = "Asia/Jakarta";
const DAY = 86400000;
const dateOnly = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      value < "1000-01-01") throw httpError(400, "Tanggal harus valid dengan format YYYY-MM-DD.");
  const date = new Date(value + "T00:00:00Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw httpError(400, "Tanggal kalender tidak valid.");
  }
  return value;
};

const formatWib = (value = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: WIB, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(value);
  const part = (name) => parts.find((p) => p.type === name).value;
  return [part("year").padStart(4, "0"), part("month"), part("day")].join("-");
};
const addDays = (date, n) => {
  const d = new Date(dateOnly(date) + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const subtractMonths = (date, n) => {
  const d = new Date(dateOnly(date) + "T00:00:00Z");
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - n);
  const end = new Date(d.getTime());
  end.setUTCMonth(end.getUTCMonth() + 1);
  end.setUTCDate(0);
  d.setUTCDate(Math.min(day, end.getUTCDate()));
  return d.toISOString().slice(0, 10);
};
const daysBetween = (start, end) =>
  (Date.parse(dateOnly(end) + "T00:00:00Z") - Date.parse(dateOnly(start) + "T00:00:00Z")) / DAY;
const startOfWibDay = (date) => new Date(dateOnly(date) + "T00:00:00+07:00");
const endExclusiveWib = (date) => startOfWibDay(addDays(date, 1));

const parseTransactionDate = (value, now = new Date()) => {
  if (typeof value !== "string") throw httpError(400, "Tanggal transaksi tidak valid.");
  let parsed;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    parsed = startOfWibDay(value);
  } else {
    const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(Z|[+-]\d{2}:\d{2})?$/.exec(value);
    if (!m) throw httpError(400, "Gunakan tanggal/waktu ISO, tanpa pecahan detik.");
    dateOnly(m[1]);
    if (+m[2] > 23 || +m[3] > 59 || +(m[4] || 0) > 59) {
      throw httpError(400, "Jam transaksi tidak valid.");
    }
    if (m[5] && m[5] !== "Z") {
      const [h, min] = m[5].slice(1).split(":").map(Number);
      if (h > 14 || min > 59 || (h === 14 && min !== 0)) throw httpError(400, "Timezone tidak valid.");
    }
    parsed = new Date(m[1] + "T" + m[2] + ":" + m[3] + ":" + (m[4] || "00") + (m[5] || "+07:00"));
  }
  if (!Number.isFinite(parsed.getTime()) || parsed > now || formatWib(parsed) < "1000-01-01") {
    throw httpError(400, "Tanggal transaksi tidak valid atau berada di masa depan.");
  }
  return parsed;
};

module.exports = { WIB, dateOnly, formatWib, addDays, subtractMonths, daysBetween,
  startOfWibDay, endExclusiveWib, parseTransactionDate };
