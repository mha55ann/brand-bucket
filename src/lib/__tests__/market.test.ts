import { describe, expect, it } from "vitest";
import { productIsAvailableInMarket } from "../market-visibility";

describe("product market visibility", () => {
  it("shows products only in assigned markets", () => {
    expect(productIsAvailableInMarket('["PK","UK"]', "PK")).toBe(true);
    expect(productIsAvailableInMarket('["PK","UK"]', "UK")).toBe(true);
    expect(productIsAvailableInMarket('["PK","UK"]', "US")).toBe(false);
  });
  it("defaults legacy or missing market values to Pakistan only", () => {
    expect(productIsAvailableInMarket(null, "PK")).toBe(true);
    expect(productIsAvailableInMarket(undefined, "UK")).toBe(false);
  });
  it("fails closed for malformed market data outside Pakistan", () => {
    expect(productIsAvailableInMarket("not-json", "UK")).toBe(false);
    expect(productIsAvailableInMarket("not-json", "PK")).toBe(true);
  });
});
