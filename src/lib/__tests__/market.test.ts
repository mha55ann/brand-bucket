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

import { POST as setMarket } from "@/app/api/market/route";
import { storefrontMarket } from "../market-types";

describe("Pakistan-only storefront", () => {
  it.each(["UK","US","uk","unknown",null])("rejects %s and ignores stale preferences", async market => {
    expect(storefrontMarket(market)).toBe("PK");
    const response = await setMarket(new Request("https://shop.example/api/market", {
      method:"POST", body:JSON.stringify({market})
    }));
    expect(response.status).toBe(400);
    expect(response.headers.has("set-cookie")).toBe(false);
  });
  it("still accepts Pakistan", async () => {
    const response = await setMarket(new Request("https://shop.example/api/market", {
      method:"POST", body:JSON.stringify({market:"PK"})
    }));
    expect(await response.json()).toEqual({market:"PK"});
  });
});
