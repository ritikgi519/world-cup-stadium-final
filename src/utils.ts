/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Returns a human-readable priority badge name.
 */
export function getLevelBadgeName(level: "info" | "warning" | "danger" | string): string {
  switch (level) {
    case "danger":
      return "CRITICAL";
    case "warning":
      return "WARNING";
    case "info":
    default:
      return "INFO";
  }
}

/**
 * Safely calculates percentage to avoid NaN or division by zero.
 */
export function calcPercentage(current: number, total: number): number {
  if (!total || total <= 0) return 0;
  return Math.round((current / total) * 100);
}

/**
 * Returns text color and background color classes for congestion level.
 */
export function getCongestionColorClasses(congestion: number): {
  text: string;
  bg: string;
  border: string;
} {
  if (congestion >= 85) {
    return {
      text: "text-red-400",
      bg: "bg-red-500/10",
      border: "border-red-500/30",
    };
  } else if (congestion >= 65) {
    return {
      text: "text-amber-400",
      bg: "bg-amber-500/10",
      border: "border-amber-500/30",
    };
  } else {
    return {
      text: "text-emerald-400",
      bg: "bg-emerald-500/10",
      border: "border-emerald-500/30",
    };
  }
}

/**
 * Returns text and label color for concession wait times.
 */
export function getWaitTimeColorClasses(minutes: number): {
  text: string;
  label: string;
} {
  if (minutes >= 20) {
    return { text: "text-red-400", label: "VERY BUSY" };
  } else if (minutes >= 12) {
    return { text: "text-amber-400", label: "MODERATE" };
  } else {
    return { text: "text-emerald-400", label: "CLEAR" };
  }
}
