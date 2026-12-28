import { describe, expect, it } from "vitest";
import { getPaymentDisplayStatus } from "./payment.labels";

const TODAY = "2026-03-15";

describe("getPaymentDisplayStatus", () => {
  it.each([
    ["PENDING", "2026-03-14", "OVERDUE"],
    ["PENDING", "2026-03-15", "PENDING"],
    ["PENDING", "2026-03-16", "PENDING"],
    ["PAID", "2026-03-01", "PAID"],
    ["CANCELED", "2026-03-01", "CANCELED"],
  ])("%s com vencimento em %s vira %s", (status, due_date, expected) => {
    expect(getPaymentDisplayStatus({ status, due_date }, TODAY)).toBe(expected);
  });
});
