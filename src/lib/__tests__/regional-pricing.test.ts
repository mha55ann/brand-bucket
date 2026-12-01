import { describe, expect, it } from "vitest";
import { getMarketPricing } from "../regional-pricing";

describe("regional product pricing", () => {
  const product = { price: 125000, salePrice: 100000, regionalPrices: JSON.stringify({ UK: { price: 5000, salePrice: 4500 }, US: { price: 6500 } }) };
  it("keeps the Pakistan price in PKR", () => {
    expect(getMarketPricing(product, "PK")).toEqual({ price: 125000, salePrice: 100000, currency: "PKR" });
  });
  it("returns GBP and USD local prices", () => {
    expect(getMarketPricing(product, "UK")).toEqual({ price: 5000, salePrice: 4500, currency: "GBP" });
    expect(getMarketPricing(product, "US")).toEqual({ price: 6500, salePrice: null, currency: "USD" });
  });
  it("hides products without a regional price", () => {
    expect(getMarketPricing({ price: 1000, salePrice: null, regionalPrices: "{}" }, "UK")).toBeNull();
  });
  it("fails closed on invalid regional price data", () => {
    expect(getMarketPricing({ price: 1000, salePrice: null, regionalPrices: "broken" }, "US")).toBeNull();
  });
});
