import { describe, expect, it } from "vitest";
import { formatTyping, isoToDisplay, parseDate } from "@/components/forms/date-field";

describe("dates as dd/mm/aaaa", () => {
  it("shows yyyy-mm-dd as dd/mm/aaaa", () => {
    expect(isoToDisplay("2026-11-05")).toBe("05/11/2026");
    expect(isoToDisplay("")).toBe("");
  });

  it("reads Spanish and ISO dates, and only real ones", () => {
    expect(parseDate("05/11/2026")).toBe("2026-11-05");
    expect(parseDate("5/1/2014")).toBe("2014-01-05");
    expect(parseDate("2014-01-15")).toBe("2014-01-15");
    expect(parseDate("31/02/2014")).toBeNull();
    expect(parseDate("29/02/2024")).toBe("2024-02-29");
    expect(parseDate("11/05")).toBeNull();
    expect(parseDate("")).toBeNull();
  });

  it("adds the slashes while typing digits", () => {
    expect(formatTyping("0")).toBe("0");
    expect(formatTyping("051")).toBe("05/1");
    expect(formatTyping("05112026")).toBe("05/11/2026");
    expect(formatTyping("0511202699")).toBe("05/11/2026");
    expect(formatTyping("5/1/2014")).toBe("5/1/2014");
    expect(formatTyping("2014-01-15")).toBe("2014-01-15");
    // Typing digit by digit over the slashes it added itself.
    expect(formatTyping("15/01")).toBe("15/01");
    expect(formatTyping("15/012")).toBe("15/01/2");
    expect(formatTyping("15/01/")).toBe("15/01");
    expect(formatTyping("05/1/2014")).toBe("05/1/2014");
  });
});
