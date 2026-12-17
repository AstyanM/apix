import { describe, expect, it } from "vitest";
import {
  formatPercent,
  questionStatusLabel,
  roleLabel,
  urgencyLabel,
  visibilityLabel,
} from "./formatters";

describe("formatters", () => {
  it("formats percentages cleanly", () => {
    expect(formatPercent(0.854)).toBe("85%");
    expect(formatPercent(0.7)).toBe("70%");
  });

  it("maps visibility, urgency, roles and question statuses to English labels", () => {
    expect(visibilityLabel("public")).toBe("Public");
    expect(visibilityLabel("summary_only")).toBe("Summary only");
    expect(visibilityLabel("restricted")).toBe("Restricted (ACL)");
    expect(urgencyLabel("critical")).toBe("Critical urgency");
    expect(roleLabel("intern")).toBe("Intern");
    expect(questionStatusLabel("resolved")).toBe("Resolved");
    expect(questionStatusLabel("rerouted")).toBe("Rerouted");
  });
});
