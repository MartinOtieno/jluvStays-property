
"use client";

import { useState, useCallback } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

type ReportType = "bookings" | "viewings" | "rooms" | "users";

interface ReportRow {
  [key: string]: unknown;
}

interface ReportConfig {
  label: string;
  icon: string;
  description: string;
  columns: string[];
}

const COLORS = {
  forest: "#1F3A34",
  cream: "#FAF5EC",
  terracotta: "#B5532C",
  sand: "#F0E6D3",
  white: "#FFFFFF",
  ink: "#1F2D2A",
  slate: "#3C4A46",
  muted: "#4A5A55",
  deep: "#14241F",
  mist: "#DCE5E1",
};

const REPORT_CONFIG: Record<ReportType, ReportConfig> = {
  bookings: {
    label: "Bookings Report",
    icon: "📅",
    description:
      "Booking records with guest, room or unit, dates, amount and status.",
    columns: [
      "Guest",
      "Room / Unit",
      "Check-in",
      "Check-out",
      "Amount",
      "Currency",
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
      "Room / Unit",
      "Preferred Date",
      "Status",
      "Assigned To",
      "Date Created",
    ],
  },

  rooms: {
    label: "Room Occupancy",
    icon: "🏠",
    description:
      "Room inventory with current availability and rental pricing.",
    columns: [
      "Room Name",
      "Type",
      "Floor",
      "Price",
      "Pricing Period",
      "Status",
    ],
  },

  users: {
    label: "User Registrations",
    icon: "👥",
    description:
      "Registered users with role, status and registration date.",
    columns: [
      "Name",
      "Email",
      "Phone",
      "Role",
      "Status",
      "Joined",
    ],
  },
};

const API_MAP: Record<ReportType, string> = {
  bookings: "/api/bookings",
  viewings: "/api/viewing-request",
  rooms: "/api/rooms",
  users: "/api/users?limit=10000",
};

const STATUS_OPTIONS: Record<ReportType, string[]> = {
  bookings: [
    "all",
    "pending",
    "confirmed",
    "cancelled",
    "completed",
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
    "occupied",
    "maintenance",
    "active",
    "inactive",
  ],

  users: [
    "all",
    "active",
    "suspended",
  ],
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

// ─── Data Helpers ─────────────────────────────────────────────────────────────

function getObject(value: unknown): ReportRow {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as ReportRow;
  }

  return {};
}

function getValue(...values: unknown[]): unknown {
  return values.find(
    (value) =>
      value !== undefined &&
      value !== null &&
      value !== ""
  );
}

function str(value: unknown): string {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  if (typeof value === "object") {
    const object = getObject(value);

    return String(
      getValue(
        object.name,
        object.title,
        object.unitNumber,
        object.email
      ) ?? "—"
    );
  }

  return String(value);
}

function fmtDate(value: unknown): string {
  if (!value) return "—";

  const date = new Date(String(value));

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-KE", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
}

function fmtAmount(value: unknown): string {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const amount = Number(value);

  return Number.isFinite(amount)
    ? amount.toLocaleString("en-US", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      })
    : "—";
}

function getGuest(item: ReportRow): string {
  const user = getObject(
    getValue(item.user, item.tenant, item.guest)
  );

  return str(
    getValue(
      user.name,
      item.userName,
      item.tenantName,
      item.guestName,
      user.email
    )
  );
}

function getRoomOrUnit(item: ReportRow): string {
  const unit = getObject(item.unit);
  const room = getObject(item.room);

  return str(
    getValue(
      unit.title,
      unit.name,
      unit.unitNumber,
      unit.label,
      room.name,
      room.title,
      room.roomNumber,
      room.unitNumber,
      item.unitName,
      item.roomName
    )
  );
}

function getBookingCheckIn(item: ReportRow): unknown {
  return getValue(
    item.moveInDate,
    item.checkIn,
    item.checkInDate,
    item.startDate
  );
}

function getBookingCheckOut(item: ReportRow): unknown {
  return getValue(
    item.moveOutDate,
    item.checkOut,
    item.checkOutDate,
    item.endDate
  );
}

function getBookingAmount(item: ReportRow): unknown {
  return getValue(
    item.totalPrice,
    item.totalAmount,
    item.amount,
    item.price
  );
}

