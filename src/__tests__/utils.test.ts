import { describe, test, expect } from "vitest";
import {
  getLevelBadgeName,
  calcPercentage,
  getCongestionColorClasses,
  getWaitTimeColorClasses,
} from "../utils";

describe("Utility functions test suite", () => {
  test("getLevelBadgeName formats levels correctly", () => {
    expect(getLevelBadgeName("danger")).toBe("CRITICAL");
    expect(getLevelBadgeName("warning")).toBe("WARNING");
    expect(getLevelBadgeName("info")).toBe("INFO");
    expect(getLevelBadgeName("random")).toBe("INFO");
    expect(getLevelBadgeName("")).toBe("INFO");
  });

  test("calcPercentage calculates percentages safely", () => {
    expect(calcPercentage(50, 200)).toBe(25);
    expect(calcPercentage(10, 0)).toBe(0);
    expect(calcPercentage(0, 100)).toBe(0);
    expect(calcPercentage(-5, 100)).toBe(-5);
    expect(calcPercentage(100, -10)).toBe(0);
  });

  test("getCongestionColorClasses maps percentages to Tailwind classes", () => {
    // Critical bounds
    const critical1 = getCongestionColorClasses(85);
    expect(critical1.text).toBe("text-red-400");
    const critical2 = getCongestionColorClasses(100);
    expect(critical2.text).toBe("text-red-400");

    // Warning bounds
    const warning1 = getCongestionColorClasses(65);
    expect(warning1.text).toBe("text-amber-400");
    const warning2 = getCongestionColorClasses(84);
    expect(warning2.text).toBe("text-amber-400");

    // Nominal/Safe bounds
    const safe1 = getCongestionColorClasses(0);
    expect(safe1.text).toBe("text-emerald-400");
    const safe2 = getCongestionColorClasses(64);
    expect(safe2.text).toBe("text-emerald-400");
    const safeNegative = getCongestionColorClasses(-10);
    expect(safeNegative.text).toBe("text-emerald-400");
  });

  test("getWaitTimeColorClasses maps minutes to status labels", () => {
    const busy1 = getWaitTimeColorClasses(20);
    expect(busy1.label).toBe("VERY BUSY");
    expect(busy1.text).toBe("text-red-400");

    const busy2 = getWaitTimeColorClasses(50);
    expect(busy2.label).toBe("VERY BUSY");

    const mod1 = getWaitTimeColorClasses(12);
    expect(mod1.label).toBe("MODERATE");
    expect(mod1.text).toBe("text-amber-400");

    const mod2 = getWaitTimeColorClasses(19);
    expect(mod2.label).toBe("MODERATE");

    const clear1 = getWaitTimeColorClasses(0);
    expect(clear1.label).toBe("CLEAR");
    expect(clear1.text).toBe("text-emerald-400");

    const clear2 = getWaitTimeColorClasses(11);
    expect(clear2.label).toBe("CLEAR");
  });
});
