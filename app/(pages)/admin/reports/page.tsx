"use client";

import { useState, useCallback } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

type ReportType = "bookings" | "viewings" | "rooms" | "users";

interface ReportRow {
  [key: string]: unknown;
}


const REPORT_CONFIG: Record<
  ReportType,
  {
    label: string;
    icon: string;
    description: string;
    columns: string[];
  }
> = {
  bookings: {
    label: "Bookings Report",
    icon: "📅",
    description:
      "All booking records with guest, room, dates, amount and status.",
    columns: [
      "Guest",
      "Room",
      "Check-in",
      "Check-out",
      "Amount (Ksh)",
      "Status",
      "Date Created",
    ],
  },

  viewings: {
    label: "Viewing Requests",
    icon: "👁",
    description:
      "Viewing requests with requester, room, preferred date and status.",
    columns: [
      "Guest",
      "Room",
      "Preferred Date",
      "Status",
      "Assigned To",
      "Date Created",
    ],
  },

  rooms: {
    label: "Room Occupancy",
    icon: "🏠",
    description: "Room inventory with current status and pricing.",
    columns: [
      "Room Name",
      "Type",
      "Floor",
      "Price/Night (Ksh)",
      "Status",
    ],
  },

  users: {
    label: "User Registrations",
    icon: "👥",
    description: "Registered users with role, status and join date.",
    columns: ["Name", "Email", "Phone", "Role", "Status", "Joined"],
  },
};

// ─── Icons ────────────────────────────────────────────────────────────────────

const Icons = {
  Download: () => (
    <svg
      width="15"
      height="15"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  ),

  Refresh: () => (
    <svg
      width="15"
      height="15"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <polyline points="23 4 23 10 17 10" />
      <path d="M20.49 15a9 9 0 11-2.12-9.36L23 10" />
    </svg>
  ),

  File: () => (
    <svg
      width="18"
      height="18"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.8}
    >
      <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  ),

  ChevronDown: () => (
    <svg
      width="14"
      height="14"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  ),

  Alert: () => (
    <svg
      width="16"
      height="16"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  ),
};

// ─── Style tokens (shared with the Units admin page) ──────────────────────────

const INPUT_CLASS =
  "px-4 py-2.5 border border-[#1F3A34]/20 rounded-xl bg-white text-sm text-[#1F3A34] placeholder:text-[#1F3A34]/40 focus:outline-none focus:ring-2 focus:ring-[#B5532C] focus:border-transparent";

const LABEL_CLASS = "block text-sm font-medium text-[#1F3A34] mb-1";

const SECTION_TITLE_CLASS =
  "text-xs font-semibold uppercase tracking-[0.2em] text-[#B5532C]";

const TH_CLASS =
  "px-5 py-4 text-xs font-semibold uppercase tracking-wider text-[#D4BF9B] border-r border-white/15 last:border-r-0 whitespace-nowrap";

const TD_CLASS =
  "px-5 py-4 border-r border-[#1F3A34]/15 last:border-r-0 whitespace-nowrap";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5532C] focus-visible:ring-offset-2";

const PILL_BTN = `inline-flex items-center justify-center gap-2 h-10 px-5 rounded-full border text-sm font-medium transition disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS}`;

// ─── Data Shape Helpers ───────────────────────────────────────────────────────

function str(v: unknown): string {
  if (v === null || v === undefined) return "—";

  if (typeof v === "object") {
    return JSON.stringify(v);
  }

  return String(v);
}

function fmtDate(v: unknown): string {
  if (!v) return "—";

  const d = new Date(String(v));

  return isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-KE");
}

function fmtAmount(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";

  const n = Number(v);

  return isNaN(n) ? "—" : n.toLocaleString();
}