function getBookingCurrency(item: ReportRow): string {
  return str(
    getValue(item.currency, item.priceCurrency, "—")
  );
}

function getRoomPricing(item: ReportRow): {
  amount: string;
  period: string;
} {
  const rentalType = String(
    item.rentalType ?? ""
  ).toLowerCase();

  const monthlyPrice = getValue(
    item.pricePerMonth,
    item.monthlyPrice,
    item.priceMonthly
  );

  const nightlyPrice = getValue(
    item.pricePerNight,
    item.nightlyPrice,
    item.priceNightly
  );

  if (rentalType === "short_term" && nightlyPrice !== undefined) {
    return {
      amount: fmtAmount(nightlyPrice),
      period: "Per night",
    };
  }

  if (monthlyPrice !== undefined) {
    return {
      amount: fmtAmount(monthlyPrice),
      period: "Per month",
    };
  }

  if (nightlyPrice !== undefined) {
    return {
      amount: fmtAmount(nightlyPrice),
      period: "Per night",
    };
  }

  return {
    amount: "—",
    period: "—",
  };
}

function getRoomStatus(item: ReportRow): string {
  if (item.status) {
    return str(item.status);
  }

  if (
    item.isAvailable === false ||
    item.available === false
  ) {
    return "unavailable";
  }

  if (
    item.isAvailable === true ||
    item.available === true
  ) {
    return "available";
  }

  return "—";
}

function getAssignedTo(item: ReportRow): string {
  const assigned = getObject(item.assignedTo);

  return str(
    getValue(
      assigned.name,
      assigned.email,
      item.assignedToName,
      typeof item.assignedTo === "string"
        ? item.assignedTo
        : undefined,
      "Unassigned"
    )
  );
}

// ─── Build Report Rows ────────────────────────────────────────────────────────

function buildRows(
  type: ReportType,
  data: ReportRow[]
): string[][] {
  return data.map((item) => {
    if (type === "bookings") {
      return [
        getGuest(item),
        getRoomOrUnit(item),
        fmtDate(getBookingCheckIn(item)),
        fmtDate(getBookingCheckOut(item)),
        fmtAmount(getBookingAmount(item)),
        getBookingCurrency(item),
        str(item.status),
        fmtDate(item.createdAt),
      ];
    }

    if (type === "viewings") {
      return [
        getGuest(item),
        getRoomOrUnit(item),
        fmtDate(
          getValue(
            item.preferredDate,
            item.requestedDate,
            item.viewingDate
          )
        ),
        str(item.status),
        getAssignedTo(item),
        fmtDate(item.createdAt),
      ];
    }

    if (type === "rooms") {
      const pricing = getRoomPricing(item);

      return [
        str(
          getValue(
            item.name,
            item.title,
            item.roomNumber,
            item.unitNumber
          )
        ),
        str(
          getValue(
            item.rentalType,
            item.type,
            item.category
          )
        ),
        str(item.floor),
        pricing.amount,
        pricing.period,
        getRoomStatus(item),
      ];
    }

    if (type === "users") {
      return [
        str(item.name),
        str(item.email),
        str(item.phone),
        str(item.role),
        str(item.status ?? "active"),
        fmtDate(
          getValue(item.createdAt, item.joinedAt)
        ),
      ];
    }

    return [];
  });
}

// ─── API Response Helper ──────────────────────────────────────────────────────

function extractItems(data: unknown): ReportRow[] {
  if (Array.isArray(data)) {
    return data as ReportRow[];
  }

  const response = getObject(data);
  const nestedData = response.data;

  if (Array.isArray(nestedData)) {
    return nestedData as ReportRow[];
  }

  const nested = getObject(nestedData);

  const possibleLists = [
    response.bookings,
    response.requests,
    response.rooms,
    response.units,
    response.users,
    nested.bookings,
    nested.requests,
    nested.rooms,
    nested.units,
    nested.users,
    nested.results,
  ];

  const result = possibleLists.find(Array.isArray);

  return Array.isArray(result)
    ? (result as ReportRow[])
    : [];
}

// ─── Export Helpers ───────────────────────────────────────────────────────────

