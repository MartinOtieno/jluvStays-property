"use client";

import { useEffect, useState, Fragment } from "react";

interface ViewingRequest {
  _id: string;
  room: { name: string; type: string };
  user: { name: string; email: string; phone: string };
  preferredDate: string;
  message: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

// ─── Style tokens (shared with the Units admin page) ──────────────────────────

const INPUT_CLASS =
  "w-full px-4 py-2.5 border border-[#1F3A34]/20 rounded-xl bg-white text-sm text-[#1F3A34] placeholder:text-[#1F3A34]/40 focus:outline-none focus:ring-2 focus:ring-[#B5532C] focus:border-transparent";

const TH_CLASS =
  "px-5 py-4 text-xs font-semibold uppercase tracking-wider text-[#D4BF9B] border-r border-white/15 last:border-r-0";

const TD_CLASS = "px-5 py-4 border-r border-[#1F3A34]/15 last:border-r-0";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5532C] focus-visible:ring-offset-2";

const PILL_BTN = `inline-flex items-center justify-center h-8 px-3 rounded-full border text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS}`;

const STATUS_STYLES = {
  pending:  "bg-[#D4BF9B]/30 text-[#6B4E16]",
  approved: "bg-[#1F3A34]/10 text-[#1F3A34]",
  rejected: "bg-red-50 text-red-700",
};

const STATUS_DOT = {
  pending:  "bg-[#6B4E16]",
  approved: "bg-[#1F3A34]",
  rejected: "bg-red-600",
};

const formatDate = (d: string) =>
  new Date(d).toLocaleDateString("en-US", {
    day: "numeric", month: "short", year: "numeric",
  });

const LIMIT = 10;

