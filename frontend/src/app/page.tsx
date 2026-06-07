"use client";

import { useEffect, useState } from "react";
import AuthForm from "../components/AuthForm";
import StudentDashboard from "../components/StudentDashboard";
import DomainAdminDashboard from "../components/DomainAdminDashboard";
import MasterAdminDashboard from "../components/MasterAdminDashboard";

interface UserState {
  token: string;
  username: string;
  role: string;
  domain?: string;
}

export default function Home() {
  const [user, setUser] = useState<UserState | null>(null);
  const [loading, setLoading] = useState(true);

  // Check if session token exists in localStorage on mount
  useEffect(() => {
    const checkSession = async () => {
      const storedToken = localStorage.getItem("session_token");
      if (!storedToken) {
        setLoading(false);
        return;
      }

      try {
        const res = await fetch("http://localhost:8080/api/auth/me", {
          headers: {
            Authorization: `Bearer ${storedToken}`,
          },
        });

        if (res.ok) {
          const data = await res.json();
          setUser({
            token: storedToken,
            username: data.username,
            role: data.role,
            domain: data.domain,
          });
        } else {
          // Token expired or invalid
          localStorage.removeItem("session_token");
        }
      } catch (err) {
        console.error("Failed to verify active session:", err);
      } finally {
        setLoading(false);
      }
    };

    checkSession();
  }, []);

  const handleLoginSuccess = (userData: UserState) => {
    setUser(userData);
  };

  const handleLogout = async () => {
    const storedToken = localStorage.getItem("session_token");
    if (storedToken) {
      try {
        await fetch("http://localhost:8080/api/auth/logout", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${storedToken}`,
          },
        });
      } catch (err) {
        console.error("Failed to call logout API:", err);
      }
    }
    localStorage.removeItem("session_token");
    setUser(null);
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50 text-gray-500 font-medium">
        Loading Student Portal...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      {/* Top Banner Header */}
      <header className="bg-slate-900 text-white shadow-sm border-b-2 border-blue-600">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-bold tracking-wider text-blue-400">SPO recruitment</span>
            <h1 className="text-xl font-bold">Verified Student Portal</h1>
          </div>

          {user && (
            <div className="flex items-center gap-4 text-sm">
              <div className="text-right">
                <span className="block font-bold text-gray-200">{user.username}</span>
                <span className="block text-xs text-gray-400 capitalize">
                  {user.role === "domain_admin" ? `Domain Admin (${user.domain})` : user.role}
                </span>
              </div>
              <button
                onClick={handleLogout}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 hover:text-red-300 border border-slate-700 text-gray-300 text-xs font-semibold rounded-sm transition duration-150"
              >
                Log Out
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Layout Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8">
        {!user ? (
          <div className="flex justify-center py-12">
            <AuthForm onLoginSuccess={handleLoginSuccess} />
          </div>
        ) : (
          <div className="space-y-6">
            {user.role === "student" && (
              <StudentDashboard token={user.token} username={user.username} />
            )}
            {user.role === "domain_admin" && (
              <DomainAdminDashboard token={user.token} domain={user.domain || ""} username={user.username} />
            )}
            {user.role === "master_admin" && (
              <MasterAdminDashboard token={user.token} />
            )}
          </div>
        )}
      </main>

      {/* Standard Footer */}
      <footer className="bg-slate-900 border-t border-slate-800 text-slate-400 py-6 text-center text-xs">
        <p>Students’ Placement Office, IIT Kanpur · Web Team Recruitment Task</p>
      </footer>
    </div>
  );
}
