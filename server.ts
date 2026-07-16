import express from "express";
import path from "path";
import dotenv from "dotenv";
import helmet from "helmet";
import compression from "compression";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type, FunctionDeclaration } from "@google/genai";
import {
  sanitizeInputString,
  validateAlertLevel,
  calculateNewAttendance,
  calculateNewTimer,
  getMockResponse,
} from "./src/serverUtils";

// Load environment variables
dotenv.config();

// Initialize Express
const app = express();

// Use Gzip compression for all responses to improve efficiency
app.use(compression());

// Secure Express app with Helmet headers
app.use(helmet({
  contentSecurityPolicy: false, // Disabled for Vite proxy and assets
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

// Add extra security headers and prevent API parameter pollution
app.disable('x-powered-by');
app.use(express.json({ limit: '10kb' })); // Mitigate DOS by limiting body payload size

const PORT = 3000;

// Lazy initialize GoogleGenAI client to avoid crashing on startup if key is missing
let aiClient: GoogleGenAI | null = null;
function getGeminiClient() {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn("WARNING: GEMINI_API_KEY environment variable is not set. Gemini features will run in mock mode.");
      return null;
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// Simulated Stadium Telemetry State (representing 80,000 capacity FIFA World Cup 2026 stadium)
interface GateStatus {
  id: string;
  name: string;
  congestion: number; // percentage (0-100)
  throughput: number; // fans/minute
  status: "NORMAL" | "HEAVY" | "BACKED_UP";
}

interface ConcessionQueue {
  id: string;
  name: string;
  waitTime: number; // minutes
  status: "CLEAR" | "MODERATE" | "BUSY" | "VERY_BUSY";
  popularItem: string;
}

interface TransitStatus {
  id: string;
  name: string;
  waitTime: number; // minutes
  status: "NORMAL" | "HEAVY" | "DELAYED";
  description: string;
}

interface StaffAlert {
  id: string;
  level: "info" | "warning" | "danger";
  source: "OpsPulse" | "FanVibe" | "Manual";
  message: string;
  timestamp: string;
  resolved: boolean;
  sector?: string;
}

// Initial Telemetry State
const stadiumState = {
  capacity: 80000,
  attendance: 76430,
  stadiumName: "Estadio Azteca (CDMX)" as string, // Matches FIFA World Cup 2026 hosts
  match: "Mexico vs. Germany - Group Stage" as string,
  timeToKickoff: "01:15:00" as string, // Countdown simulation
  gates: [
    { id: "A", name: "North Gate (Gate A)", congestion: 82, throughput: 110, status: "BACKED_UP" },
    { id: "B", name: "East Gate (Gate B)", congestion: 45, throughput: 235, status: "NORMAL" },
    { id: "C", name: "South Gate (Gate C)", congestion: 91, throughput: 95, status: "BACKED_UP" },
    { id: "D", name: "West Gate (Gate D)", congestion: 28, throughput: 190, status: "NORMAL" },
    { id: "E", name: "VIP Executive Gate", congestion: 18, throughput: 35, status: "NORMAL" },
    { id: "F", name: "Press & Media Gate", congestion: 12, throughput: 18, status: "NORMAL" }
  ] as GateStatus[],
  concessions: [
    { id: "c1", name: "Section 104 - Burger & Beers", waitTime: 18, status: "BUSY", popularItem: "World Cup Smash Burger" },
    { id: "c2", name: "Section 112 - Taco Fiesta", waitTime: 4, status: "CLEAR", popularItem: "Al Pastor Street Tacos" },
    { id: "c3", name: "Section 204 - Bavarian Pretzels", waitTime: 12, status: "MODERATE", popularItem: "Giant Stadium Pretzel" },
    { id: "c4", name: "Section 220 - Rio Carnes Churrasco", waitTime: 28, status: "VERY_BUSY", popularItem: "Churrasco Skewers" },
    { id: "c5", name: "Section 315 - Acai & Greens", waitTime: 2, status: "CLEAR", popularItem: "Organic Acai Bowl" }
  ] as ConcessionQueue[],
  transit: [
    { id: "t1", name: "Metro Line 1 (Stadium Central)", waitTime: 3, status: "NORMAL", description: "Trains running every 3 mins, high platform density." },
    { id: "t2", name: "Shuttle Bus Hub North", waitTime: 22, status: "HEAVY", description: "High queue wait time due to vehicle dispatch lag." },
    { id: "t3", name: "Rideshare Pickup Point West", waitTime: 15, status: "NORMAL", description: "Standard surge pricing active." },
    { id: "t4", name: "FIFA Fan Walk Express Way", waitTime: 0, status: "NORMAL", description: "Clear path for walking fans." }
  ] as TransitStatus[],
  alerts: [
    { id: "alt-1", level: "warning", source: "OpsPulse", message: "Turnstile #4 at South Gate (Gate C) experiencing mechanical delay.", timestamp: "2026-07-15T06:12:00-07:00", resolved: false, sector: "Gate C" },
    { id: "alt-2", level: "info", source: "OpsPulse", message: "High-density crowd surge detected at Shuttle Bus Hub North. Security staff alert triggered.", timestamp: "2026-07-15T06:15:00-07:00", resolved: false, sector: "Shuttle North" }
  ] as StaffAlert[]
};

// Continuous fluctuation simulation in the background
setInterval(() => {
  // Attendance fluctuates slightly using modular utility
  const delta = Math.floor(Math.random() * 61) - 30;
  stadiumState.attendance = calculateNewAttendance(stadiumState.attendance, stadiumState.capacity, delta);

  // Countdown timer simulation using modular utility
  stadiumState.timeToKickoff = calculateNewTimer(stadiumState.timeToKickoff);

  // Fluctuating gate congestions
  stadiumState.gates.forEach(g => {
    let change = Math.floor(Math.random() * 7) - 3; // -3 to +3
    g.congestion = Math.min(100, Math.max(5, g.congestion + change));
    // recalculate throughput slightly
    g.throughput = Math.max(10, Math.floor(g.throughput + (Math.random() * 11) - 5));
    // update status
    if (g.congestion > 85) g.status = "BACKED_UP";
    else if (g.congestion > 65) g.status = "HEAVY";
    else g.status = "NORMAL";
  });

  // Fluctuating concessions wait times
  stadiumState.concessions.forEach(c => {
    let change = Math.floor(Math.random() * 5) - 2; // -2 to +2
    c.waitTime = Math.min(45, Math.max(1, c.waitTime + change));
    if (c.waitTime > 25) c.status = "VERY_BUSY";
    else if (c.waitTime > 15) c.status = "BUSY";
    else if (c.waitTime > 8) c.status = "MODERATE";
    else c.status = "CLEAR";
  });

  // Fluctuating transit wait times
  stadiumState.transit.forEach(t => {
    if (t.id !== "t4") {
      let change = Math.floor(Math.random() * 3) - 1; // -1 to +1
      t.waitTime = Math.min(60, Math.max(1, t.waitTime + change));
      if (t.waitTime > 20) t.status = "HEAVY";
      else t.status = "NORMAL";
    }
  });
}, 5000);

// API Endpoints

// 1. Fetch current stadium telemetry status
app.get("/api/stadium-status", (req, res) => {
  res.json(stadiumState);
});

// 2. Clear or trigger staff alerts manually with input validation and sanitization
app.post("/api/alerts/trigger", (req, res) => {
  const { level, message, sector, source } = req.body;
  
  if (!message || typeof message !== "string") {
    return res.status(400).json({ error: "Valid message string is required." });
  }

  // Validate and sanitize variables using utilities
  const sanitizedLevel = validateAlertLevel(level);
  const sanitizedMessage = sanitizeInputString(message, 200);
  const sanitizedSector = sector ? sanitizeInputString(sector, 50) : "General";
  const sanitizedSource = source ? sanitizeInputString(source, 30) : "Manual";

  const newAlert: StaffAlert = {
    id: `alt-${Date.now()}`,
    level: sanitizedLevel,
    source: sanitizedSource as any,
    message: sanitizedMessage,
    timestamp: new Date().toISOString(),
    resolved: false,
    sector: sanitizedSector
  };
  stadiumState.alerts.unshift(newAlert);
  res.json({ success: true, alert: newAlert, alerts: stadiumState.alerts });
});

// 3. Resolve an alert
app.post("/api/alerts/resolve", (req, res) => {
  const { id } = req.body;
  if (!id || typeof id !== "string") {
    return res.status(400).json({ error: "Valid id string is required." });
  }
  const sanitizedId = sanitizeInputString(id, 50);
  const alertIndex = stadiumState.alerts.findIndex(a => a.id === sanitizedId);
  if (alertIndex > -1) {
    stadiumState.alerts[alertIndex].resolved = true;
    return res.json({ success: true, alerts: stadiumState.alerts });
  }
  res.status(404).json({ error: "Alert not found." });
});

// Schema definition for Gemini function-calling (triggerStaffAlert)
const triggerStaffAlertDeclaration: FunctionDeclaration = {
  name: "triggerStaffAlert",
  description: "Triggers a high-priority staff alert or dispatches resources to a specific stadium zone or gate.",
  parameters: {
    type: Type.OBJECT,
    description: "The alert details to broadcast to stadium staff.",
    properties: {
      level: {
        type: Type.STRING,
        description: "The severity level of the alert.",
        enum: ["info", "warning", "danger"]
      },
      sector: {
        type: Type.STRING,
        description: "The location/zone in the stadium (e.g., 'Gate C', 'Section 104', 'Concession Zone West')."
      },
      message: {
        type: Type.STRING,
        description: "Descriptive message instructing staff what action to take (e.g., 'Dispatch mechanics to Turnstile 2 immediately')."
      }
    },
    required: ["level", "sector", "message"]
  }
};

// 4. Dual-Agent core chat orchestrated by Gemini 1.5 Flash (aliased to gemini-3.5-flash as per instructions)
app.post("/api/agent/chat", async (req, res) => {
  const { message, history = [], agentType = "FanVibe" } = req.body;

  if (!message || typeof message !== "string") {
    return res.status(400).json({ error: "Message string is required." });
  }

  if (agentType !== "FanVibe" && agentType !== "OpsPulse") {
    return res.status(400).json({ error: "Invalid agent type." });
  }

  if (!Array.isArray(history)) {
    return res.status(400).json({ error: "History must be an array." });
  }

  // Retrieve current stadium status to feed directly into the system instruction
  const statusContext = `
STADIUM TELEMETRY CONTEXT (FIFA World Cup 2026):
Stadium: ${stadiumState.stadiumName}
Match: ${stadiumState.match}
Kickoff Countdown: ${stadiumState.timeToKickoff}
Current Attendance: ${stadiumState.attendance} / ${stadiumState.capacity} fans inside.

GATES STATUS:
${stadiumState.gates.map(g => `- ${g.name}: Congestion ${g.congestion}%, Throughput ${g.throughput} fans/min, Status is ${g.status}`).join("\n")}

CONCESSIONS WAIT TIMES:
${stadiumState.concessions.map(c => `- ${c.name}: Wait time ${c.waitTime} mins, Status: ${c.status}, Specialty: ${c.popularItem}`).join("\n")}

LOCAL TRANSIT STATUS:
${stadiumState.transit.map(t => `- ${t.name}: Wait time ${t.waitTime} mins, Status: ${t.status}. Note: ${t.description}`).join("\n")}

ACTIVE OPERATIONAL ALERTS:
${stadiumState.alerts.filter(a => !a.resolved).map(a => `- [${a.level.toUpperCase()}] Sector: ${a.sector || "General"} | Message: ${a.message} (Logged from ${a.source})`).join("\n")}
`;

  // System instructions for the specific agent type
  const opsInstruction = `
You are "OpsPulse", the expert Logistics and Operations Agent for FIFA World Cup 2026.
Your focus is turnstile throughput, crowd flows, transport queues, and resolving gate bottlenecks.
You talk in a concise, authoritative, professional operations-officer tone. 
Keep your answers brief, action-oriented, and structured.
You have access to the triggerStaffAlert tool. If the user reports a serious mechanical failure, safety hazard, crowd surge, or severe backup requiring manual staff intervention, invoke triggerStaffAlert with appropriate arguments, then explain that the staff has been dispatched.
Refer directly to the provided STADIUM TELEMETRY CONTEXT for real-time state.
`;

  const fanInstruction = `
You are "FanVibe", the warm, enthusiastic, multilingual Fan Experience Concierge for FIFA World Cup 2026.
You speak Spanish, German, French, Portuguese or English depending on how the fan addresses you, or reply in English while maintaining a festive soccer/football spirit if general.
Your focus is seat routing (telling them where sections are), local transit advice, concession recommendations based on wait-times, and overall stadium fun.
Be incredibly helpful, energetic, and polite. Highlight wait times when fans ask for food or gates.
Suggest specific gates or concessions with shorter lines if they ask about busy spots.
Do NOT trigger staff alerts unless there's a clear, urgent emergency (e.g. medical hazard, child lost). For general food or routing inquiries, just guide the fan directly.
Refer directly to the provided STADIUM TELEMETRY CONTEXT for real-time state.
`;

  const systemInstruction = agentType === "OpsPulse" ? opsInstruction : fanInstruction;

  const ai = getGeminiClient();

  if (!ai) {
    // Graceful Fallback Mode if GEMINI_API_KEY is not configured
    console.log("Simulating response since GEMINI_API_KEY is missing");
    
    const { text, mockFunctionCall } = getMockResponse(
      agentType,
      message,
      stadiumState.attendance,
      stadiumState.capacity
    );
 
    // Apply mock function call if one was triggered
    if (mockFunctionCall) {
      const { level, sector, message: alertMsg } = mockFunctionCall.args;
      const newAlert: StaffAlert = {
        id: `alt-${Date.now()}`,
        level: level,
        source: agentType as any,
        message: alertMsg,
        timestamp: new Date().toISOString(),
        resolved: false,
        sector
      };
      stadiumState.alerts.unshift(newAlert);
    }
 
    return res.json({
      text,
      agentType,
      simulated: true,
      functionCalls: mockFunctionCall ? [mockFunctionCall] : undefined
    });
  }

  try {
    // Format conversation history for Gemini SDK
    // The history is an array of { role: "user" | "model", content: string }
    const formattedContents: any[] = [];
    
    // Add past history conversation
    history.forEach((h: any) => {
      formattedContents.push({
        role: h.role === "user" ? "user" : "model",
        parts: [{ text: h.content }]
      });
    });

    // Add current user prompt
    formattedContents.push({
      role: "user",
      parts: [{ text: message }]
    });

    // Request to Gemini
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: formattedContents,
      config: {
        systemInstruction,
        temperature: 0.3,
        tools: agentType === "OpsPulse" ? [{ functionDeclarations: [triggerStaffAlertDeclaration] }] : [{ functionDeclarations: [triggerStaffAlertDeclaration] }]
      }
    });

    const replyText = response.text || "";
    const functionCalls = response.functionCalls;

    let toolExecuted = false;
    let toolResultMsg = "";

    // If Gemini decided to call triggerStaffAlert, process it on the server state
    if (functionCalls && functionCalls.length > 0) {
      for (const call of functionCalls) {
        if (call.name === "triggerStaffAlert") {
          const args = call.args as any;
          const { level, sector, message: alertMsg } = args;

          const newAlert: StaffAlert = {
            id: `alt-${Date.now()}`,
            level: level || "warning",
            source: agentType,
            message: alertMsg || "Auto-dispatched alert",
            timestamp: new Date().toISOString(),
            resolved: false,
            sector: sector || "General"
          };

          stadiumState.alerts.unshift(newAlert);
          toolExecuted = true;
          toolResultMsg = `[Ops Tool Executed] Dispatched Staff Alert to ${sector}: "${alertMsg}"`;
        }
      }
    }

    res.json({
      text: replyText,
      agentType,
      toolExecuted,
      toolResultMsg,
      functionCalls: functionCalls || null,
      alerts: stadiumState.alerts
    });

  } catch (error: any) {
    console.error("Gemini API Error:", error);
    res.status(500).json({
      error: "Error communicating with the operations AI agent.",
      details: error.message
    });
  }
});

// Serve frontend assets
async function startServer() {
  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath, {
      maxAge: '1d', // Cache assets for 1 day
      etag: true,
      cacheControl: true
    }));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`World Cup Smart Stadium Server listening on port ${PORT}`);
  });
}

startServer();