export default function AdminViewingRequestsPage() {
  const [requests, setRequests]     = useState<ViewingRequest[]>([]);
  const [loading, setLoading]       = useState(true);
  const [activeTab, setActiveTab]   = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [success, setSuccess]       = useState("");
  const [expanded, setExpanded]     = useState<string | null>(null);
  const [page, setPage]             = useState(1);

  const loadRequests = async () => {
    setLoading(true);
    try {
      const res  = await fetch("/api/viewing-request");
      const data = await res.json();
      if (data.success) setRequests(data.data);
    } catch (err) {
      console.error("Failed to load requests:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadRequests(); }, []);

  // Reset to page 1 when tab changes
  useEffect(() => { setPage(1); }, [activeTab]);

  const updateStatus = async (id: string, status: ViewingRequest["status"]) => {
    setUpdatingId(id);
    try {
      const res  = await fetch(`/api/viewing-request/${id}`, {
        method:  "PATCH",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ status }),
      });
      const data = await res.json();
      if (data.success) {
        setRequests((prev) => prev.map((r) => r._id === id ? { ...r, status } : r));
        setSuccess(`Request ${status} successfully!`);
        setTimeout(() => setSuccess(""), 3000);
      }
    } catch (err) {
      console.error("Failed to update status:", err);
    } finally {
      setUpdatingId(null);
    }
  };

  const counts = {
    all:      requests.length,
    pending:  requests.filter((r) => r.status === "pending").length,
    approved: requests.filter((r) => r.status === "approved").length,
    rejected: requests.filter((r) => r.status === "rejected").length,
  };

  const filtered = activeTab === "all"
    ? requests
    : requests.filter((r) => r.status === activeTab);

  const totalPages = Math.ceil(filtered.length / LIMIT);
  const paginated  = filtered.slice((page - 1) * LIMIT, page * LIMIT);


  return (
    <div>

      {/* Page header */}
      <div className="mb-8">
        <h1 className="font-serif font-normal text-3xl text-[#1F3A34]">
          Viewing Requests
        </h1>
        <p className="text-[#1F3A34]/70 text-sm mt-1">
          Review viewing requests and approve or reject them.
        </p>
      </div>

      {/* Alert */}
      {success && (
        <div
          role="status"
          className="mb-6 p-4 bg-[#1F3A34]/10 border border-[#1F3A34]/20 rounded-xl text-[#1F3A34] text-sm"
        >
          {success}
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-white border border-[#1F3A34]/10 rounded-2xl p-5">
          <p className="text-xs text-[#1F3A34]/70 uppercase tracking-wider">Total Requests</p>
          <p className="text-2xl font-semibold text-[#1F3A34] mt-2 tabular-nums">{counts.all}</p>
        </div>
        <div className="bg-white border border-[#1F3A34]/10 rounded-2xl p-5">
          <p className="text-xs text-[#1F3A34]/70 uppercase tracking-wider">Pending</p>
          <p className="text-2xl font-semibold text-[#6B4E16] mt-2 tabular-nums">{counts.pending}</p>
        </div>
        <div className="bg-white border border-[#1F3A34]/10 rounded-2xl p-5">
          <p className="text-xs text-[#1F3A34]/70 uppercase tracking-wider">Approved</p>
          <p className="text-2xl font-semibold text-[#1F3A34] mt-2 tabular-nums">{counts.approved}</p>
        </div>
        <div className="bg-white border border-[#1F3A34]/10 rounded-2xl p-5">
          <p className="text-xs text-[#1F3A34]/70 uppercase tracking-wider">Rejected</p>
          <p className="text-2xl font-semibold text-red-700 mt-2 tabular-nums">{counts.rejected}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-2xl border border-[#1F3A34]/10 p-5 mb-6">
        <div className="flex gap-2 flex-wrap">
          {(["all", "pending", "approved", "rejected"] as const).map((tab) => (
            <button
              type="button"
              key={tab}
              aria-pressed={activeTab === tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-full text-sm font-medium border capitalize transition ${FOCUS} ${
                activeTab === tab
                  ? "bg-[#1F3A34] border-[#1F3A34] text-white"
                  : "border-[#1F3A34]/20 bg-white text-[#1F3A34] hover:bg-[#F0E6D3]/60"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <h2 className="font-serif text-xl text-[#1F3A34] mb-4">All Requests</h2>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white border border-[#1F3A34]/10 rounded-2xl p-4 animate-pulse flex gap-4">
              <div className="w-12 h-12 bg-[#1F3A34]/10 rounded-xl" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-[#1F3A34]/10 rounded w-1/3" />
                <div className="h-4 bg-[#1F3A34]/10 rounded w-1/4" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-[#1F3A34]/10 px-6">
          <h2 className="font-serif text-2xl text-[#1F3A34] mb-2">No viewing requests</h2>
          <p className="text-[#1F3A34]/70 text-sm">
            {activeTab === "all"
              ? "New viewing requests will appear here."
              : `There are no ${activeTab} viewing requests.`}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-[#1F3A34]/15 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="bg-[#1F3A34]">
                  <th scope="col" className={TH_CLASS}>Room</th>
                  <th scope="col" className={`${TH_CLASS} hidden sm:table-cell`}>Guest</th>
                  <th scope="col" className={`${TH_CLASS} hidden md:table-cell`}>Email</th>
                  <th scope="col" className={`${TH_CLASS} hidden lg:table-cell`}>Phone</th>
                  <th scope="col" className={`${TH_CLASS} hidden md:table-cell`}>Preferred date</th>
                  <th scope="col" className={TH_CLASS}>Status</th>
                  <th scope="col" className={TH_CLASS}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((request) => {
                  const isPending  = request.status === "pending";
                  const isUpdating = updatingId === request._id;
                  const isOpen     = expanded === request._id;
                  const toggleRow  = () => setExpanded(isOpen ? null : request._id);
                  const phone      = request.user?.phone;

                  return (
                    <Fragment key={request._id}>
                      <tr
                        tabIndex={0}
                        aria-expanded={isOpen}
                        className={`border-b border-[#1F3A34]/15 hover:bg-[#FAF5EC] transition cursor-pointer ${FOCUS} focus-visible:ring-inset focus-visible:ring-offset-0 ${isOpen ? "bg-[#FAF5EC]" : ""}`}
                        onClick={toggleRow}
                        onKeyDown={(e) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            toggleRow();
                          }
                        }}
                      >
                        <td className={TD_CLASS}>
                          <p className="font-medium text-[#1F3A34]">{request.room?.name}</p>
                          <p className="text-xs text-[#1F3A34]/70 capitalize mt-0.5">{request.room?.type}</p>
                        </td>
                        <td className={`${TD_CLASS} hidden sm:table-cell`}>
                          <p className="text-[#1F3A34] font-medium whitespace-nowrap">{request.user?.name}</p>
                        </td>
                        <td className={`${TD_CLASS} text-[#1F3A34] hidden md:table-cell`}>
                          {request.user?.email}
                        </td>
                        <td className={`${TD_CLASS} text-[#1F3A34] whitespace-nowrap hidden lg:table-cell`}>
                          {phone || "—"}
                        </td>
                        <td className={`${TD_CLASS} text-[#1F3A34] whitespace-nowrap hidden md:table-cell`}>
                          {formatDate(request.preferredDate)}
                        </td>
                        <td className={TD_CLASS}>
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${STATUS_STYLES[request.status]}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[request.status]}`} />
                            {request.status}
                          </span>
                        </td>

                        {/* Actions: buttons always visible, disabled once actioned */}
                        <td className={`${TD_CLASS} whitespace-nowrap`}>
                          <div
                            className="flex flex-row flex-nowrap items-center gap-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => isPending && updateStatus(request._id, "approved")}
                              disabled={!isPending || isUpdating}
                              className={`${PILL_BTN} ${
                                isPending
                                  ? "border-[#1F3A34] bg-[#1F3A34] text-white hover:opacity-90"
                                  : "border-[#1F3A34]/25 text-[#1F3A34]"
                              }`}
                            >
                              {isUpdating ? "..." : "Approve"}
                            </button>

                            <button
                              type="button"
                              onClick={() => isPending && updateStatus(request._id, "rejected")}
                              disabled={!isPending || isUpdating}
                              className={`${PILL_BTN} border-red-200 text-red-600 hover:bg-red-600 hover:text-white`}
                            >
                              Reject
                            </button>

                            <a
                              href={`https://wa.me/${phone?.replace(/\D/g, "")}`}
                              target="_blank"
                              rel="noreferrer"
                              title="WhatsApp guest"
                              aria-label="WhatsApp guest"
                              aria-disabled={!phone}
                              className={`w-8 h-8 flex items-center justify-center rounded-full border transition ${FOCUS} ${
                                phone
                                  ? "border-[#1F3A34]/25 text-[#1F3A34] hover:bg-[#1F3A34] hover:text-white"
                                  : "border-[#1F3A34]/15 text-[#1F3A34]/30 pointer-events-none"
                              }`}
                            >
                              <svg width="14" height="14" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                              </svg>
                            </a>
                          </div>
                        </td>
                      </tr>

                      {isOpen && request.message && (
                        <tr className="bg-[#FAF5EC] border-b border-[#1F3A34]/15">
                          <td colSpan={7} className="px-5 py-5">
                            <p className="text-xs text-[#1F3A34]/70 mb-1">Message</p>
                            <p className="text-sm text-[#1F3A34] leading-relaxed whitespace-pre-wrap max-w-3xl">
                              {request.message}
                            </p>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination */}
      {!loading && totalPages > 1 && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-4">
          <p className="text-xs text-[#1F3A34]/70">
            Page <span className="font-semibold">{page}</span> of{" "}
            <span className="font-semibold">{totalPages}</span> — showing{" "}
            <span className="font-semibold text-[#B5532C]">{paginated.length}</span> of{" "}
            <span className="font-semibold">{filtered.length}</span> requests.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className={`px-5 py-2 rounded-full border border-[#1F3A34]/20 text-sm font-medium text-[#1F3A34] hover:bg-[#F0E6D3]/60 disabled:opacity-40 disabled:cursor-not-allowed transition ${FOCUS}`}
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className={`px-5 py-2 rounded-full border border-[#1F3A34]/20 text-sm font-medium text-[#1F3A34] hover:bg-[#F0E6D3]/60 disabled:opacity-40 disabled:cursor-not-allowed transition ${FOCUS}`}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
