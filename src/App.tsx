/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, FormEvent, useMemo } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Compass,
  MapPin,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Smartphone,
  Ticket,
  TrendingUp,
  Users,
  Utensils,
  Wifi,
  X,
  ShieldAlert,
  Volume2,
  Bus,
  Navigation,
  Sparkles,
  ChevronDown,
  ChevronUp,
  AlertCircle
} from "lucide-react";
import { StadiumState, ChatMessage, GateStatus, ConcessionQueue, TransitStatus, StaffAlert } from "./types";

export function getFallbackStadiumData(): StadiumState {
  return {
    stadiumName: "Estadio Azteca (CDMX)",
    match: "Mexico vs Germany (FIFA World Cup 2026™)",
    attendance: 76500,
    capacity: 80000,
    timeToKickoff: "01:14:59",
    gates: [
      { id: "g1", name: "Gate A (North)", congestion: 82, throughput: 110, status: "BACKED_UP" },
      { id: "g2", name: "Gate B (East)", congestion: 45, throughput: 235, status: "NORMAL" },
      { id: "g3", name: "Gate C (South)", congestion: 91, throughput: 95, status: "BACKED_UP" },
      { id: "g4", name: "Gate D (West)", congestion: 38, throughput: 190, status: "NORMAL" }
    ],
    concessions: [
      { id: "c1", name: "Taco Fiesta (Sec 112)", waitTime: 4, status: "CLEAR", popularItem: "Al Pastor Street Tacos" },
      { id: "c2", name: "Rio Carnes Churrasco (Sec 220)", waitTime: 28, status: "VERY_BUSY", popularItem: "Picanha Skewers" },
      { id: "c3", name: "Azteca Brews (Sec 104)", waitTime: 12, status: "MODERATE", popularItem: "Chamber Michelada" },
      { id: "c4", name: "World Burger Hub (Sec 135)", waitTime: 18, status: "BUSY", popularItem: "Jalapeño Popper Burger" }
    ],
    transit: [
      { id: "t1", name: "Metro Line 1 (Azteca Station)", waitTime: 3, status: "NORMAL", description: "Trains running every 3 mins" },
      { id: "t2", name: "Shuttle Bus Hub North", waitTime: 22, status: "HEAVY", description: "High wait time due to vehicle lag" },
      { id: "t3", name: "Taxi Stand (Gate D)", waitTime: 8, status: "NORMAL", description: "Standard fare rates active" },
      { id: "t4", name: "FIFA Fan Walk Express Way", waitTime: 0, status: "NORMAL", description: "Clear path for walking fans" }
    ],
    alerts: [
      {
        id: "alt-1",
        level: "warning",
        source: "Manual",
        message: "Escalator in Section 202 is stopped. Repair crew is on site.",
        timestamp: new Date().toISOString(),
        resolved: false,
        sector: "Section 202"
      }
    ]
  };
}

