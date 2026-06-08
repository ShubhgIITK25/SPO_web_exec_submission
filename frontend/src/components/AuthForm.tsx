"use client";

import { useState } from "react";

interface AuthFormProps {
  onLoginSuccess: (userData: {
    token: string;
    username: string;
    role: string;
    domain?: string;
  }) => void;
}

export default function AuthForm({ onLoginSuccess }: AuthFormProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    const endpoint = isLogin ? "/api/auth/login" : "/api/auth/signup";
    const payload = { username, password };

    try {
      // Direct call to Go backend (running on port 8080)
      const res = await fetch(`http://localhost:8080${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Something went wrong");
      }

      if (isLogin) {
        // Save token to localStorage for simplicity
        localStorage.setItem("session_token", data.token);
        // Clear fields on success
        setUsername("");
        setPassword("");
        onLoginSuccess({
          token: data.token,
          username: data.username,
          role: data.role,
          domain: data.domain,
        });
      } else {
        setMessage("Sign up successful! Please log in.");
        setIsLogin(true);
        setUsername("");
        setPassword("");
      }
    } catch (err: any) {
      setError(err.message || "Failed to connect to backend");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md p-6 bg-white border border-gray-200 rounded-md shadow-sm">
      <h2 className="text-2xl font-bold text-gray-800 text-center mb-6">
        {isLogin ? "Log In" : "Sign Up"}
      </h2>

      {error && (
        <div className="mb-4 p-3 bg-red-50 text-red-700 border border-red-200 rounded-sm text-sm">
          {error}
        </div>
      )}

      {message && (
        <div className="mb-4 p-3 bg-green-50 text-green-700 border border-green-200 rounded-sm text-sm">
          {message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Username
          </label>
          <input
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full px-3 py-2 text-gray-900 bg-white border border-gray-300 rounded-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
            placeholder="Enter username"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Password
          </label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3 py-2 text-gray-900 bg-white border border-gray-300 rounded-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
            placeholder="Enter password"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-sm transition duration-150 disabled:bg-blue-400"
        >
          {loading ? "Processing..." : isLogin ? "Log In" : "Sign Up"}
        </button>
      </form>

      <div className="mt-4 text-center">
        <button
          onClick={() => {
            setIsLogin(!isLogin);
            setError("");
            setMessage("");
            setUsername("");
            setPassword("");
          }}
          className="text-sm text-blue-600 hover:underline focus:outline-none"
        >
          {isLogin
            ? "Don't have an account? Sign up here"
            : "Already have an account? Log in here"}
        </button>
      </div>

      <div className="mt-6 border-t border-gray-100 pt-4 text-xs text-gray-500">
        <p className="font-semibold mb-1">Preseeded Test Accounts:</p>
        <ul className="space-y-0.5">
          <li>• Student 1: <code className="bg-gray-100 px-1 font-mono text-gray-800">student1</code> / <code className="bg-gray-100 px-1 font-mono text-gray-800">password</code></li>
          <li>• Student 1: <code className="bg-gray-100 px-1 font-mono text-gray-800">student2</code> / <code className="bg-gray-100 px-1 font-mono text-gray-800">password</code></li>
          <li>• GnS Admin: <code className="bg-gray-100 px-1 font-mono text-gray-800">DOMAIN_admin</code> / <code className="bg-gray-100 px-1 font-mono text-gray-800">password</code></li>
          <li>• Master Admin: <code className="bg-gray-100 px-1 font-mono text-gray-800">master_admin</code> / <code className="bg-gray-100 px-1 font-mono text-gray-800">password</code></li>
        </ul>
      </div>
    </div>
  );
}
