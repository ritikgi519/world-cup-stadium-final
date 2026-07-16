import { describe, test, expect } from "vitest";
import {
  sanitizeInputString,
  validateAlertLevel,
  calculateNewAttendance,
  calculateNewTimer,
  getMockResponse,
} from "../serverUtils";

describe("Server Utilities Test Suite", () => {
  test("sanitizeInputString strips HTML brackets, trims, and restricts length", () => {
    expect(sanitizeInputString("<script>alert(1)</script>")).toBe("scriptalert(1)/script");
    expect(sanitizeInputString("   clean message   ")).toBe("clean message");
    expect(sanitizeInputString("12345", 3)).toBe("123");
    expect(sanitizeInputString(null)).toBe("");
  });

  test("validateAlertLevel validates alert levels", () => {
    expect(validateAlertLevel("danger")).toBe("danger");
    expect(validateAlertLevel("warning")).toBe("warning");
    expect(validateAlertLevel("info")).toBe("info");
    expect(validateAlertLevel("invalid-level")).toBe("info");
    expect(validateAlertLevel(undefined)).toBe("info");
  });

  test("calculateNewAttendance updates attendance within constraints", () => {
    expect(calculateNewAttendance(75000, 80000, 100)).toBe(75100);
    expect(calculateNewAttendance(79980, 80000, 50)).toBe(80000); // Caps at capacity
    expect(calculateNewAttendance(70010, 80000, -50)).toBe(70000); // Floored at 70000
  });

  test("calculateNewTimer decrements countdown or resets to 7200 seconds", () => {
    expect(calculateNewTimer("01:15:00")).toBe("01:14:59");
    expect(calculateNewTimer("00:00:02")).toBe("00:00:01");
    expect(calculateNewTimer("00:00:01")).toBe("02:00:00"); // Resets
    expect(calculateNewTimer("invalid")).toBe("01:15:00"); // Fallback
  });

  describe("getMockResponse generates accurate rule-based responses", () => {
    test("OpsPulse responds to gates and congestion query", () => {
      const res = getMockResponse("OpsPulse", "Are gates congested?", 75000, 80000);
      expect(res.text).toContain("[OpsPulse Logistics Protocol]");
      expect(res.text).toContain("Gates A (North) and C (South)");
      expect(res.mockFunctionCall).toBeNull();
    });

    test("OpsPulse triggers function call for emergency/alert query", () => {
      const res = getMockResponse("OpsPulse", "There is a water leak emergency!", 75000, 80000);
      expect(res.text).toContain("[OpsPulse Alert Protocol]");
      expect(res.mockFunctionCall).not.toBeNull();
      expect(res.mockFunctionCall.name).toBe("triggerStaffAlert");
      expect(res.mockFunctionCall.args.level).toBe("danger");
    });

    test("OpsPulse returns general logistics status", () => {
      const res = getMockResponse("OpsPulse", "How is everything running?", 76000, 80000);
      expect(res.text).toContain("76000 / 80000");
      expect(res.mockFunctionCall).toBeNull();
    });

    test("FanVibe recommends tacos at short-wait concessions", () => {
      const res = getMockResponse("FanVibe", "I want some food please", 75000, 80000);
      expect(res.text).toContain("Taco Fiesta");
      expect(res.text).toContain("4 minutes");
    });

    test("FanVibe routes home via metro", () => {
      const res = getMockResponse("FanVibe", "What is the best way to transit home?", 75000, 80000);
      expect(res.text).toContain("Metro Line 1");
    });

    test("FanVibe assists with general seating query", () => {
      const res = getMockResponse("FanVibe", "Where is my seat section 104?", 75000, 80000);
      expect(res.text).toContain("digital ticket");
    });

    test("FanVibe has a welcoming default concierge reply", () => {
      const res = getMockResponse("FanVibe", "Hello!", 75000, 80000);
      expect(res.text).toContain("Welcome to the FIFA World Cup 2026");
    });
  });
});
