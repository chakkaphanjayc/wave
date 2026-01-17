"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2025-12-25
///   Redesigned: 2025-12-27 - Glassmorphism & Ocean Wave Theme
///-----------------------------------------------------------------
import { useState } from "react";
import { toast } from "sonner";

interface TestResult {
  name: string;
  status: "pending" | "success" | "error";
  message: string;
  duration?: number;
}

export default function SystemTestPage() {
  const [results, setResults] = useState<TestResult[]>([]);
  const [running, setRunning] = useState(false);
  const [realtimeStatus, setRealtimeStatus] = useState<"disconnected" | "connected" | "error">("disconnected");
  const [realtimeEvents, setRealtimeEvents] = useState<{ type: string; data: unknown; time: Date }[]>([]);

  const runQuickAction = async (action: string, successMessage: string) => {
    try {
      const response = await fetch("/api/admin/test/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Action failed");
      toast.success(successMessage);
    } catch (err) {
      toast.error(String(err));
    }
  };

  const runAllTests = async () => {
    setRunning(true);
    setResults([]);
    setRealtimeEvents([]);
    try {
      const response = await fetch("/api/admin/test/run", { method: "POST" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to run tests");

      setResults(payload.results || []);
      setRealtimeStatus("disconnected");
      toast.success("All tests completed!");
    } catch (err) {
      toast.error("Failed to run tests: " + String(err));
    } finally {
      setRunning(false);
    }
  };

  const statusIcon = (status: TestResult["status"]) => {
    switch (status) {
      case "pending":
        return (
          <div className="w-5 h-5 rounded-full border-2 border-cyan-500 border-t-transparent animate-spin" />
        );
      case "success":
        return (
          <svg className="w-5 h-5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
      case "error":
        return (
          <svg className="w-5 h-5 text-rose-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-ocean-foam via-surface-ocean to-wave-mint p-4 sm:p-6 lg:p-8">
      {/* Ocean Wave Background Pattern */}
      <div className="fixed inset-0 opacity-[0.03] pointer-events-none">
        <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <pattern id="wave" x="0" y="0" width="100" height="100" patternUnits="userSpaceOnUse">
            <path d="M0 50 Q 25 30, 50 50 T 100 50" fill="none" stroke="currentColor" strokeWidth="1" className="text-ocean-primary" />
            <path d="M0 60 Q 25 40, 50 60 T 100 60" fill="none" stroke="currentColor" strokeWidth="1" className="text-ocean-deep" />
          </pattern>
          <rect width="100%" height="100%" fill="url(#wave)" />
        </svg>
      </div>

      <div className="relative max-w-7xl mx-auto">
        {/* Header Section with Glassmorphism */}
        <header className="mb-6 sm:mb-8">
          <div className="glass-card backdrop-blur-xl bg-white/40 rounded-2xl sm:rounded-3xl p-6 sm:p-8 border border-white/60 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold bg-gradient-to-r from-ocean-primary via-ocean-deep to-wave-teal bg-clip-text text-transparent">
                  System Test Panel
                </h1>
                <p className="text-text-secondary mt-2 text-sm sm:text-base">
                  Test database connection, CRUD operations, and realtime monitoring
                </p>
              </div>
              <button
                onClick={runAllTests}
                disabled={running}
                className="px-6 py-3 bg-gradient-to-r from-ocean-primary to-ocean-light text-white rounded-xl sm:rounded-2xl 
                         font-semibold shadow-lg hover:shadow-xl hover:scale-105 transition-all duration-300
                         disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100
                         flex items-center justify-center gap-2 whitespace-nowrap"
              >
                {running ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Running...</span>
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>Run All Tests</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Main Grid Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Test Results Panel */}
          <div className="glass-card backdrop-blur-xl bg-white/40 rounded-2xl sm:rounded-3xl p-5 sm:p-6 lg:p-8 border border-white/60 shadow-xl">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-gradient-to-br from-cyan-500 to-blue-500 rounded-xl">
                <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-cyan-700 to-blue-700 bg-clip-text text-transparent">
                Test Results
              </h2>
            </div>

            <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-cyan-300 scrollbar-track-transparent">
              {results.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 sm:py-16 text-center">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br from-cyan-400/20 to-blue-400/20 rounded-full flex items-center justify-center mb-4">
                    <svg className="w-8 h-8 sm:w-10 sm:h-10 text-cyan-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </div>
                  <p className="text-cyan-600/70 text-sm sm:text-base">Click &quot;Run All Tests&quot; to start testing</p>
                </div>
              ) : (
                results.map((result, idx) => (
                  <div
                    key={result.name}
                    className={`glass-card backdrop-blur-md p-4 sm:p-5 rounded-xl sm:rounded-2xl border transition-all duration-300 hover:scale-[1.02] ${
                      result.status === "success"
                        ? "bg-emerald-50/50 border-emerald-200/60 shadow-emerald-100/50"
                        : result.status === "error"
                        ? "bg-rose-50/50 border-rose-200/60 shadow-rose-100/50"
                        : "bg-cyan-50/50 border-cyan-200/60 shadow-cyan-100/50"
                    } shadow-lg`}
                    style={{ animationDelay: `${idx * 50}ms` }}
                  >
                    <div className="flex items-start sm:items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div className="flex-shrink-0">{statusIcon(result.status)}</div>
                        <span className="font-semibold text-gray-800 text-sm sm:text-base break-words">
                          {result.name}
                        </span>
                      </div>
                      {result.duration && (
                        <span className="px-3 py-1 bg-white/60 backdrop-blur-sm rounded-full text-xs sm:text-sm font-medium text-cyan-700 shadow-sm flex-shrink-0">
                          {result.duration}ms
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-gray-600 mt-2 ml-8 break-words">{result.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Realtime Monitor Panel */}
          <div className="glass-card backdrop-blur-xl bg-white/40 rounded-2xl sm:rounded-3xl p-5 sm:p-6 lg:p-8 border border-white/60 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-gradient-to-br from-teal-500 to-cyan-500 rounded-xl">
                  <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-teal-700 to-cyan-700 bg-clip-text text-transparent">
                  Realtime Monitor
                </h2>
              </div>
              <span
                className={`px-4 py-2 text-xs sm:text-sm rounded-full font-semibold shadow-lg backdrop-blur-sm flex items-center gap-2 w-fit ${
                  realtimeStatus === "connected"
                    ? "bg-emerald-500/20 text-emerald-700 border border-emerald-300"
                    : realtimeStatus === "error"
                    ? "bg-rose-500/20 text-rose-700 border border-rose-300"
                    : "bg-gray-500/20 text-gray-700 border border-gray-300"
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${
                  realtimeStatus === "connected" ? "bg-emerald-500 animate-pulse" : 
                  realtimeStatus === "error" ? "bg-rose-500" : "bg-gray-500"
                }`} />
                {realtimeStatus === "connected" ? "Connected" : realtimeStatus === "error" ? "Error" : "Disconnected"}
              </span>
            </div>

            <div className="mb-4 p-3 bg-cyan-50/50 backdrop-blur-sm rounded-xl border border-cyan-200/60">
              <p className="text-xs sm:text-sm text-cyan-700">
                Listening for changes on <code className="px-2 py-1 bg-white/60 rounded font-mono text-cyan-800">orders</code> table
              </p>
            </div>

            <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-teal-300 scrollbar-track-transparent">
              {realtimeEvents.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 sm:py-16 text-center">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br from-teal-400/20 to-cyan-400/20 rounded-full flex items-center justify-center mb-4 animate-pulse">
                    <svg className="w-8 h-8 sm:w-10 sm:h-10 text-teal-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                    </svg>
                  </div>
                  <p className="text-teal-600/70 text-sm sm:text-base">No events yet. Try creating or updating an order.</p>
                </div>
              ) : (
                realtimeEvents.map((event, idx) => (
                  <div
                    key={idx}
                    className="glass-card backdrop-blur-md bg-white/50 p-4 rounded-xl sm:rounded-2xl border border-white/60 shadow-lg hover:shadow-xl transition-all duration-300"
                  >
                    <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                      <span
                        className={`px-3 py-1 text-xs font-bold rounded-lg shadow-md ${
                          event.type === "INSERT"
                            ? "bg-gradient-to-r from-emerald-500 to-green-500 text-white"
                            : event.type === "UPDATE"
                            ? "bg-gradient-to-r from-blue-500 to-cyan-500 text-white"
                            : "bg-gradient-to-r from-rose-500 to-red-500 text-white"
                        }`}
                      >
                        {event.type}
                      </span>
                      <span className="text-xs text-cyan-600 font-medium bg-white/60 px-3 py-1 rounded-lg">
                        {event.time.toLocaleTimeString()}
                      </span>
                    </div>
                    <pre className="text-xs text-gray-700 overflow-x-auto bg-white/60 backdrop-blur-sm p-3 rounded-lg scrollbar-thin scrollbar-thumb-cyan-300 scrollbar-track-transparent">
                      {JSON.stringify(event.data, null, 2)}
                    </pre>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Quick Actions Section */}
        <div className="mt-6 glass-card backdrop-blur-xl bg-white/40 rounded-2xl sm:rounded-3xl p-5 sm:p-6 lg:p-8 border border-white/60 shadow-xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-gradient-to-br from-blue-500 to-teal-500 rounded-xl">
              <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-blue-700 to-teal-700 bg-clip-text text-transparent">
              Quick Actions
            </h2>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <QuickActionButton
              label="Create Test Store"
              icon={
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              }
              onClick={() => runQuickAction("store.create", "Test store created!")}
            />
            <QuickActionButton
              label="Create Test Category"
              icon={
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                </svg>
              }
              onClick={() => runQuickAction("category.create", "Test category created!")}
            />
            <QuickActionButton
              label="Create Test Product"
              icon={
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
              }
              onClick={() => runQuickAction("product.create", "Test product created!")}
            />
            <QuickActionButton
              label="Create Test Order"
              icon={
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                </svg>
              }
              onClick={() => runQuickAction("order.create", "Test order created!")}
            />
          </div>
        </div>
      </div>
    </main>
  );
}

function QuickActionButton({ 
  label, 
  icon, 
  onClick 
}: { 
  label: string; 
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="glass-card backdrop-blur-md bg-white/50 p-4 sm:p-6 rounded-xl sm:rounded-2xl border border-white/60 
                 hover:bg-white/70 hover:scale-105 hover:shadow-2xl transition-all duration-300 
                 flex flex-col items-center gap-3 text-center group shadow-lg"
    >
      <div className="p-3 bg-gradient-to-br from-cyan-500 to-blue-500 rounded-xl group-hover:scale-110 transition-transform duration-300 text-white shadow-lg">
        {icon}
      </div>
      <span className="font-semibold text-gray-800 text-sm sm:text-base">{label}</span>
    </button>
  );
}