export default function App() {
  // --- STATE ---
  const [stadiumData, setStadiumData] = useState<StadiumState | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [pollingActive, setPollingActive] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Chat Agent Configuration
  const [currentAgent, setCurrentAgent] = useState<"FanVibe" | "OpsPulse">("FanVibe");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "init-1",
      role: "model",
      content: "¡Hola! Welcome to Estadio Azteca! 🏆 I am **FanVibe**, your FIFA Fan Concierge. Ask me about finding food with short lines, your gate route, or transport home!",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      agentType: "FanVibe"
    }
  ]);
  const [inputValue, setInputValue] = useState<string>("");
  const [sendingMsg, setSendingMsg] = useState<boolean>(false);

  // Ticket Modal / Stub State on mobile
  const [showTicket, setShowTicket] = useState<boolean>(true);
  const [ticketDetails] = useState({
    holder: "Ritikk",
    section: "112",
    row: "12",
    seat: "24",
    ticketId: "FWC26-AZTECA-M14",
    gateRecommendation: "Gate B"
  });

  // Alert Creation Form
  const [newAlertLevel, setNewAlertLevel] = useState<"info" | "warning" | "danger">("warning");
  const [newAlertSector, setNewAlertSector] = useState<string>("");
  const [newAlertMessage, setNewAlertMessage] = useState<string>("");
  const [creatingAlert, setCreatingAlert] = useState<boolean>(false);

  const chatEndRef = useRef<HTMLDivElement>(null);

  // --- API CALLS ---

  // 1. Fetch Stadium Status
  const fetchStadiumStatus = async (isManual = false) => {
    try {
      if (isManual) setLoading(true);
      const res = await fetch("/api/stadium-status");
      if (!res.ok) throw new Error("Failed to fetch stadium status");
      
      const contentType = res.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        throw new Error("Server returned non-JSON content. Still booting up.");
      }

      const data = await res.json();
      setStadiumData(data);
      setErrorMsg(null);
    } catch (err: any) {
      console.error(err);
      setErrorMsg("Unable to sync telemetry. Running in local fallback state.");
      if (!stadiumData) {
        setStadiumData(getFallbackStadiumData());
      }
    } finally {
      if (isManual) setLoading(false);
    }
  };

  // 2. Trigger Alert
  const handleTriggerAlert = async (e: FormEvent) => {
    e.preventDefault();
    if (!newAlertMessage.trim()) return;

    setCreatingAlert(true);
    try {
      const res = await fetch("/api/alerts/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          level: newAlertLevel,
          message: newAlertMessage,
          sector: newAlertSector || "General Operations",
          source: "Manual"
        })
      });
      if (!res.ok) throw new Error("Failed to trigger alert");
      
      const contentType = res.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        throw new Error("Server returned non-JSON content");
      }

      const data = await res.json();
      if (stadiumData) {
        setStadiumData({ ...stadiumData, alerts: data.alerts });
      }
      setNewAlertMessage("");
      setNewAlertSector("");
    } catch (err) {
      console.error(err);
      // Fallback local addition if api fails
      if (stadiumData) {
        const fallbackAlert: StaffAlert = {
          id: `alt-${Date.now()}`,
          level: newAlertLevel,
          source: "Manual",
          message: newAlertMessage,
          timestamp: new Date().toISOString(),
          resolved: false,
          sector: newAlertSector || "General Operations"
        };
        setStadiumData({
          ...stadiumData,
          alerts: [fallbackAlert, ...stadiumData.alerts]
        });
      }
    } finally {
      setCreatingAlert(false);
    }
  };

  // 3. Resolve Alert
  const handleResolveAlert = async (id: string) => {
    try {
      const res = await fetch("/api/alerts/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });
      if (!res.ok) throw new Error("Failed to resolve alert");

      const contentType = res.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        throw new Error("Server returned non-JSON content");
      }

      const data = await res.json();
      if (stadiumData) {
        setStadiumData({ ...stadiumData, alerts: data.alerts });
      }
    } catch (err) {
      console.error(err);
      // Fallback local modification
      if (stadiumData) {
        const updated = stadiumData.alerts.map(a => a.id === id ? { ...a, resolved: true } : a);
        setStadiumData({ ...stadiumData, alerts: updated });
      }
    }
  };

  // 4. Send Agent Chat message
  const handleSendMessage = async (textToSend?: string) => {
    const text = textToSend || inputValue;
    if (!text.trim() || sendingMsg) return;

    if (!textToSend) {
      setInputValue("");
    }

    const userMsgId = `msg-user-${Date.now()}`;
    const newMsg: ChatMessage = {
      id: userMsgId,
      role: "user",
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      agentType: currentAgent
    };

    setMessages(prev => [...prev, newMsg]);
    setSendingMsg(true);

    try {
      // Create request payload matching backend expectation
      // Send historical context for conversational intelligence
      const chatHistory = messages.slice(-8).map(m => ({
        role: m.role,
        content: m.content
      }));

      const response = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: chatHistory,
          agentType: currentAgent
        })
      });

      if (!response.ok) throw new Error("Failed to generate response");

      const contentType = response.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        throw new Error("Server returned non-JSON content");
      }

      const data = await response.json();

      const modelMsg: ChatMessage = {
        id: `msg-model-${Date.now()}`,
        role: "model",
        content: data.text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        agentType: currentAgent,
        toolExecuted: data.toolExecuted,
        toolResultMsg: data.toolResultMsg
      };

      setMessages(prev => [...prev, modelMsg]);

      // If an alert was triggered on backend, sync our telemetry immediately
      if (data.alerts || data.toolExecuted) {
        fetchStadiumStatus();
      }
    } catch (err) {
      console.error(err);
      // Mocked local fallback message
      const errorResponse: ChatMessage = {
        id: `msg-err-${Date.now()}`,
        role: "model",
        content: `Sorry, there was a connection lag. **[System Fallback]**: Standard routing indicates Section ${ticketDetails.section} is best accessed through **Gate B** which has low 45% congestion.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        agentType: currentAgent
      };
      setMessages(prev => [...prev, errorResponse]);
    } finally {
      setSendingMsg(false);
    }
  };

  // Switch agent and post welcome message
  const handleAgentChange = (agent: "FanVibe" | "OpsPulse") => {
    if (agent === currentAgent) return;
    setCurrentAgent(agent);
    
    let welcomeText = "";
    if (agent === "OpsPulse") {
      welcomeText = "🎯 **OpsPulse Logistics System Activated**. Monitoring live crowd flow, gate bottlenecks, and transit backlogs. Command queries accepted.";
    } else {
      welcomeText = "🎉 **FanVibe Concierge Active!** Welcome back! Let me know if you need to find tacos, a fast gate route, or transport status.";
    }

    setMessages(prev => [
      ...prev,
      {
        id: `agent-welcome-${Date.now()}`,
        role: "model",
        content: welcomeText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        agentType: agent
      }
    ]);
  };

  // --- EFFECTS ---

  // Pull telemetry on load and at intervals
  useEffect(() => {
    fetchStadiumStatus(true);
  }, []);

  useEffect(() => {
    if (!pollingActive) return;
    const interval = setInterval(() => {
      fetchStadiumStatus();
    }, 4500);
    return () => clearInterval(interval);
  }, [pollingActive]);

  // Scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sendingMsg]);

  // --- STATS CALCS (Memoized for high rendering performance) ---
  const activeAlerts = useMemo(() => {
    return stadiumData?.alerts.filter(a => !a.resolved) || [];
  }, [stadiumData?.alerts]);

  const avgGateCongestion = useMemo(() => {
    if (!stadiumData || !stadiumData.gates.length) return 0;
    return Math.round(stadiumData.gates.reduce((acc, g) => acc + g.congestion, 0) / stadiumData.gates.length);
  }, [stadiumData?.gates]);

  const avgConcessionWait = useMemo(() => {
    if (!stadiumData || !stadiumData.concessions.length) return 0;
    return Math.round(stadiumData.concessions.reduce((acc, c) => acc + c.waitTime, 0) / stadiumData.concessions.length);
  }, [stadiumData?.concessions]);

  // Render priority badge
  const getLevelBadge = (level: "info" | "warning" | "danger") => {
    switch (level) {
      case "danger":
        return <span className="bg-fifa-neon-red/10 text-fifa-neon-red border border-fifa-neon-red/30 px-2 py-0.5 rounded text-xs font-mono font-medium">CRITICAL</span>;
      case "warning":
        return <span className="bg-fifa-neon-yellow/10 text-fifa-neon-yellow border border-fifa-neon-yellow/30 px-2 py-0.5 rounded text-xs font-mono font-medium">WARNING</span>;
      default:
        return <span className="bg-blue-500/10 text-blue-400 border border-blue-500/30 px-2 py-0.5 rounded text-xs font-mono font-medium">INFO</span>;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-fifa-charcoal text-neutral-100">
      
      {/* HEADER SECTION */}
      <header className="border-b border-fifa-mud bg-fifa-chocolate/80 backdrop-blur px-6 py-4 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          
          {/* Logo & Brand */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-fifa-accent flex items-center justify-center text-fifa-chocolate font-bold shadow-lg shadow-fifa-accent/10">
              🏆
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs tracking-widest uppercase font-semibold text-fifa-accent">FIFA WORLD CUP 2026™</span>
                <span className="text-[10px] bg-fifa-mud text-fifa-bronze border border-fifa-mud px-2 py-0.5 rounded-full font-mono">ESTADIO AZTECA</span>
              </div>
              <h1 className="text-xl md:text-2xl font-bold font-display text-neutral-100 tracking-tight">
                Smart Stadium &amp; Operations Dashboard
              </h1>
            </div>
          </div>

          {/* Quick Stats Panel */}
          <div className="flex flex-wrap items-center gap-4 md:gap-6 bg-fifa-mud/40 p-2 rounded-xl border border-fifa-mud/60">
            
            {/* Live game tracker */}
            <div className="px-3 py-1 border-r border-fifa-mud/60 last:border-r-0">
              <span className="text-[10px] text-neutral-400 block uppercase tracking-wider font-mono">MATCHDAY LIVE</span>
              <span className="text-sm font-semibold text-fifa-accent flex items-center gap-1.5">
                <span className="inline-block w-2 h-2 rounded-full bg-fifa-neon-green animate-pulse"></span>
                {stadiumData?.match || "Loading Match..."}
              </span>
            </div>

            {/* Time to kickoff */}
            <div className="px-3 py-1 border-r border-fifa-mud/60 last:border-r-0">
              <span className="text-[10px] text-neutral-400 block uppercase tracking-wider font-mono">COUNTDOWN TO KICKOFF</span>
              <span className="text-sm font-mono font-bold text-fifa-neon-yellow flex items-center gap-1">
                <Clock size={14} className="text-fifa-neon-yellow" />
                {stadiumData?.timeToKickoff || "--:--:--"}
              </span>
            </div>

            {/* Attendance percentage gauge */}
            <div className="px-3 py-1">
              <span className="text-[10px] text-neutral-400 block uppercase tracking-wider font-mono">LIVE OCCUPANCY</span>
              <span className="text-sm font-semibold text-neutral-200">
                {stadiumData ? `${stadiumData.attendance.toLocaleString()} / ${stadiumData.capacity.toLocaleString()}` : "Syncing..."}
                <span className="text-xs text-fifa-neon-green ml-1.5">
                  ({stadiumData ? Math.round((stadiumData.attendance / stadiumData.capacity) * 100) : 0}%)
                </span>
              </span>
            </div>

            {/* Connection Telemetry State */}
            <div className="px-2">
              <button 
                onClick={() => fetchStadiumStatus(true)}
                title="Force telemetry sync"
                aria-label="Force telemetry sync"
                className="p-1.5 hover:bg-fifa-chocolate rounded-lg text-neutral-400 hover:text-fifa-accent transition-colors flex items-center justify-center"
                id="sync-telemetry-btn"
              >
                <RefreshCw size={16} aria-hidden="true" className={`${loading ? 'animate-spin text-fifa-accent' : ''}`} />
              </button>
            </div>

          </div>

        </div>
      </header>

      {/* ERROR OR SYNC BANNER */}
      {errorMsg && (
        <div className="bg-fifa-neon-red/10 border-b border-fifa-neon-red/30 text-fifa-neon-red text-center py-2 text-xs font-mono flex items-center justify-center gap-2">
          <AlertCircle size={14} />
          {errorMsg}
          <button onClick={() => fetchStadiumStatus(true)} className="underline hover:text-neutral-100 font-sans ml-2">Retry Link</button>
        </div>
      )}

      {/* MAIN APPLICATION CORE */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* LEFT & CENTER PANEL (Cols: 8) - CONTROL ROOM VIEW */}
        <section className="lg:col-span-8 flex flex-col gap-6" id="control-room-view">
          
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="text-fifa-accent" size={20} />
              <h2 className="text-lg font-bold font-display tracking-wide uppercase text-neutral-200">
                Control Room Operations Panel
              </h2>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-neutral-400">Telemetry Stream:</span>
              <button
                onClick={() => setPollingActive(!pollingActive)}
                aria-pressed={pollingActive}
                aria-label="Toggle telemetry polling stream"
                className={`px-2 py-1 rounded font-mono font-semibold transition-all ${
                  pollingActive 
                    ? 'bg-fifa-neon-green/10 text-fifa-neon-green border border-fifa-neon-green/30' 
                    : 'bg-fifa-mud text-neutral-400 border border-transparent'
                }`}
                id="toggle-telemetry-polling"
              >
                {pollingActive ? "● ONLINE (5s POLLING)" : "○ PAUSED"}
              </button>
            </div>
          </div>

          {/* QUICK TELEMETRY SUMMARIES ROW */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            
            {/* CARD 1: Gate Backlog Summary */}
            <div className="bg-fifa-chocolate border border-fifa-mud p-4 rounded-xl relative overflow-hidden">
              <div className="flex justify-between items-start mb-2">
                <span className="text-xs text-neutral-400 uppercase font-mono tracking-wider">Gate Congestion Avg</span>
                <Users size={16} className="text-fifa-accent" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-bold font-mono text-neutral-100">{avgGateCongestion}%</span>
                <span className={`text-xs ${avgGateCongestion > 60 ? 'text-fifa-neon-red font-medium' : 'text-fifa-neon-green'}`}>
                  {avgGateCongestion > 75 ? "HEAVY SURGE" : avgGateCongestion > 50 ? "STEADY INFLOW" : "NOMINAL"}
                </span>
              </div>
              {/* Dynamic progress visual indicator */}
              <div className="w-full bg-fifa-mud h-1 rounded-full mt-3 overflow-hidden">
                <div 
                  className={`h-full transition-all duration-1000 ${avgGateCongestion > 70 ? 'bg-fifa-neon-red' : avgGateCongestion > 45 ? 'bg-fifa-neon-yellow' : 'bg-fifa-neon-green'}`} 
                  style={{ width: `${avgGateCongestion}%` }}
                />
              </div>
            </div>

            {/* CARD 2: Concession wait average */}
            <div className="bg-fifa-chocolate border border-fifa-mud p-4 rounded-xl relative overflow-hidden">
              <div className="flex justify-between items-start mb-2">
                <span className="text-xs text-neutral-400 uppercase font-mono tracking-wider">Concession Wait Time</span>
                <Utensils size={16} className="text-fifa-accent" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-bold font-mono text-neutral-100">{avgConcessionWait} min</span>
                <span className="text-xs text-neutral-400">avg queue duration</span>
              </div>
              {/* Dynamic progress visual indicator */}
              <div className="w-full bg-fifa-mud h-1 rounded-full mt-3 overflow-hidden">
                <div 
                  className={`h-full transition-all duration-1000 ${avgConcessionWait > 20 ? 'bg-fifa-neon-red' : avgConcessionWait > 10 ? 'bg-fifa-neon-yellow' : 'bg-fifa-neon-green'}`} 
                  style={{ width: `${(avgConcessionWait / 35) * 100}%` }}
                />
              </div>
            </div>

            {/* CARD 3: Active Incident dispatch counts */}
            <div className="bg-fifa-chocolate border border-fifa-mud p-4 rounded-xl relative overflow-hidden">
              <div className="flex justify-between items-start mb-2">
                <span className="text-xs text-neutral-400 uppercase font-mono tracking-wider">Active Operations Alerts</span>
                <AlertTriangle size={16} className={activeAlerts.length > 0 ? "text-fifa-neon-red" : "text-neutral-400"} />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className={`text-2xl font-bold font-mono ${activeAlerts.length > 0 ? 'text-fifa-neon-red' : 'text-fifa-neon-green'}`}>
                  {activeAlerts.length}
                </span>
                <span className="text-xs text-neutral-400">unresolved actions</span>
              </div>
              <div className="mt-3 flex items-center gap-1.5">
                <span className="inline-block w-2 h-2 rounded-full bg-fifa-neon-yellow animate-ping" />
                <span className="text-[10px] text-neutral-400 font-mono">OpsPulse System Live</span>
              </div>
            </div>

          </div>

          {/* TELEMETRY MATRIX: GATES & CONCESSIONS MAP */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            {/* GATE CONGESTION & THROUGHPUT MAP */}
            <div className="bg-fifa-chocolate border border-fifa-mud p-4 rounded-xl flex flex-col gap-4">
              <div className="flex justify-between items-center pb-2 border-b border-fifa-mud">
                <h3 className="font-semibold text-sm tracking-wide text-neutral-200 uppercase font-display flex items-center gap-2">
                  <Navigation size={15} className="text-fifa-accent rotate-45" />
                  Turnstiles &amp; Gate Congestion Map
                </h3>
                <span className="text-[10px] bg-fifa-mud px-2 py-0.5 rounded text-neutral-400 font-mono uppercase">Gate Sensors</span>
              </div>

              {stadiumData ? (
                <div className="flex flex-col gap-3.5">
                  {stadiumData.gates.map((gate) => (
                    <div key={gate.id} className="bg-fifa-mud/30 p-2.5 rounded-lg border border-fifa-mud/50 hover:bg-fifa-mud/50 transition-colors">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-sm font-semibold text-neutral-200 flex items-center gap-1.5">
                          <span className={`inline-block w-2 h-2 rounded-full ${
                            gate.status === "BACKED_UP" ? "bg-fifa-neon-red" : gate.status === "HEAVY" ? "bg-fifa-neon-yellow" : "bg-fifa-neon-green"
                          }`} />
                          {gate.name}
                        </span>
                        <div className="text-right">
                          <span className="text-xs font-mono font-medium text-neutral-300 mr-2">
                            {gate.throughput} fans/min
                          </span>
                          <span className={`text-xs font-bold font-mono ${
                            gate.status === "BACKED_UP" ? "text-fifa-neon-red" : gate.status === "HEAVY" ? "text-fifa-neon-yellow" : "text-fifa-neon-green"
                          }`}>
                            {gate.congestion}%
                          </span>
                        </div>
                      </div>

                      {/* Bar indicator */}
                      <div className="w-full bg-fifa-chocolate h-1.5 rounded-full overflow-hidden">
                        <div 
                          className={`h-full transition-all duration-1000 ${
                            gate.status === "BACKED_UP" ? "bg-fifa-neon-red" : gate.status === "HEAVY" ? "bg-fifa-neon-yellow" : "bg-fifa-neon-green"
                          }`}
                          style={{ width: `${gate.congestion}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center text-neutral-500 text-xs">
                  Loading gates real-time data stream...
                </div>
              )}
            </div>

            {/* CONCESSIONS & FOOD WAIT-TIMES */}
            <div className="bg-fifa-chocolate border border-fifa-mud p-4 rounded-xl flex flex-col gap-4">
              <div className="flex justify-between items-center pb-2 border-b border-fifa-mud">
                <h3 className="font-semibold text-sm tracking-wide text-neutral-200 uppercase font-display flex items-center gap-2">
                  <Utensils size={15} className="text-fifa-accent" />
                  Smart Concession Wait-Times
                </h3>
                <span className="text-[10px] bg-fifa-mud px-2 py-0.5 rounded text-neutral-400 font-mono uppercase">Telemetry</span>
              </div>

              {stadiumData ? (
                <div className="flex flex-col gap-3">
                  {stadiumData.concessions.map((c) => (
                    <div key={c.id} className="bg-fifa-mud/20 p-2.5 rounded-lg border border-fifa-mud/40 flex justify-between items-center">
                      <div>
                        <div className="text-xs text-neutral-400 font-mono mb-0.5 uppercase tracking-tight">SPECIALTY: {c.popularItem}</div>
                        <h4 className="text-sm font-semibold text-neutral-200">{c.name}</h4>
                      </div>
                      <div className="text-right">
                        <div className={`text-sm font-bold font-mono ${
                          c.status === "VERY_BUSY" ? "text-fifa-neon-red" : c.status === "BUSY" ? "text-fifa-neon-yellow" : "text-fifa-neon-green"
                        }`}>
                          {c.waitTime} mins
                        </div>
                        <div className="text-[10px] text-neutral-400 font-mono">{c.status} QUEUE</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center text-neutral-500 text-xs">
                  Loading food queue status...
                </div>
              )}
            </div>

          </div>

          {/* PUBLIC TRANSIT HUBS & DEPARTURES SECTION */}
          <div className="bg-fifa-chocolate border border-fifa-mud p-4 rounded-xl flex flex-col gap-4">
            <div className="flex justify-between items-center pb-2 border-b border-fifa-mud">
              <h3 className="font-semibold text-sm tracking-wide text-neutral-200 uppercase font-display flex items-center gap-2">
                <Bus size={15} className="text-fifa-accent" />
                FIFA Fan Walk &amp; Transit Hub Departures
              </h3>
              <span className="text-[10px] bg-fifa-mud px-2 py-0.5 rounded text-neutral-400 font-mono uppercase">Post-Match Dispatch</span>
            </div>

            {stadiumData ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {stadiumData.transit.map((t) => (
                  <div key={t.id} className="p-3 bg-fifa-mud/20 rounded-lg border border-fifa-mud/40 flex flex-col justify-between">
                    <div className="flex justify-between items-start mb-1">
                      <span className="text-sm font-semibold text-neutral-200">{t.name}</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-medium ${
                        t.status === "HEAVY" || t.status === "DELAYED" 
                          ? 'bg-fifa-neon-yellow/10 text-fifa-neon-yellow border border-fifa-neon-yellow/20' 
                          : 'bg-fifa-neon-green/10 text-fifa-neon-green border border-fifa-neon-green/20'
                      }`}>
                        {t.status}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-400 mb-2">{t.description}</p>
                    <div className="text-xs font-mono text-fifa-accent flex items-center gap-1 mt-auto pt-1 border-t border-fifa-mud/40">
                      <span>Departing Queue:</span>
                      <span className="font-bold">{t.waitTime} mins delay</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-neutral-500 text-xs">
                Loading transit metrics...
              </div>
            )}
          </div>

          {/* RECONCILING OPERATIONAL ALERTS & INCIDENTS (CREATE/RESOLVE) */}
          <div className="bg-fifa-chocolate border border-fifa-mud p-5 rounded-xl flex flex-col gap-4">
            <div className="flex justify-between items-center pb-2 border-b border-fifa-mud">
              <h3 className="font-semibold text-sm tracking-wide text-neutral-200 uppercase font-display flex items-center gap-2">
                <ShieldAlert size={16} className="text-fifa-neon-yellow" />
                Live Incident Dispatch &amp; Alerts Hub
              </h3>
              <span className="text-[10px] bg-fifa-neon-yellow/10 text-fifa-neon-yellow px-2.5 py-0.5 rounded-full font-mono font-medium">OpsPulse Real-time</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              
              {/* Manual Dispatch Trigger Form (Left 5 cols) */}
              <form onSubmit={handleTriggerAlert} className="md:col-span-5 flex flex-col gap-3 bg-fifa-mud/20 p-3.5 rounded-lg border border-fifa-mud/50">
                <span className="text-xs font-semibold text-fifa-accent uppercase tracking-wide">Manual Logistics Dispatch</span>
                
                <div>
                  <span className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Severity Level</span>
                  <div className="grid grid-cols-3 gap-2" role="group" aria-label="Severity level selector">
                    <button
                      type="button"
                      onClick={() => setNewAlertLevel("info")}
                      aria-pressed={newAlertLevel === "info"}
                      className={`py-1 text-xs font-semibold rounded border transition-colors ${
                        newAlertLevel === "info" 
                          ? 'bg-blue-500/20 text-blue-300 border-blue-500/60' 
                          : 'bg-fifa-chocolate/40 text-neutral-400 border-fifa-mud hover:text-neutral-200'
                      }`}
                    >
                      INFO
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewAlertLevel("warning")}
                      aria-pressed={newAlertLevel === "warning"}
                      className={`py-1 text-xs font-semibold rounded border transition-colors ${
                        newAlertLevel === "warning" 
                          ? 'bg-fifa-neon-yellow/20 text-fifa-neon-yellow border-fifa-neon-yellow/60' 
                          : 'bg-fifa-chocolate/40 text-neutral-400 border-fifa-mud hover:text-neutral-200'
                      }`}
                    >
                      WARNING
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewAlertLevel("danger")}
                      aria-pressed={newAlertLevel === "danger"}
                      className={`py-1 text-xs font-semibold rounded border transition-colors ${
                        newAlertLevel === "danger" 
                          ? 'bg-fifa-neon-red/20 text-fifa-neon-red border-fifa-neon-red/60' 
                          : 'bg-fifa-chocolate/40 text-neutral-400 border-fifa-mud hover:text-neutral-200'
                      }`}
                    >
                      CRITICAL
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="new-alert-sector" className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Sector / Zone</label>
                  <input
                    type="text"
                    placeholder="e.g. Gate C, Section 112"
                    value={newAlertSector}
                    onChange={(e) => setNewAlertSector(e.target.value)}
                    className="w-full bg-fifa-chocolate/60 border border-fifa-mud rounded-md px-3 py-1.5 text-xs text-neutral-200 focus:outline-none focus:border-fifa-accent"
                    id="new-alert-sector"
                    aria-label="Sector or Zone of incident"
                  />
                </div>

                <div>
                  <label htmlFor="new-alert-message" className="block text-[10px] uppercase font-mono text-neutral-400 mb-1">Operational Message</label>
                  <textarea
                    placeholder="Describe issue or instructions..."
                    value={newAlertMessage}
                    onChange={(e) => setNewAlertMessage(e.target.value)}
                    rows={2}
                    className="w-full bg-fifa-chocolate/60 border border-fifa-mud rounded-md px-3 py-1.5 text-xs text-neutral-200 focus:outline-none focus:border-fifa-accent resize-none"
                    id="new-alert-message"
                    required
                    aria-label="Incident details or operational message"
                  />
                </div>

                <button
                  type="submit"
                  disabled={creatingAlert}
                  className="w-full bg-fifa-accent text-fifa-chocolate font-bold text-xs py-2 rounded-md hover:bg-opacity-90 transition-all flex items-center justify-center gap-1.5 shadow-md shadow-fifa-accent/10"
                  id="submit-alert-btn"
                >
                  <Plus size={14} />
                  {creatingAlert ? "DISPATCHING..." : "DISPATCH RESPONSE UNIT"}
                </button>
              </form>

              {/* Live Active Incidents Feed (Right 7 cols) */}
              <div className="md:col-span-7 flex flex-col gap-3 max-h-[300px] overflow-y-auto pr-1">
                <span className="text-xs font-semibold text-neutral-300 uppercase tracking-wide flex justify-between">
                  <span>Current Active Queue ({activeAlerts.length})</span>
                  <span className="text-[10px] font-mono text-neutral-400 font-normal">Scroll to view</span>
                </span>

                {activeAlerts.length > 0 ? (
                  activeAlerts.map((alert) => (
                    <div key={alert.id} className="bg-fifa-mud/15 border border-fifa-mud/55 p-3 rounded-lg flex flex-col gap-2 relative">
                      <div className="flex justify-between items-start gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {getLevelBadge(alert.level)}
                          <span className="text-xs font-semibold text-neutral-200 bg-fifa-mud px-2 py-0.5 rounded">
                            {alert.sector || "General"}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-neutral-400">
                          {new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>

                      <p className="text-xs text-neutral-300">{alert.message}</p>
                      
                      <div className="flex justify-between items-center pt-2 border-t border-fifa-mud/40">
                        <span className="text-[9px] font-mono text-neutral-400 uppercase tracking-wider">
                          Source: <strong className="text-fifa-accent">{alert.source}</strong>
                        </span>
                        <button
                          onClick={() => handleResolveAlert(alert.id)}
                          className="text-[10px] font-mono font-bold text-fifa-neon-green hover:underline flex items-center gap-1"
                        >
                          <CheckCircle2 size={12} />
                          MARK RESOLVED
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="flex flex-col items-center justify-center py-12 border border-dashed border-fifa-mud rounded-lg text-neutral-500 text-xs gap-2 bg-fifa-mud/5">
                    <CheckCircle2 size={24} className="text-fifa-neon-green/60" />
                    No Active incidents reported. Stadium operations normal.
                  </div>
                )}
              </div>

            </div>
          </div>

        </section>

        {/* RIGHT PANEL (Cols: 4) - FAN MOBILE COMPANION VIEW */}
        <section className="lg:col-span-4 flex flex-col gap-4" id="fan-mobile-view">
          
          <div className="flex items-center gap-2 pb-1 border-b border-fifa-mud">
            <Smartphone size={18} className="text-fifa-accent" />
            <h2 className="text-sm font-bold font-display tracking-wide uppercase text-neutral-400">
              Fan Mobile Companion View
            </h2>
          </div>

          {/* SMARTPHONE FRAME CONTAINER */}
          <div className="bg-neutral-950 border-[6px] border-neutral-800 rounded-[36px] overflow-hidden shadow-2xl relative flex flex-col h-[740px] max-w-[340px] mx-auto w-full">
            
            {/* PHONE STATUS NOTCH */}
            <div className="bg-neutral-800 h-6 flex justify-between px-6 items-center text-[10px] font-mono text-neutral-400 shrink-0">
              <span>06:18</span>
              <div className="w-16 h-3.5 bg-neutral-950 rounded-b-lg -mt-1 flex items-center justify-center">
                <span className="block w-1.5 h-1.5 bg-neutral-800 rounded-full"></span>
              </div>
              <div className="flex items-center gap-1">
                <Wifi size={10} className="text-fifa-neon-green" />
                <span>5G</span>
              </div>
            </div>

            {/* MAIN MOBILE UI VIEW */}
            <div className="flex-1 flex flex-col overflow-hidden bg-fifa-chocolate relative">
              
              {/* MOBILE APP HEADER */}
              <div className="bg-fifa-mud/90 border-b border-fifa-mud px-3 py-2.5 flex items-center justify-between shadow-md shrink-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-lg">⚽</span>
                  <div>
                    <h3 className="text-xs font-bold font-display leading-none text-neutral-200">FIFA FanPass</h3>
                    <span className="text-[9px] font-mono text-fifa-accent">Estadio Azteca</span>
                  </div>
                </div>
                <button
                  onClick={() => setShowTicket(!showTicket)}
                  aria-expanded={showTicket}
                  aria-label="Toggle digital ticket stub"
                  className="bg-fifa-accent/10 hover:bg-fifa-accent/20 border border-fifa-accent/30 text-fifa-accent px-2 py-0.5 rounded text-[10px] font-semibold flex items-center gap-1 transition-all"
                >
                  <Ticket size={10} aria-hidden="true" />
                  {showTicket ? "Hide Ticket" : "My Ticket"}
                </button>
              </div>

              {/* TICKET STUB VIEW (Collapsible) */}
              {showTicket && (
                <div className="bg-neutral-900 border-b border-fifa-mud p-3 flex flex-col gap-2 animate-fadeIn shrink-0">
                  <div className="flex justify-between items-center">
                    <div>
                      <span className="text-[9px] font-mono text-neutral-400 uppercase tracking-widest block">MATCH ENTRY PASS</span>
                      <h4 className="text-xs font-bold text-neutral-100">{ticketDetails.holder} - {ticketDetails.ticketId}</h4>
                    </div>
                    <span className="bg-fifa-accent text-fifa-chocolate text-[9px] font-mono font-bold px-2 py-0.5 rounded">
                      VIP LEVEL
                    </span>
                  </div>

                  {/* Seat coordinates bar */}
                  <div className="grid grid-cols-3 gap-2 bg-fifa-chocolate border border-fifa-mud p-2 rounded-lg text-center font-mono">
                    <div>
                      <span className="text-[8px] text-neutral-400 block uppercase">SECTION</span>
                      <span className="text-xs font-bold text-fifa-accent">{ticketDetails.section}</span>
                    </div>
                    <div>
                      <span className="text-[8px] text-neutral-400 block uppercase">ROW</span>
                      <span className="text-xs font-bold text-neutral-100">{ticketDetails.row}</span>
                    </div>
                    <div>
                      <span className="text-[8px] text-neutral-400 block uppercase">SEAT</span>
                      <span className="text-xs font-bold text-neutral-100">{ticketDetails.seat}</span>
                    </div>
                  </div>

                  {/* Recommended Gate Routing */}
                  <div className="bg-fifa-accent/10 border border-fifa-accent/30 p-2 rounded-lg text-xs flex justify-between items-center text-fifa-accent">
                    <span className="flex items-center gap-1.5">
                      <MapPin size={12} />
                      Access: <strong>{ticketDetails.gateRecommendation}</strong>
                    </span>
                    <span className="text-[9px] font-mono uppercase bg-fifa-accent/20 px-1.5 py-0.5 rounded font-bold">Fastest Inflow</span>
                  </div>

                  {/* Simulated barcode */}
                  <div className="bg-white p-1 rounded h-7 flex flex-col justify-between items-center">
                    <div className="w-full h-4 bg-barcode bg-repeat-x flex items-center justify-around opacity-90">
                      {/* Generates standard barcode lines */}
                      {[2, 4, 1, 3, 2, 4, 1, 2, 3, 1, 4, 2, 3, 2, 1, 4, 2, 3, 1, 2, 4, 3, 1, 2].map((w, idx) => (
                        <div key={idx} className="bg-black h-full" style={{ width: `${w}px` }}></div>
                      ))}
                    </div>
                    <span className="text-[7px] text-black font-mono leading-none tracking-widest">{ticketDetails.ticketId}</span>
                  </div>
                </div>
              )}

              {/* SYSTEM REAL-TIME INTELLIGENT ROUTING BANNER */}
              <div className="bg-fifa-mud/40 px-3 py-2 border-b border-fifa-mud text-[11px] flex items-center justify-between gap-1.5 shrink-0 text-neutral-200">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-2 h-2 rounded-full bg-fifa-neon-yellow animate-ping"></span>
                  <span><strong>Transit Alert:</strong> Shuttle Bus North is backed up (22m wait).</span>
                </span>
                <button 
                  onClick={() => handleSendMessage("Suggest the best transit route home right now")}
                  className="text-[10px] text-fifa-accent underline font-semibold font-mono whitespace-nowrap"
                >
                  ROUTE ME
                </button>
              </div>

              {/* CHAT AGENT ACTIVE HEADER */}
              <div className="bg-fifa-chocolate px-3 py-2 border-b border-fifa-mud flex items-center justify-between shrink-0">
                <span className="text-[10px] text-neutral-400 font-mono" id="agent-switcher-label">CONVERSATIONAL AI CONCIERGE:</span>
                
                {/* Agent Switcher Button */}
                <div className="flex bg-neutral-900 border border-fifa-mud p-0.5 rounded-lg" role="radiogroup" aria-labelledby="agent-switcher-label">
                  <button
                    onClick={() => handleAgentChange("FanVibe")}
                    aria-checked={currentAgent === "FanVibe"}
                    role="radio"
                    aria-label="Switch to FanVibe Concierge agent"
                    className={`px-2 py-0.5 text-[10px] font-bold rounded-md transition-all flex items-center gap-1 ${
                      currentAgent === "FanVibe" 
                        ? 'bg-fifa-accent text-fifa-chocolate' 
                        : 'text-neutral-400 hover:text-neutral-200'
                    }`}
                  >
                    <Sparkles size={8} aria-hidden="true" />
                    FanVibe
                  </button>
                  <button
                    onClick={() => handleAgentChange("OpsPulse")}
                    aria-checked={currentAgent === "OpsPulse"}
                    role="radio"
                    aria-label="Switch to OpsPulse Logistics agent"
                    className={`px-2 py-0.5 text-[10px] font-bold rounded-md transition-all flex items-center gap-1 ${
                      currentAgent === "OpsPulse" 
                        ? 'bg-fifa-accent text-fifa-chocolate' 
                        : 'text-neutral-400 hover:text-neutral-200'
                    }`}
                  >
                    <Activity size={8} aria-hidden="true" />
                    OpsPulse
                  </button>
                </div>
              </div>

              {/* CHAT MESSAGES FRAME */}
              <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3 scroll-smooth">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`max-w-[85%] flex flex-col gap-1 ${
                      msg.role === "user" ? "self-end items-end" : "self-start items-start"
                    }`}
                  >
                    {/* Role Header */}
                    <span className="text-[8px] font-mono text-neutral-400 flex items-center gap-1">
                      {msg.role === "user" ? (
                        <span>You</span>
                      ) : (
                        <span className="text-fifa-accent flex items-center gap-0.5 font-bold uppercase">
                          {msg.agentType === "OpsPulse" ? "🎯 OpsPulse Logistics" : "⚽ FanVibe"}
                        </span>
                      )}
                      <span>• {msg.timestamp}</span>
                    </span>

                    {/* Content Box */}
                    <div
                      className={`p-2.5 rounded-2xl text-xs leading-relaxed border ${
                        msg.role === "user"
                          ? "bg-fifa-accent text-fifa-chocolate font-medium border-fifa-accent/20 rounded-tr-none"
                          : "bg-fifa-mud/40 text-neutral-200 border-fifa-mud rounded-tl-none"
                      }`}
                    >
                      {/* Super simple markdown processor for bold headers */}
                      {msg.content.split("\n\n").map((para, pIdx) => {
                        return (
                          <p key={pIdx} className="mb-1.5 last:mb-0">
                            {para.split("**").map((chunk, cIdx) => {
                              if (cIdx % 2 === 1) {
                                return <strong key={cIdx} className="text-fifa-accent font-semibold">{chunk}</strong>;
                              }
                              return chunk;
                            })}
                          </p>
                        );
                      })}
                    </div>

                    {/* Gemini Automated Dispatch Feedback Indicator */}
                    {msg.toolExecuted && (
                      <div className="bg-fifa-neon-yellow/10 border border-fifa-neon-yellow/30 text-fifa-neon-yellow p-1.5 rounded-lg text-[9px] font-mono mt-1 w-full max-w-full">
                        ⚡ <strong>System Action Executed:</strong> {msg.toolResultMsg}
                      </div>
                    )}
                  </div>
                ))}

                {sendingMsg && (
                  <div className="self-start flex flex-col gap-1 items-start">
                    <span className="text-[8px] font-mono text-neutral-400">
                      {currentAgent === "OpsPulse" ? "OpsPulse" : "FanVibe"} Agent is analyzing telemetry...
                    </span>
                    <div className="bg-fifa-mud/20 border border-fifa-mud p-2.5 rounded-2xl rounded-tl-none flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-fifa-accent animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-1.5 h-1.5 rounded-full bg-fifa-accent animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-1.5 h-1.5 rounded-full bg-fifa-accent animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* QUICK RESPONSE ACTION PILLS (Contextual suggestions) */}
              <div className="bg-fifa-chocolate/90 border-t border-fifa-mud p-2 flex gap-1.5 overflow-x-auto shrink-0 scrollbar-none">
                {currentAgent === "FanVibe" ? (
                  <>
                    <button
                      onClick={() => handleSendMessage("Recommend tacos with the shortest wait time")}
                      className="bg-neutral-900 hover:bg-fifa-mud text-neutral-300 px-2 py-1 rounded-full text-[10px] font-mono border border-fifa-mud/60 whitespace-nowrap shrink-0 transition-colors"
                    >
                      🌮 Taco lines?
                    </button>
                    <button
                      onClick={() => handleSendMessage("Where is section 112 and which gate should I use?")}
                      className="bg-neutral-900 hover:bg-fifa-mud text-neutral-300 px-2 py-1 rounded-full text-[10px] font-mono border border-fifa-mud/60 whitespace-nowrap shrink-0 transition-colors"
                    >
                      🗺️ Guide Seat Section
                    </button>
                    <button
                      onClick={() => handleSendMessage("How should I go home? Check Metro vs Shuttles.")}
                      className="bg-neutral-900 hover:bg-fifa-mud text-neutral-300 px-2 py-1 rounded-full text-[10px] font-mono border border-fifa-mud/60 whitespace-nowrap shrink-0 transition-colors"
                    >
                      🚇 Best route home?
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => handleSendMessage("Report current gate bottlenecks and backlogs.")}
                      className="bg-neutral-900 hover:bg-fifa-mud text-neutral-300 px-2 py-1 rounded-full text-[10px] font-mono border border-fifa-mud/60 whitespace-nowrap shrink-0 transition-colors"
                    >
                      🚨 Gate Bottlenecks
                    </button>
                    <button
                      onClick={() => handleSendMessage("Dispatch staff to Section 104 due to heavy congestion surge.")}
                      className="bg-neutral-900 hover:bg-fifa-mud text-neutral-300 px-2 py-1 rounded-full text-[10px] font-mono border border-fifa-mud/60 whitespace-nowrap shrink-0 transition-colors"
                    >
                      ⚡ Dispatch Staff Sector 104
                    </button>
                  </>
                )}
              </div>

              {/* CHAT INPUT AREA */}
              <div className="bg-fifa-mud border-t border-fifa-mud px-3 py-2 shrink-0">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                    placeholder={currentAgent === "OpsPulse" ? "Type operational command..." : "Ask your Concierge..."}
                    className="flex-1 bg-fifa-chocolate/80 text-xs text-neutral-200 border border-fifa-mud/60 rounded-xl px-3 py-2 focus:outline-none focus:border-fifa-accent"
                    id="mobile-chat-input"
                    aria-label={currentAgent === "OpsPulse" ? "Type operational command" : "Ask your Concierge"}
                  />
                  <button
                    onClick={() => handleSendMessage()}
                    disabled={sendingMsg || !inputValue.trim()}
                    className="bg-fifa-accent text-fifa-chocolate p-2 rounded-xl hover:bg-opacity-90 disabled:opacity-50 transition-colors flex items-center justify-center"
                    id="mobile-chat-send-btn"
                    aria-label="Send message"
                  >
                    <Send size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>

            </div>

          </div>

        </section>

      </main>

      {/* FOOTER SYSTEM CREDENTIALS */}
      <footer className="border-t border-fifa-mud/50 bg-fifa-chocolate/40 py-4 px-6 text-center text-xs text-neutral-500 font-mono">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-2">
          <span>Estadio Azteca Telemetry System • FIFA World Cup 2026™ Operations Panel</span>
          <span className="flex items-center gap-1.5 text-[11px] text-neutral-400">
            <span className="inline-block w-2.5 h-2.5 bg-fifa-neon-green/20 rounded-full border border-fifa-neon-green flex items-center justify-center">
              <span className="w-1 h-1 rounded-full bg-fifa-neon-green" />
            </span>
            Dual-Agent Orchestrated with Gemini 1.5 Flash
          </span>
        </div>
      </footer>

    </div>
  );
}