function buildRows(type: ReportType, data: ReportRow[]): string[][] {
  return data.map((item) => {
    const userName =
      (item.user as { name?: string })?.name ??
      (item.userName ? str(item.userName) : "—");

    const roomName =
      (item.room as { name?: string })?.name ??
      (item.roomName ? str(item.roomName) : "—");

    const assignedTo =
      (item.assignedTo as { name?: string })?.name ??
      (item.assignedTo ? str(item.assignedTo) : "Unassigned");

    if (type === "bookings") {
      return [
        userName,
        roomName,
        fmtDate(item.checkIn),
        fmtDate(item.checkOut),
        fmtAmount(item.totalPrice),
        str(item.status),
        fmtDate(item.createdAt),
      ];
    }

    if (type === "viewings") {
      return [
        userName,
        roomName,
        fmtDate(item.preferredDate),
        str(item.status),
        assignedTo,
        fmtDate(item.createdAt),
      ];
    }

    if (type === "rooms") {
      return [
        str(item.name),
        str(item.type),
        str(item.floor),
        fmtAmount(item.pricePerNight ?? item.priceMonthly),
        item.status
          ? str(item.status)
          : item.isAvailable === false
          ? "unavailable"
          : "available",
      ];
    }

    if (type === "users") {
      return [
        str(item.name),
        str(item.email),
        str(item.phone),
        str(item.role),
        str(item.status ?? "active"),
        fmtDate(item.createdAt),
      ];
    }

    return [];
  });
}

// ─── Export Helpers ───────────────────────────────────────────────────────────

function exportCSV(
  columns: string[],
  rows: string[][],
  filename: string
) {
  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;

  const lines = [
    columns.map(escape).join(","),
    ...rows.map((r) => r.map(escape).join(",")),
  ];

  const blob = new Blob([lines.join("\n")], {
    type: "text/csv",
  });

  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}.csv`;
  a.click();

  URL.revokeObjectURL(url);
}

function exportJSON(
  columns: string[],
  rows: string[][],
  filename: string
) {
  const objects = rows.map((row) =>
    Object.fromEntries(
      columns.map((col, i) => [col, row[i]])
    )
  );

  const blob = new Blob(
    [JSON.stringify(objects, null, 2)],
    {
      type: "application/json",
    }
  );

  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}.json`;
  a.click();

  URL.revokeObjectURL(url);
}

// Escape cell text so report data can never be interpreted as HTML in the
// print window.
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function printPDF(
  title: string,
  columns: string[],
  rows: string[][]
) {
  const tableRows = rows
    .map(
      (row) =>
        `<tr>${row
          .map(
            (cell) =>
              `<td>${escapeHtml(cell)}</td>`
          )
          .join("")}</tr>`
    )
    .join("");

  const html = `
    <html>
      <head>
        <title>${escapeHtml(title)}</title>

        <style>
          body {
            font-family: system-ui, sans-serif;
            margin: 32px;
            color: #1F3A34;
          }

          h1 {
            font-family: Georgia, "Times New Roman", serif;
            font-size: 24px;
            font-weight: 400;
            margin: 0 0 4px;
          }

          p {
            font-size: 12px;
            color: #5b6d68;
            margin: 0 0 24px;
          }

          table {
            width: 100%;
            border-collapse: collapse;
          }

          th {
            background: #1F3A34;
            color: #D4BF9B;
            padding: 10px;
            text-align: left;
            font-size: 11px;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: .5px;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }

          td {
            padding: 8px 10px;
            border-bottom: 1px solid #e6dfd0;
            font-size: 12px;
          }
        </style>
      </head>

      <body>
        <h1>${escapeHtml(title)}</h1>

        <p>
          Generated ${new Date().toLocaleString("en-KE")}
        </p>

        <table>
          <thead>
            <tr>
              ${columns.map((c) => `<th>${escapeHtml(c)}</th>`).join("")}
            </tr>
          </thead>

          <tbody>
            ${tableRows}
          </tbody>
        </table>
      </body>
    </html>
  `;

  const win = window.open("", "_blank");

  if (!win) return;

  win.document.write(html);
  win.document.close();
  win.print();
}

// ─── Status Badge ─────────────────────────────────────────────────────────────

const GREEN = "bg-[#1F3A34]/10 text-[#1F3A34]";
const RED = "bg-red-50 text-red-700";
const SAND = "bg-[#D4BF9B]/30 text-[#6B4E16]";

