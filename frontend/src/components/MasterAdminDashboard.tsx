"use client";

import { useEffect, useState } from "react";

interface User {
  id: number;
  username: string;
  role: string;
  domain?: string;
}

interface Achievement {
  id: number;
  student_id: number;
  title: string;
  domain: string;
  description: string;
  date: string;
  proof_link: string;
  status: string;
  remarks: string;
  reviewed_by?: number;
  reviewed_at?: string;
  created_at: string;
}

interface StudentData {
  user: User;
  achievements: Achievement[];
}

interface MasterAdminDashboardProps {
  token: string;
}

export default function MasterAdminDashboard({ token }: MasterAdminDashboardProps) {
  const [students, setStudents] = useState<StudentData[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [pdfLoadingUserId, setPdfLoadingUserId] = useState<number | null>(null);
  const [pdfError, setPdfError] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [typedUsername, setTypedUsername] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [adminDomain, setAdminDomain] = useState("GnS");
  const [adminError, setAdminError] = useState("");
  const [adminSuccess, setAdminSuccess] = useState("");
  const [adminLoading, setAdminLoading] = useState(false);

  // Review state
  const [activeRequest, setActiveRequest] = useState<{ id: number; title: string; student: string } | null>(null);
  const [remarks, setRemarks] = useState("");
  const [status, setStatus] = useState<"approved" | "rejected">("approved");
  const [reviewError, setReviewError] = useState("");
  const [reviewLoading, setReviewLoading] = useState(false);

  const fetchStudents = async () => {
    try {
      const res = await fetch("http://localhost:8080/api/achievements/all-students", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        setStudents(data || []);
      }
    } catch (err) {
      console.error("Error fetching students:", err);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await fetch("http://localhost:8080/api/achievements/users", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        setUsers(data || []);
        if (data && data.length > 0) {
          setSelectedUserId(data[0].id.toString());
        } else {
          setSelectedUserId("");
        }
      }
    } catch (err) {
      console.error("Error fetching users:", err);
    }
  };

  useEffect(() => {
    fetchStudents();
    fetchUsers();
  }, [token]);

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) {
      setAdminError("Please select a user to promote");
      return;
    }

    setAdminError("");
    setAdminSuccess("");
    setAdminLoading(true);

    try {
      const res = await fetch("http://localhost:8080/api/achievements/domain-admin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          user_id: Number(selectedUserId),
          domain: adminDomain,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to assign domain admin");
      }

      setAdminSuccess(`User promoted to Domain Admin for ${adminDomain} successfully!`);
      setTypedUsername("");
      setSelectedUserId("");
      
      // Refresh students directory and users list
      fetchStudents();
      fetchUsers();
    } catch (err: any) {
      setAdminError(err.message || "Failed to connect to backend");
    } finally {
      setAdminLoading(false);
    }
  };

  const handleRemoveAdmin = async (userId: number) => {
    if (!window.confirm("Are you sure you want to remove domain admin privileges from this user?")) {
      return;
    }

    try {
      const res = await fetch("http://localhost:8080/api/achievements/domain-admin/remove", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ user_id: userId }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to remove domain admin privileges");
      }

      setAdminSuccess(`Admin privileges removed successfully.`);
      fetchStudents();
      fetchUsers();
    } catch (err: any) {
      setAdminError(err.message || "Failed to connect to backend");
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRequest) return;

    setReviewError("");
    setReviewLoading(true);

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
        throw new Error(data.error || "Failed to review achievement");
      }

      setActiveRequest(null);
      setRemarks("");
      fetchStudents(); // Refresh data
    } catch (err: any) {
      setReviewError(err.message || "Failed to update review status");
    } finally {
      setReviewLoading(false);
    }
  };

  const handleGeneratePDF = async (studentId: number, username: string) => {
    setPdfLoadingUserId(studentId);
    setPdfError("");

    try {
      const res = await fetch(`http://localhost:8080/api/achievements/report/pdf?student_id=${studentId}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        let message = "Failed to generate PDF";
        try {
          const data = await res.json();
          message = data.error || message;
        } catch {
          // ignore parse error and use generic message
        }
        throw new Error(message);
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `achievements_${username}_${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setPdfError(err.message || "Failed to generate PDF");
    } finally {
      setPdfLoadingUserId(null);
    }
  };



  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        
        {/* Column 1: Promote to Domain Admin */}
        <div className="bg-white p-6 border border-gray-200 rounded-md shadow-sm h-[420px] overflow-y-auto">
          <h3 className="text-lg font-bold text-gray-800 mb-4 border-b pb-2">
            Promote to Domain Admin
          </h3>

          {adminError && (
            <div className="mb-4 p-3 bg-red-50 text-red-700 border border-red-200 rounded-sm text-sm">
              {adminError}
            </div>
          )}

          {adminSuccess && (
            <div className="mb-4 p-3 bg-green-50 text-green-700 border border-green-200 rounded-sm text-sm">
              {adminSuccess}
            </div>
          )}

          <form onSubmit={handleCreateAdmin} className="space-y-4">
            <div className="relative">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Select Existing User (Type to Search)
              </label>
              <input
                type="text"
                required
                value={typedUsername}
                onFocus={() => setShowSuggestions(true)}
                onChange={(e) => {
                  setTypedUsername(e.target.value);
                  setShowSuggestions(true);
                  // Find exact matching user
                  const match = users.find(
                    (u) => u.username.toLowerCase() === e.target.value.toLowerCase()
                  );
                  if (match) {
                    setSelectedUserId(match.id.toString());
                  } else {
                    setSelectedUserId("");
                  }
                }}
                placeholder="Search username..."
                className="w-full px-3 py-2 text-gray-900 bg-white border border-gray-300 rounded-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              
              {showSuggestions && typedUsername && (
                <ul className="absolute z-10 w-full bg-white border border-gray-300 rounded-sm mt-1 max-h-48 overflow-y-auto shadow-lg divide-y divide-gray-100">
                  {users
                    .filter((u) =>
                      u.username.toLowerCase().includes(typedUsername.toLowerCase())
                    )
                    .map((u) => (
                      <li
                        key={u.id}
                        onClick={() => {
                          setTypedUsername(u.username);
                          setSelectedUserId(u.id.toString());
                          setShowSuggestions(false);
                        }}
                        className="px-3 py-2 hover:bg-gray-100 cursor-pointer text-sm text-gray-800 flex justify-between"
                      >
                        <span className="font-semibold">{u.username}</span>
                      </li>
                    ))}
                  {users.filter((u) =>
                    u.username.toLowerCase().includes(typedUsername.toLowerCase())
                  ).length === 0 && (
                    <li className="px-3 py-2 text-xs text-gray-400 italic">No matching users found</li>
                  )}
                </ul>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Assigned Domain
              </label>
              <select
                value={adminDomain}
                onChange={(e) => setAdminDomain(e.target.value)}
                className="w-full px-3 py-2 text-gray-900 bg-white border border-gray-300 rounded-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="GnS">GnS (Games & Sports)</option>
                <option value="AnC">AnC (Academics & Career)</option>
                <option value="SnT">SnT (Science & Technology)</option>
                <option value="MnC">MnC (Media & Culture)</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={adminLoading || !selectedUserId}
              className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-sm transition disabled:bg-blue-400"
            >
              {adminLoading ? "Promoting..." : "Promote to Domain Admin"}
            </button>
          </form>
        </div>

        {/* Column 2: Active Domain Admins List */}
        <div className="bg-white p-6 border border-gray-200 rounded-md shadow-sm h-[420px] overflow-y-auto">
          <h3 className="text-lg font-bold text-gray-800 mb-4 border-b pb-2">
            Active Domain Admins
          </h3>
          {users.filter((u) => u.role === "domain_admin").length === 0 ? (
            <p className="text-xs text-gray-500 italic">No active domain admins assigned.</p>
          ) : (
            <ul className="space-y-2">
              {users
                .filter((u) => u.role === "domain_admin")
                .map((u) => (
                  <li key={u.id} className="flex justify-between items-center text-sm p-2 bg-gray-50 border border-gray-200 rounded-sm">
                    <div>
                      <span className="font-semibold text-gray-800">{u.username}</span>
                      <span className="block text-xs text-gray-500 font-mono">Domain: {u.domain}</span>
                    </div>
                    <button
                      onClick={() => handleRemoveAdmin(u.id)}
                      className="px-2 py-1 bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-semibold rounded-sm transition"
                    >
                      Remove
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </div>

        {/* Column 3: Master review action box */}
        <div className="bg-white p-6 border border-gray-200 rounded-md shadow-sm h-[420px] overflow-y-auto">
          <h3 className="text-lg font-bold text-gray-800 mb-4 border-b pb-2">
            Direct Overriding Verification
          </h3>

          {activeRequest ? (
            <form onSubmit={handleReviewSubmit} className="space-y-4">
              {reviewError && (
                <div className="p-3 bg-red-50 text-red-700 border border-red-200 rounded-sm text-sm">
                  {reviewError}
                </div>
              )}

              <div>
                <p className="text-xs text-gray-400 uppercase tracking-wider font-bold">Reviewing Request</p>
                <p className="text-sm font-bold text-gray-800 mt-1">{activeRequest.title}</p>
                <p className="text-xs text-gray-500 mt-0.5">Student: {activeRequest.student}</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Verification Decision
                </label>
                <div className="flex gap-4">
                  <label className="flex items-center text-sm font-medium text-gray-700 cursor-pointer">
                    <input
                      type="radio"
                      name="master_status"
                      value="approved"
                      checked={status === "approved"}
                      onChange={() => setStatus("approved")}
                      className="mr-2 h-4 w-4 text-blue-600"
                    />
                    Approve
                  </label>
                  <label className="flex items-center text-sm font-medium text-gray-700 cursor-pointer">
                    <input
                      type="radio"
                      name="master_status"
                      value="rejected"
                      checked={status === "rejected"}
                      onChange={() => setStatus("rejected")}
                      className="mr-2 h-4 w-4 text-blue-600"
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
                  placeholder="Provide review feedback (mandatory for rejection)..."
                  rows={3}
                  className="w-full px-3 py-2 text-gray-900 bg-white border border-gray-300 rounded-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={reviewLoading}
                  className={`flex-1 py-2 text-white font-medium rounded-sm transition ${
                    status === "approved"
                      ? "bg-green-600 hover:bg-green-700 disabled:bg-green-400"
                      : "bg-red-600 hover:bg-red-700 disabled:bg-red-400"
                  }`}
                >
                  {reviewLoading ? "Saving..." : "Verify Record"}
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
              Select any request from the students table below to override or review directly.
            </p>
          )}
        </div>
      </div>

      {/* Students & Achievements Directory */}
      <div className="bg-white p-6 border border-gray-200 rounded-md shadow-sm">
        <h3 className="text-lg font-bold text-gray-800 mb-4 border-b pb-2">
          Students Directory & Submission Logs
        </h3>

        {pdfError && (
          <div className="mb-4 p-3 bg-red-50 text-red-700 border border-red-200 rounded-sm text-sm">
            {pdfError}
          </div>
        )}

        {students.length === 0 ? (
          <p className="text-sm text-gray-500 py-4 text-center">No students registered in the system.</p>
        ) : (
          <div className="space-y-6">
            {students.map((student) => (
              <div key={student.user.id} className="border border-gray-200 rounded-md overflow-hidden">
                {/* Student header bar */}
                <div className="bg-gray-50 px-4 py-3 border-b border-gray-200 flex justify-between items-center flex-wrap gap-2">
                  <div>
                    <span className="text-xs text-gray-400 uppercase font-bold">User Account ({student.user.role}{student.user.domain ? ` - ${student.user.domain}` : ""})</span>
                    <h4 className="text-base font-bold text-gray-800">{student.user.username}</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleGeneratePDF(student.user.id, student.user.username)}
                    disabled={pdfLoadingUserId === student.user.id}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-sm transition disabled:bg-indigo-400"
                  >
                    {pdfLoadingUserId === student.user.id ? "Generating..." : "Generate PDF"}
                  </button>

                </div>

                {/* Achievements list */}
                <div className="p-4">
                  {student.achievements.length === 0 ? (
                    <p className="text-xs text-gray-500 italic">No verification requests submitted by this student.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs text-gray-700">
                        <thead>
                          <tr className="border-b text-gray-500 font-semibold bg-gray-50/50">
                            <th className="py-2 px-3">Date</th>
                            <th className="py-2 px-3">Title</th>
                            <th className="py-2 px-3">Domain</th>
                            <th className="py-2 px-3">Description</th>
                            <th className="py-2 px-3">Proof</th>
                            <th className="py-2 px-3">Status</th>
                            <th className="py-2 px-3">Remarks</th>
                            <th className="py-2 px-3 text-right">Direct Review</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {student.achievements.map((ach) => (
                            <tr key={ach.id} className="hover:bg-gray-50/20">
                              <td className="py-2.5 px-3 whitespace-nowrap">{ach.date}</td>
                              <td className="py-2.5 px-3 font-semibold text-gray-800">{ach.title}</td>
                              <td className="py-2.5 px-3 font-mono">{ach.domain}</td>
                              <td className="py-2.5 px-3 text-gray-500 max-w-xs truncate" title={ach.description}>
                                {ach.description}
                              </td>
                              <td className="py-2.5 px-3">
                                <a
                                  href={ach.proof_link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-blue-600 hover:underline"
                                >
                                  Proof ↗
                                </a>
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                                    ach.status === "approved"
                                      ? "bg-green-100 text-green-800"
                                      : ach.status === "rejected"
                                      ? "bg-red-100 text-red-800"
                                      : "bg-yellow-100 text-yellow-800"
                                  }`}
                                >
                                  {ach.status}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-gray-500 max-w-xs truncate" title={ach.remarks}>
                                {ach.remarks || "-"}
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <button
                                  onClick={() => {
                                    setActiveRequest({
                                      id: ach.id,
                                      title: ach.title,
                                      student: student.user.username,
                                    });
                                    setRemarks(ach.remarks || "");
                                    setStatus(ach.status === "rejected" ? "rejected" : "approved");
                                  }}
                                  className="px-2 py-0.5 bg-gray-100 border hover:bg-gray-200 rounded-sm text-[10px] font-medium"
                                >
                                  Override
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
