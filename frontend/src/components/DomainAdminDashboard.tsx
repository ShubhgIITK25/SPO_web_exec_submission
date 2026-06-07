"use client";

import { useEffect, useState } from "react";
import StudentDashboard from "./StudentDashboard";

interface User {
  id: number;
  username: string;
}

interface Achievement {
  id: number;
  student_id: number;
  student?: User;
  title: string;
  domain: string;
  description: string;
  date: string;
  proof_link: string;
  status: string;
  remarks: string;
  created_at: string;
}

interface DomainAdminDashboardProps {
  token: string;
  domain: string;
  username: string;
}

export default function DomainAdminDashboard({ token, domain, username }: DomainAdminDashboardProps) {
  const [requests, setRequests] = useState<Achievement[]>([]);
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [activeRequest, setActiveRequest] = useState<Achievement | null>(null);
  const [remarks, setRemarks] = useState("");
  const [status, setStatus] = useState<"approved" | "rejected">("approved");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"review" | "my_achievements">("review");

  const fetchRequests = async () => {
    try {
      const res = await fetch("http://localhost:8080/api/achievements/domain", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        setRequests(data || []);
      }
    } catch (err) {
      console.error("Error fetching requests:", err);
    }
  };

  useEffect(() => {
    if (activeTab === "review") {
      fetchRequests();
    }
  }, [token, activeTab]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRequest) return;

    setError("");
    setLoading(true);

    try {
      const res = await fetch(`http://localhost:8080/api/achievements/verify?id=${activeRequest.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status, remarks }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to submit verification review");
      }

      setActiveRequest(null);
      setRemarks("");
      fetchRequests(); // Refresh
    } catch (err: any) {
      setError(err.message || "Failed to update status");
    } finally {
      setLoading(false);
    }
  };

  const filteredRequests = requests.filter((r) => {
    if (filter === "all") return true;
    return r.status === filter;
  });

  return (
    <div className="space-y-6">
      {/* Tab Switcher */}
      <div className="flex border-b border-gray-200">
        <button
          onClick={() => setActiveTab("review")}
          className={`py-2 px-4 font-bold text-sm border-b-2 transition ${
            activeTab === "review"
              ? "border-blue-600 text-blue-600 bg-white"
              : "border-transparent text-gray-500 hover:text-gray-800"
          }`}
        >
          Review Requests
        </button>
        <button
          onClick={() => setActiveTab("my_achievements")}
          className={`py-2 px-4 font-bold text-sm border-b-2 transition ${
            activeTab === "my_achievements"
              ? "border-blue-600 text-blue-600 bg-white"
              : "border-transparent text-gray-500 hover:text-gray-800"
          }`}
        >
          My Personal Achievements
        </button>
      </div>

      {activeTab === "review" ? (
        <div className="space-y-6">
          {/* Header Info */}
          <div className="bg-white p-4 border border-gray-200 rounded-md shadow-sm flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-gray-800 font-sans">Domain Manager Panel</h2>
              <p className="text-sm text-gray-500">
                You are managing requests for domain: <span className="font-bold text-blue-600 font-mono">{domain}</span>
              </p>
            </div>
            
            {/* Filters */}
            <div className="flex gap-1.5 bg-gray-100 p-1 rounded-sm text-sm">
              {(["all", "pending", "approved", "rejected"] as const).map((opt) => (
                <button
                  key={opt}
                  onClick={() => setFilter(opt)}
                  className={`px-3 py-1 rounded-sm font-medium capitalize transition-colors ${
                    filter === opt
                      ? "bg-white text-gray-800 shadow-sm"
                      : "text-gray-500 hover:text-gray-800"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          {/* Main Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Requests Table List */}
            <div className="lg:col-span-2 bg-white p-6 border border-gray-200 rounded-md shadow-sm">
              <h3 className="text-lg font-bold text-gray-800 mb-4 border-b pb-2">
                Verification Requests ({filteredRequests.length})
              </h3>

              {filteredRequests.length === 0 ? (
                <p className="text-gray-500 text-sm py-8 text-center">No requests matching this filter.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm text-gray-700">
                    <thead>
                      <tr className="border-b bg-gray-50 text-gray-600 font-medium">
                        <th className="py-2.5 px-3">Student</th>
                        <th className="py-2.5 px-3">Title</th>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Proof</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredRequests.map((req) => (
                        <tr key={req.id} className="hover:bg-gray-50/50">
                          <td className="py-3 px-3 font-medium text-gray-900">
                            {req.student?.username || `ID: ${req.student_id}`}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold text-gray-800">{req.title}</div>
                            <div className="text-xs text-gray-500 line-clamp-1 max-w-xs">{req.description}</div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">{req.date}</td>
                          <td className="py-3 px-3">
                            <a
                              href={req.proof_link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:underline"
                            >
                              Proof ↗
                            </a>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`text-xs font-bold px-2 py-0.5 rounded ${
                                req.status === "approved"
                                  ? "bg-green-100 text-green-800"
                                  : req.status === "rejected"
                                  ? "bg-red-100 text-red-800"
                                  : "bg-yellow-100 text-yellow-800"
                              }`}
                            >
                              {req.status}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right">
                            <button
                              onClick={() => {
                                setActiveRequest(req);
                                setRemarks(req.remarks || "");
                                setStatus((req.status === "rejected" ? "rejected" : "approved"));
                              }}
                              className="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 border border-gray-300 text-gray-700 text-xs rounded-sm transition font-medium"
                            >
                              Review
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Verification / Review Form */}
            <div className="bg-white p-6 border border-gray-200 rounded-md shadow-sm">
              <h3 className="text-lg font-bold text-gray-800 mb-4 border-b pb-2">
                Verification Review Action
              </h3>

              {activeRequest ? (
                <form onSubmit={handleVerify} className="space-y-4">
                  {error && (
                    <div className="p-3 bg-red-50 text-red-700 border border-red-200 rounded-sm text-sm">
                      {error}
                    </div>
                  )}

                  <div>
                    <p className="text-xs text-gray-400 uppercase tracking-wider font-bold">Selected Request</p>
                    <p className="text-sm font-semibold text-gray-800 mt-1">{activeRequest.title}</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Submitted by: {activeRequest.student?.username || `ID: ${activeRequest.student_id}`}
                    </p>
                    <p className="text-xs text-gray-500 mt-1 font-medium bg-gray-50 p-2 border rounded-sm max-h-24 overflow-y-auto">
                      {activeRequest.description}
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Verification Decision
                    </label>
                    <div className="flex gap-4">
                      <label className="flex items-center text-sm font-medium text-gray-700 cursor-pointer">
                        <input
                          type="radio"
                          name="status"
                          value="approved"
                          checked={status === "approved"}
                          onChange={() => setStatus("approved")}
                          className="mr-2 h-4 w-4 text-blue-600 border-gray-300"
                        />
                        Approve
                      </label>
                      <label className="flex items-center text-sm font-medium text-gray-700 cursor-pointer">
                        <input
                          type="radio"
                          name="status"
                          value="rejected"
                          checked={status === "rejected"}
                          onChange={() => setStatus("rejected")}
                          className="mr-2 h-4 w-4 text-blue-600 border-gray-300"
                        />
                        Reject
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Remarks / Review Comments
                    </label>
                    <textarea
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="Provide feedback on the certificate verification..."
                      rows={4}
                      className="w-full px-3 py-2 text-gray-900 bg-white border border-gray-300 rounded-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={loading}
                      className={`flex-1 py-2 text-white font-medium rounded-sm transition ${
                        status === "approved"
                          ? "bg-green-600 hover:bg-green-700 disabled:bg-green-400"
                          : "bg-red-600 hover:bg-red-700 disabled:bg-red-400"
                      }`}
                    >
                      {loading ? "Saving..." : "Submit Review"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveRequest(null)}
                      className="px-3 py-2 border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-sm text-sm"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <p className="text-gray-500 text-sm py-12 text-center italic">
                  Select a verification request from the table list to review and verify.
                </p>
              )}
            </div>

          </div>
        </div>
      ) : (
        <StudentDashboard token={token} username={username} />
      )}
    </div>
  );
}