const STATUS_COLORS: Record<string, string> = {
  pending: SAND,
  confirmed: GREEN,
  cancelled: RED,
  approved: GREEN,
  rejected: RED,
  completed: "bg-[#1F3A34] text-white",
  available: GREEN,
  unavailable: RED,
  occupied: "bg-[#B5532C]/10 text-[#B5532C]",
  reserved: "bg-[#F0E6D3] text-[#1F3A34]",
  maintenance: SAND,
  active: GREEN,
  suspended: RED,
};

function StatusCell({ value }: { value: string }) {
  const known = STATUS_COLORS[value?.toLowerCase()];

  if (!known) {
    return (
      <span className="text-sm text-[#1F3A34]">
        {value}
      </span>
    );
  }

  return (
    <span
      className={`px-2.5 py-1 text-xs font-semibold rounded-full capitalize whitespace-nowrap ${known}`}
    >
      {value}
    </span>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ReportsPage() {
  const [reportType, setReportType] =
    useState<ReportType>("bookings");

  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [statusFilter, setStatusFilter] =
    useState("all");

  const [rows, setRows] = useState<string[][]>([]);

  const [loading, setLoading] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [error, setError] = useState("");

  const config = REPORT_CONFIG[reportType];

  // ─── API Routes ───────────────────────────────────────────────────────────

  const API_MAP: Record<ReportType, string> = {
    bookings: "/api/bookings",
    viewings: "/api/viewing-request",
    rooms: "/api/rooms",
    users: "/api/users?limit=10000",
  };

  // ─── Status Options ───────────────────────────────────────────────────────

  const STATUS_OPTIONS: Record<
    ReportType,
    string[]
  > = {
    bookings: [
      "all",
      "pending",
      "confirmed",
      "cancelled",
    ],

    viewings: [
      "all",
      "pending",
      "approved",
      "rejected",
      "completed",
    ],

    rooms: [
      "all",
      "available",
      "unavailable",
    ],

    users: [
      "all",
      "active",
      "suspended",
    ],
  };

  // ─── Generate Report ──────────────────────────────────────────────────────

  const generate = useCallback(async () => {
    setLoading(true);
    setGenerated(false);
    setError("");

    try {
      const res = await fetch(API_MAP[reportType]);

      if (!res.ok) {
        const body = await res
          .json()
          .catch(() => ({}));

        throw new Error(
          body.message ?? `HTTP ${res.status}`
        );
      }

      const data = await res.json();

      let items: ReportRow[] =
        data.data ?? data.rooms ?? [];

      if (!Array.isArray(items)) {
        throw new Error(
          "Unexpected response format from server"
        );
      }

      // ─── Date Filter ──────────────────────────────────────────────────────

      if (dateFrom || dateTo) {
        items = items.filter((item) => {
          const d = new Date(
            String(
              item.createdAt ??
                item.preferredDate ??
                ""
            )
          );

          if (isNaN(d.getTime())) {
            return true;
          }

          if (
            dateFrom &&
            d < new Date(dateFrom)
          ) {
            return false;
          }

          if (
            dateTo &&
            d > new Date(`${dateTo}T23:59:59`)
          ) {
            return false;
          }

          return true;
        });
      }

      // ─── Status Filter ───────────────────────────────────────────────────

      if (statusFilter !== "all") {
        items = items.filter((item) => {
          if (
            reportType === "rooms" &&
            !item.status
          ) {
            const roomStatus =
              item.isAvailable === false
                ? "unavailable"
                : "available";

            return (
              roomStatus === statusFilter
            );
          }

          return (
            String(
              item.status ?? "active"
            ).toLowerCase() ===
            statusFilter
          );
        });
      }

      setRows(
        buildRows(reportType, items)
      );

      setGenerated(true);
    } catch (e: unknown) {
      const message =
        e instanceof Error
          ? e.message
          : "Unknown error";

      setError(
        `Failed to load report: ${message}`
      );

      console.error("[Reports]", e);
    } finally {
      setLoading(false);
    }
  }, [
    reportType,
    dateFrom,
    dateTo,
    statusFilter,
  ]);

  // ─── Export ───────────────────────────────────────────────────────────────

  const filename = `${reportType}-report-${new Date()
    .toISOString()
    .slice(0, 10)}`;


  return (
    <div>

      {/* Header */}
      <div className="mb-8">
        <h1 className="font-serif font-normal text-3xl text-[#1F3A34]">
          Reports
        </h1>

        <p className="text-[#1F3A34]/70 text-sm mt-1">
          Generate and export reports for any part of the system.
        </p>
      </div>

      {/* Report Type Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {(
          Object.entries(
            REPORT_CONFIG
          ) as [
            ReportType,
            typeof REPORT_CONFIG[ReportType]
          ][]
        ).map(([key, cfg]) => {
          const selected =
            reportType === key;

          return (
            <button
              type="button"
              key={key}
              aria-pressed={selected}
              onClick={() => {
                setReportType(key);
                setGenerated(false);
                setError("");
                setStatusFilter("all");
              }}
              className={`text-left p-5 rounded-2xl border transition ${FOCUS} ${
                selected
                  ? "bg-[#1F3A34] border-[#1F3A34]"
                  : "bg-white border-[#1F3A34]/10 hover:border-[#1F3A34]/30"
              }`}
            >
              <span
                aria-hidden="true"
                className={`w-10 h-10 rounded-full flex items-center justify-center text-lg mb-3 ${
                  selected ? "bg-white/15" : "bg-[#FAF5EC]"
                }`}
              >
                {cfg.icon}
              </span>

              <p
                className={`text-sm font-semibold ${
                  selected ? "text-white" : "text-[#1F3A34]"
                }`}
              >
                {cfg.label}
              </p>

              <p
                className={`text-xs mt-1 line-clamp-2 ${
                  selected ? "text-white/70" : "text-[#1F3A34]/70"
                }`}
              >
                {cfg.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-[#1F3A34]/10 p-5 mb-6">

        <h2 className={`${SECTION_TITLE_CLASS} mb-4`}>
          Filters
        </h2>

        <div className="flex flex-wrap gap-4 items-end">

          {/* From */}
          <div>
            <label htmlFor="report-from" className={LABEL_CLASS}>
              From
            </label>

            <input
              id="report-from"
              type="date"
              value={dateFrom}
              onChange={(e) =>
                setDateFrom(e.target.value)
              }
              className={INPUT_CLASS}
            />
          </div>

          {/* To */}
          <div>
            <label htmlFor="report-to" className={LABEL_CLASS}>
              To
            </label>

            <input
              id="report-to"
              type="date"
              value={dateTo}
              onChange={(e) =>
                setDateTo(e.target.value)
              }
              className={INPUT_CLASS}
            />
          </div>

          {/* Status */}
          <div>
            <label htmlFor="report-status" className={LABEL_CLASS}>
              Status
            </label>

            <div className="relative">
              <select
                id="report-status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(
                    e.target.value
                  )
                }
                className={`${INPUT_CLASS} appearance-none pr-10`}
              >
                {STATUS_OPTIONS[
                  reportType
                ].map((s) => (
                  <option
                    key={s}
                    value={s}
                  >
                    {s === "all"
                      ? "All statuses"
                      : s
                          .charAt(0)
                          .toUpperCase() +
                        s.slice(1)}
                  </option>
                ))}
              </select>

              <span
                aria-hidden="true"
                className="absolute right-4 top-1/2 -translate-y-1/2 text-[#1F3A34]/60 pointer-events-none"
              >
                <Icons.ChevronDown />
              </span>
            </div>
          </div>

          {/* Generate */}
          <button
            type="button"
            onClick={generate}
            disabled={loading}
            className={`${PILL_BTN} border-[#B5532C] bg-[#B5532C] text-white hover:opacity-90 shadow-sm`}
          >
            <span className={loading ? "animate-spin" : ""}>
              <Icons.Refresh />
            </span>

            {loading
              ? "Generating..."
              : "Generate Report"}
          </button>

          {/* Export Buttons */}
          {generated && rows.length > 0 && (
            <div className="flex gap-2 ml-auto flex-wrap">

              <button
                type="button"
                onClick={() =>
                  exportCSV(
                    config.columns,
                    rows,
                    filename
                  )
                }
                className={`${PILL_BTN} border-[#1F3A34]/25 text-[#1F3A34] hover:bg-[#1F3A34] hover:text-white`}
              >
                <Icons.Download />
                CSV
              </button>

              <button
                type="button"
                onClick={() =>
                  exportJSON(
                    config.columns,
                    rows,
                    filename
                  )
                }
                className={`${PILL_BTN} border-[#1F3A34]/25 text-[#1F3A34] hover:bg-[#1F3A34] hover:text-white`}
              >
                <Icons.Download />
                JSON
              </button>

              <button
                type="button"
                onClick={() =>
                  printPDF(
                    config.label,
                    config.columns,
                    rows
                  )
                }
                className={`${PILL_BTN} border-[#1F3A34] bg-[#1F3A34] text-white hover:opacity-90`}
              >
                <Icons.File />
                PDF / Print
              </button>

            </div>
          )}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 mb-6 bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl"
        >
          <Icons.Alert />
          <span>{error}</span>
        </div>
      )}

      {/* Results */}
      {generated && !error && (
        <div className="bg-white rounded-2xl shadow-sm border border-[#1F3A34]/15 overflow-hidden">

          {/* Results header */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FAF5EC] border-b border-[#1F3A34]/10 px-6 py-5">

            <div>
              <h2 className="font-serif font-normal text-2xl text-[#1F3A34]">
                {config.label}
              </h2>

              <p className="text-[#1F3A34]/70 text-sm mt-1">
                <span className="font-semibold text-[#B5532C]">
                  {rows.length}
                </span>{" "}
                record
                {rows.length !== 1
                  ? "s"
                  : ""}{" "}
                found.
              </p>
            </div>

            <span className="text-xs text-[#1F3A34]/70">
              Generated{" "}
              {new Date().toLocaleString(
                "en-KE",
                {
                  dateStyle: "medium",
                  timeStyle: "short",
                }
              )}
            </span>
          </div>

          {/* No Results */}
          {rows.length === 0 ? (
            <div className="py-16 px-6 text-center">

              <h3 className="font-serif text-2xl text-[#1F3A34] mb-2">
                No records found
              </h3>

              <p className="text-[#1F3A34]/70 text-sm">
                Try adjusting your filters and generate again.
              </p>

            </div>
          ) : (

            /* Table */
            <div className="overflow-x-auto">

              <table className="w-full text-sm min-w-max border-collapse text-left">

                <thead>
                  <tr className="bg-[#1F3A34]">

                    {config.columns.map(
                      (col) => (
                        <th
                          key={col}
                          scope="col"
                          className={TH_CLASS}
                        >
                          {col}
                        </th>
                      )
                    )}

                  </tr>
                </thead>

                <tbody>

                  {rows.map(
                    (row, i) => (
                      <tr
                        key={i}
                        className="border-b border-[#1F3A34]/15 last:border-b-0 hover:bg-[#FAF5EC] transition"
                      >

                        {row.map(
                          (cell, j) => {
                            const isStatus =
                              config.columns[
                                j
                              ]
                                .toLowerCase() ===
                              "status";

                            return (
                              <td
                                key={j}
                                className={TD_CLASS}
                              >
                                {isStatus ? (
                                  <StatusCell
                                    value={
                                      cell
                                    }
                                  />
                                ) : (
                                  <span className={`text-[#1F3A34] ${j === 0 ? "font-medium" : ""}`}>
                                    {
                                      cell
                                    }
                                  </span>
                                )}
                              </td>
                            );
                          }
                        )}

                      </tr>
                    )
                  )}

                </tbody>
              </table>

            </div>
          )}
        </div>
      )}

      {/* Empty State */}
      {!generated &&
        !loading &&
        !error && (
          <div className="bg-white rounded-2xl border border-[#1F3A34]/10 py-20 px-6 text-center">

            <h2 className="font-serif text-2xl text-[#1F3A34] mb-2">
              No report generated yet
            </h2>

            <p className="text-[#1F3A34]/70 text-sm max-w-md mx-auto">
              Select a report type, apply filters
              if needed, then click{" "}
              <strong className="font-semibold text-[#1F3A34]">
                Generate Report
              </strong>
              .
            </p>

          </div>
        )}

    </div>
  );
}