function exportCSV(
  columns: string[],
  rows: string[][],
  filename: string
) {
  const escape = (value: string) =>
    `"${String(value).replace(/"/g, '""')}"`;

  const lines = [
    columns.map(escape).join(","),
    ...rows.map((row) => row.map(escape).join(",")),
  ];

  const blob = new Blob([lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = `${filename}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  URL.revokeObjectURL(url);
}

function exportJSON(
  columns: string[],
  rows: string[][],
  filename: string
) {
  const objects = rows.map((row) =>
    Object.fromEntries(
      columns.map((column, index) => [
        column,
        row[index] ?? "",
      ])
    )
  );

  const blob = new Blob(
    [JSON.stringify(objects, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = `${filename}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  URL.revokeObjectURL(url);
}

function escapeHTML(value: string): string {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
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
              `<td>${escapeHTML(cell)}</td>`
          )
          .join("")}</tr>`
    )
    .join("");

  const tableHeaders = columns
    .map((column) => `<th>${escapeHTML(column)}</th>`)
    .join("");

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8" />
        <title>${escapeHTML(title)}</title>

        <style>
          body {
            font-family: Arial, sans-serif;
            margin: 32px;
            color: ${COLORS.ink};
          }

          h1 {
            font-size: 22px;
            color: ${COLORS.forest};
            margin-bottom: 5px;
          }

          p {
            font-size: 12px;
            color: ${COLORS.muted};
            margin-bottom: 24px;
          }

          table {
            width: 100%;
            border-collapse: collapse;
          }

          th {
            background: ${COLORS.forest};
            color: white;
            padding: 10px;
            text-align: left;
            font-size: 11px;
          }

          td {
            padding: 8px 10px;
            border-bottom: 1px solid ${COLORS.mist};
            font-size: 12px;
          }

          tr:nth-child(even) {
            background: ${COLORS.cream};
          }

          @media print {
            body {
              margin: 15px;
            }
          }
        </style>
      </head>

      <body>
        <h1>${escapeHTML(title)}</h1>

        <p>
          JluvStays Report · Generated
          ${escapeHTML(new Date().toLocaleString("en-KE"))}
        </p>

        <table>
          <thead>
            <tr>${tableHeaders}</tr>
          </thead>

          <tbody>
            ${tableRows}
          </tbody>
        </table>
      </body>
    </html>
  `;

  const win = window.open("", "_blank");

  if (!win) {
    alert("Please allow pop-ups to print this report.");
    return;
  }

  win.document.open();
  win.document.write(html);
  win.document.close();

  win.onload = () => {
    win.focus();
    win.print();
  };
}

// ─── Status Badge ─────────────────────────────────────────────────────────────

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  confirmed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cancelled: "bg-red-50 text-red-600 border-red-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-red-50 text-red-600 border-red-200",
  completed: "bg-blue-50 text-blue-700 border-blue-200",
  available: "bg-emerald-50 text-emerald-700 border-emerald-200",
  unavailable: "bg-red-50 text-red-600 border-red-200",
  occupied: "bg-blue-50 text-blue-700 border-blue-200",
  reserved: "bg-violet-50 text-violet-700 border-violet-200",
  maintenance: "bg-amber-50 text-amber-700 border-amber-200",
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  inactive: "bg-slate-100 text-slate-600 border-slate-200",
  suspended: "bg-red-50 text-red-600 border-red-200",
};

