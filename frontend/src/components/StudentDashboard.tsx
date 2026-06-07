"use client";

import { useEffect, useState } from "react";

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
  created_at: string;
}

interface StudentDashboardProps {
  token: string;
  username: string;
}

export default function StudentDashboard({ token, username }: StudentDashboardProps) {
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [title, setTitle] = useState("");
  const [domain, setDomain] = useState("GnS");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState("");
  const [proofLink, setProofLink] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const fetchAchievements = async () => {
    try {
      const res = await fetch("http://localhost:8080/api/achievements/student", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        setAchievements(data || []);
      }
    } catch (err) {
      console.error("Error fetching achievements:", err);
    }
  };

  useEffect(() => {
    fetchAchievements();
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    const payload = {
      title,
      domain,
      description,
      date,
      proof_link: proofLink,
    };

    try {
      const res = await fetch("http://localhost:8080/api/achievements", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to submit achievement");
      }

      setSuccess("Verification request submitted successfully!");
      setTitle("");
      setDescription("");
      setDate("");
      setProofLink("");
      fetchAchievements(); // Refresh list
    } catch (err: any) {
      setError(err.message || "Failed to submit request");
    } finally {
      setLoading(false);
    }
  };

  const approvedAchievements = achievements.filter((a) => a.status === "approved");

  return (
    <div className="space-y-8">
      {/* Upper Grid: Submit Form & Verified Student Card */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        
        {/* Submit verification request */}
        <div className="bg-white p-6 border border-gray-200 rounded-md shadow-sm">
          <h3 className="text-lg font-bold text-gray-800 mb-4 border-b pb-2">
            Submit Verification Request
          </h3>

          {error && (
            <div className="mb-4 p-3 bg-red-50 text-red-700 border border-red-200 rounded-sm text-sm">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-4 p-3 bg-green-50 text-green-700 border border-green-200 rounded-sm text-sm">
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Achievement Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Winner of Inter-IIT Football Fest"
                className="w-full px-3 py-2 text-gray-900 bg-white border border-gray-300 rounded-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Domain
                </label>
                <select
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  className="w-full px-3 py-2 text-gray-900 bg-white border border-gray-300 rounded-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="GnS">GnS (Games & Sports)</option>
                  <option value="AnC">AnC (Arts & Culture)</option>
                  <option value="SnT">SnT (Science & Technology)</option>
                  <option value="MnC">MnC (Media & Culture)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Date Achieved
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 text-gray-900 bg-white border border-gray-300 rounded-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description
              </label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your role and contribution..."
                className="w-full px-3 py-2 text-gray-900 bg-white border border-gray-300 rounded-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Proof Link (Google Drive, Certificate URL, etc.)
              </label>
              <input
                type="url"
                required
                value={proofLink}
                onChange={(e) => setProofLink(e.target.value)}
                placeholder="https://example.com/certificate.pdf"
                className="w-full px-3 py-2 text-gray-900 bg-white border border-gray-300 rounded-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-sm transition duration-150 disabled:bg-blue-400"
            >
              {loading ? "Submitting..." : "Submit Request"}
            </button>
          </form>
        </div>

        {/* Verified Student Card */}
        <div className="bg-gray-50 p-6 border border-gray-200 rounded-md shadow-sm flex flex-col">
          <h3 className="text-lg font-bold text-gray-800 mb-4 border-b pb-2">
            Verified Student Card
          </h3>
          
          <div className="flex-1 bg-white border border-gray-300 rounded-md p-5 flex flex-col justify-between shadow-sm relative overflow-hidden">
            {/* Stamp/Watermark */}
            <div className="absolute right-4 top-4 border-2 border-green-500 text-green-500 text-[10px] font-bold tracking-widest px-2 py-0.5 rounded rotate-12 select-none uppercase">
              SPO VERIFIED
            </div>

            <div>
              <div className="border-b pb-3 mb-4">
                <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">Student Profile</p>
                <h4 className="text-xl font-bold text-gray-800">{username}</h4>
                <p className="text-xs text-gray-500 mt-0.5">Role: Student</p>
              </div>

              <div>
                <p className="text-xs text-gray-400 font-bold uppercase tracking-wider mb-2">Verified Achievements</p>
                {approvedAchievements.length === 0 ? (
                  <p className="text-sm text-gray-500 italic">No verified achievements yet. Approved records will appear here.</p>
                ) : (
                  <ul className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {approvedAchievements.map((ach) => (
                      <li key={ach.id} className="border-l-2 border-green-500 pl-2 py-0.5">
                        <div className="flex justify-between items-baseline">
                          <span className="text-sm font-semibold text-gray-800">{ach.title}</span>
                          <span className="text-[10px] bg-blue-50 text-blue-800 font-bold px-1.5 py-0.25 rounded">
                            {ach.domain}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 line-clamp-1">{ach.description}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="border-t pt-3 mt-4 text-[10px] text-gray-400 text-center uppercase tracking-wider">
              Students' Placement Office · IIT Kanpur
            </div>
          </div>
        </div>

      </div>

      {/* History of submissions */}
      <div className="bg-white p-6 border border-gray-200 rounded-md shadow-sm">
        <h3 className="text-lg font-bold text-gray-800 mb-4 border-b pb-2">
          Your Submission History ({achievements.length})
        </h3>

        {achievements.length === 0 ? (
          <p className="text-gray-500 text-sm py-4 text-center">No submissions found. Start by submitting a request above.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm text-gray-700">
              <thead>
                <tr className="border-b bg-gray-50 text-gray-600 font-medium">
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Title</th>
                  <th className="py-2.5 px-3">Domain</th>
                  <th className="py-2.5 px-3">Description</th>
                  <th className="py-2.5 px-3">Proof</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {achievements.map((ach) => (
                  <tr key={ach.id} className="hover:bg-gray-50/50">
                    <td className="py-3 px-3 whitespace-nowrap">{ach.date}</td>
                    <td className="py-3 px-3 font-semibold">{ach.title}</td>
                    <td className="py-3 px-3">
                      <span className="bg-gray-100 text-gray-700 text-xs px-2 py-0.5 rounded font-mono">
                        {ach.domain}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-gray-500 max-w-xs truncate" title={ach.description}>
                      {ach.description}
                    </td>
                    <td className="py-3 px-3">
                      <a
                        href={ach.proof_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline inline-flex items-center"
                      >
                        Link ↗
                      </a>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded ${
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
                    <td className="py-3 px-3 text-gray-500 italic max-w-xs truncate" title={ach.remarks}>
                      {ach.remarks || "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
