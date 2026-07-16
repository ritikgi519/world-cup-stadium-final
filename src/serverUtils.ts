/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Sanitizes input strings to prevent cross-site scripting (XSS) or parameter injection.
 */
export function sanitizeInputString(val: unknown, maxLen = 200): string {
  if (typeof val !== "string") return "";
  return val
    .replace(/[<>]/g, "")
    .trim()
    .substring(0, maxLen);
}

/**
 * Validates and falls back to a safe severity level for staff alerts.
 */
export function validateAlertLevel(level: unknown): "info" | "warning" | "danger" {
  const allowed = ["info", "warning", "danger"];
  if (typeof level === "string" && allowed.includes(level)) {
    return level as "info" | "warning" | "danger";
  }
  return "info";
}

/**
 * Calculates attendance fluctuation, keeping it within bounds [70000, capacity].
 */
export function calculateNewAttendance(current: number, capacity: number, delta: number): number {
  return Math.min(capacity, Math.max(70000, current + delta));
}

/**
 * Decrements the HH:MM:SS timer by one second, resetting to 02:00:00 (7200 sec) if it reaches zero.
 */
export function calculateNewTimer(currentTimeToKickoff: string): string {
  const parts = currentTimeToKickoff.split(":").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) {
    return "01:15:00";
  }
  const [h, m, s] = parts;
  let totalSec = h * 3600 + m * 60 + s - 1;
  if (totalSec <= 0) {
    totalSec = 7200;
  }
  const nh = Math.floor(totalSec / 3600);
  const nm = Math.floor((totalSec % 3600) / 60);
  const ns = totalSec % 60;
  return [
    String(nh).padStart(2, '0'),
    String(nm).padStart(2, '0'),
    String(ns).padStart(2, '0')
  ].join(":");
}

/**
 * Generates structured, realistic mock responses for the conversational agents
 * when the Gemini API Key is not set.
 */
export function getMockResponse(
  agentType: "FanVibe" | "OpsPulse",
  message: string,
  attendance: number,
  capacity: number
): { text: string; mockFunctionCall?: any } {
  const msgLower = message.toLowerCase();
  let text = "";
  let mockFunctionCall: any = null;

  if (agentType === "OpsPulse") {
    if (msgLower.includes("gate") || msgLower.includes("congestion") || msgLower.includes("backed up")) {
      text = `**[OpsPulse Logistics Protocol]** Gates A (North) and C (South) are currently experiencing congestion levels of 82% and 91% respectively. Throughput is falling at Gate C. \n\n*Action advised*: Please route incoming fan streams to East Gate (Gate B) or West Gate (Gate D) which are both operating smoothly under 45% load.`;
    } else if (
      msgLower.includes("alert") ||
      msgLower.includes("emergency") ||
      msgLower.includes("staff") ||
      msgLower.includes("leak") ||
      msgLower.includes("stuck")
    ) {
      mockFunctionCall = {
        name: "triggerStaffAlert",
        args: {
          level: "danger",
          sector: "Sector 104 Concession",
          message: "OpsPulse Alert: Automated trigger due to user report of operational bottleneck/issue."
        }
      };
      text = `**[OpsPulse Alert Protocol]** I have initiated an operational dispatch alert. Staff has been notified to respond to the Sector/Zone requested. Let's monitor the telemetry dashboards.`;
    } else {
      const percentage = Math.round((attendance / capacity) * 100);
      text = `**[OpsPulse Logistics Protocol]** Operations center active. I am monitoring 80,000 live data points. Total stadium occupancy is currently at ${attendance} / ${capacity} (${percentage}%). All sectors report nominal power grids. How can I assist with crowd management?`;
    }
  } else {
    // FanVibe agent
    if (msgLower.includes("taco") || msgLower.includes("hungry") || msgLower.includes("food") || msgLower.includes("burger")) {
      text = `¡Hola fanático! 🌮 If you're feeling hungry, I highly recommend checking out **Section 112 - Taco Fiesta** for their famous Al Pastor Street Tacos! The wait time there is only **4 minutes**! Avoid Rio Carnes Churrasco at Section 220, as they have a wait of **28 minutes** right now. Enjoy your meal!`;
    } else if (
      msgLower.includes("go home") ||
      msgLower.includes("transit") ||
      msgLower.includes("metro") ||
      msgLower.includes("bus") ||
      msgLower.includes("shuttle")
    ) {
      text = `Hallo! 🚇 For your trip home, Metro Line 1 is operating fully with trains every 3 minutes. However, the Shuttle Bus Hub North is currently backed up with a **22-minute** wait. I recommend utilizing the Metro or taking the FIFA Fan Walk Express Way for a clear path! Gute Reise!`;
    } else if (msgLower.includes("seat") || msgLower.includes("route") || msgLower.includes("where is")) {
      text = `Willkommen! 🏟️ To find your seat, head towards the gate indicated on your digital ticket:
- Lower bowl (Sections 100-199): Use Gates B and D.
- Upper tiers (Sections 200+): Use Gates A and C.
Currently, Gate B has the lowest congestion at 45%. Head there for a stress-free entry!`;
    } else {
      text = `Welcome to the FIFA World Cup 2026 Smart Stadium! 🏆 ¡Bienvenidos! I am **FanVibe**, your multilingual virtual concierge. 

I can assist you with:
- 🗺️ **Routing & Seat Access**: Finding the quickest gate.
- 🍔 **Smart Concessions**: Current queue wait times and best specialties.
- 🚇 **Transit Hub updates**: Real-time subway and shuttle schedules.

Tell me, what section is on your ticket or what are you craving?`;
    }
  }

  return { text, mockFunctionCall };
}