function StatusCell({ value }: { value: string }) {
  const known = STATUS_COLORS[value?.toLowerCase()];

  if (!known) {
    return (
      <span className="text-sm text-[#3C4A46]">
        {value}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex px-2.5 py-1 text-[11px] font-semibold rounded-full border capitalize ${known}`}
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

  // ─── Generate Report ──────────────────────────────────────────────────────

  const generate = useCallback(async () => {
    if (dateFrom && dateTo && dateFrom > dateTo) {
      setError("The start date cannot be later than the end date.");
      setGenerated(false);
      return;
    }

    setLoading(true);
    setGenerated(false);
    setError("");
    setRows([]);

    try {
      const response = await fetch(API_MAP[reportType], {
        method: "GET",
        cache: "no-store",
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));

        throw new Error(
          body.message ??
            body.error ??
            `Request failed with HTTP ${response.status}`
        );
      }

      const responseData = await response.json();

      let items = extractItems(responseData);

      // ─── Date Filter ──────────────────────────────────────────────────────

      if (dateFrom || dateTo) {
        items = items.filter((item) => {
          const dateValue = getValue(
            item.createdAt,
            item.preferredDate,
            item.requestedDate,
            item.viewingDate
          );

          if (!dateValue) return false;

          const date = new Date(String(dateValue));

          if (Number.isNaN(date.getTime())) {
            return false;
          }

          if (dateFrom) {
            const start = new Date(`${dateFrom}T00:00:00`);

            if (date < start) return false;
          }

          if (dateTo) {
            const end = new Date(`${dateTo}T23:59:59.999`);

            if (date > end) return false;
          }

          return true;
        });
      }

      // ─── Status Filter ───────────────────────────────────────────────────

      if (statusFilter !== "all") {
        items = items.filter((item) => {
          const status =
            reportType === "rooms"
              ? getRoomStatus(item)
              : str(item.status);

          return status.toLowerCase() === statusFilter;
        });
      }

      setRows(buildRows(reportType, items));
      setGenerated(true);
    } catch (e: unknown) {
      const message =
        e instanceof Error ? e.message : "Unknown error";

      setError(`Failed to load report: ${message}`);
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

  const inputCls =
    "w-full border border-[#CBBFA8] rounded-xl px-3 py-2 text-sm text-[#1F2D2A] focus:outline-none focus:ring-2 focus:ring-[#1F3A34]/20 focus:border-[#1F3A34] bg-white";

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-[#1F2D2A]">
          Reports
        </h1>

        <p className="text-[#4A5A55] text-sm mt-1">
          Generate and export reports for any part of JluvStays.
        </p>
      </div>

      {/* Report Type Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {(
          Object.entries(REPORT_CONFIG) as [
            ReportType,
            ReportConfig
          ][]
        ).map(([key, cfg]) => {
          const selected = reportType === key;

          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                setReportType(key);
                setGenerated(false);
                setRows([]);
                setError("");
                setStatusFilter("all");
              }}
              style={
                selected
                  ? {
                      borderColor: COLORS.forest,
                      backgroundColor: `${COLORS.forest}0D`,
                    }
                  : undefined
              }
              className={`text-left p-4 rounded-2xl border-2 transition ${
                selected
                  ? "shadow-sm"
                  : "border-[#DCE5E1] bg-white hover:border-[#CBBFA8]"
              }`}
            >
              <span className="text-2xl block mb-2">
                {cfg.icon}
              </span>

              <p
                style={
                  selected
                    ? { color: COLORS.forest }
                    : undefined
                }
                className={`text-sm font-semibold ${
                  selected ? "" : "text-[#1F2D2A]"
                }`}
              >
                {cfg.label}
              </p>

              <p className="text-xs text-[#4A5A55] mt-1 line-clamp-2">
                {cfg.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-[#DCE5E1] shadow-sm px-5 py-5">
        <h2 className="font-bold text-[#1F2D2A] text-sm mb-4">
          Report Filters
        </h2>

        <div className="flex flex-wrap gap-3 items-end">
          {/* From */}
          <div className="w-full sm:w-auto">
            <label className="block text-xs font-semibold text-[#3C4A46] mb-1.5">
              From
            </label>

            <input
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(e) => setDateFrom(e.target.value)}
              className={inputCls}
            />
          </div>

          {/* To */}
          <div className="w-full sm:w-auto">
            <label className="block text-xs font-semibold text-[#3C4A46] mb-1.5">
              To
            </label>

            <input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(e) => setDateTo(e.target.value)}
              className={inputCls}
            />
          </div>

          {/* Status */}
          <div className="w-full sm:w-auto">
            <label className="block text-xs font-semibold text-[#3C4A46] mb-1.5">
              Status
            </label>

            <div className="relative">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className={`${inputCls} appearance-none pr-9`}
              >
                {STATUS_OPTIONS[reportType].map((status) => (
                  <option key={status} value={status}>
                    {status === "all"
                      ? "All statuses"
                      : status.charAt(0).toUpperCase() +
                        status.slice(1)}
                  </option>
                ))}
              </select>

              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4A5A55] pointer-events-none">
                <Icons.ChevronDown />
              </span>
            </div>
          </div>

          {/* Generate */}
          <button
            type="button"
            onClick={generate}
            disabled={loading}
            style={{
              backgroundColor: COLORS.forest,
              boxShadow: `0 4px 10px ${COLORS.forest}25`,
            }}
            className="flex items-center justify-center gap-2 px-5 py-2.5 text-white text-sm font-semibold rounded-xl transition hover:bg-[#14241F] disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <Icons.Refresh />

            {loading ? "Generating..." : "Generate Report"}
          </button>

          {/* Export Buttons */}
          {generated && rows.length > 0 && (
            <div className="flex gap-2 ml-auto flex-wrap">
              <button
                type="button"
                onClick={() =>
                  exportCSV(config.columns, rows, filename)
                }
                className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium border border-[#CBBFA8] text-[#3C4A46] rounded-xl hover:bg-[#FAF5EC] transition"
              >
                <Icons.Download />
                CSV
              </button>

              <button
                type="button"
                onClick={() =>
                  exportJSON(config.columns, rows, filename)
                }
                className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium border border-[#CBBFA8] text-[#3C4A46] rounded-xl hover:bg-[#FAF5EC] transition"
              >
                <Icons.Download />
                JSON
              </button>

              <button
                type="button"
                onClick={() =>
                  printPDF(config.label, config.columns, rows)
                }
                className="flex items-center gap-1.5 px-3 py-2 text-sm font-semibold bg-[#B5532C] text-white rounded-xl hover:bg-[#984322] transition"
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
        <div className="flex items-center gap-3 bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">
          <Icons.Alert />
          <span>{error}</span>
        </div>
      )}

      {/* Results */}
      {generated && !error && (
        <div className="bg-white rounded-2xl border border-[#DCE5E1] shadow-sm overflow-hidden">
          {/* Table Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-[#DCE5E1]">
            <div>
              <h2 className="font-bold text-[#1F2D2A] text-sm">
                {config.label}
              </h2>

              <p className="text-xs text-[#4A5A55] mt-1">
                {rows.length} record{rows.length !== 1 ? "s" : ""} found
              </p>
            </div>

            <span className="text-xs text-[#4A5A55]">
              Generated{" "}
              {new Date().toLocaleString("en-KE", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </span>
          </div>

          {/* No Results */}
          {rows.length === 0 ? (
            <div className="py-16 text-center">
              <div className="w-12 h-12 bg-[#FAF5EC] text-[#1F3A34] rounded-full flex items-center justify-center mx-auto mb-3">
                <Icons.File />
              </div>

              <p className="text-[#3C4A46] font-medium">
                No records found
              </p>

              <p className="text-[#4A5A55] text-sm mt-1">
                Try adjusting your filters and generate again.
              </p>
            </div>
          ) : (
            /* Table */
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-max">
                <thead>
                  <tr className="bg-[#FAF5EC] border-b border-[#DCE5E1]">
                    {config.columns.map((column) => (
                      <th
                        key={column}
                        className="px-4 py-3 text-left text-xs font-semibold text-[#3C4A46] uppercase tracking-wide whitespace-nowrap"
                      >
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#DCE5E1]">
                  {rows.map((row, index) => (
                    <tr
                      key={index}
                      className="hover:bg-[#FAF5EC]/70 transition"
                    >
                      {row.map((cell, cellIndex) => {
                        const isStatus =
                          config.columns[cellIndex]?.toLowerCase() ===
                          "status";

                        return (
                          <td
                            key={cellIndex}
                            className="px-4 py-3 whitespace-nowrap"
                          >
                            {isStatus ? (
                              <StatusCell value={cell} />
                            ) : (
                              <span className="text-[#3C4A46]">
                                {cell}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Empty State */}
      {!generated && !loading && !error && (
        <div className="bg-white rounded-2xl border border-[#DCE5E1] shadow-sm py-20 px-5 text-center">
          <div className="w-14 h-14 bg-[#FAF5EC] text-[#1F3A34] rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Icons.File />
          </div>

          <p className="text-[#1F2D2A] font-semibold">
            No report generated yet
          </p>

          <p className="text-[#4A5A55] text-sm mt-1">
            Select a report type, apply filters if needed, then click{" "}
            <strong className="text-[#1F3A34]">
              Generate Report
            </strong>
            .
          </p>
        </div>
      )}
    </div>
  );
}
