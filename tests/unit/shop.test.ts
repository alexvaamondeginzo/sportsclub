import { describe, expect, it } from "vitest";
import { orderSchema, parseSizes, productSchema } from "@/modules/shop/schemas";

describe("shop", () => {
  it("reads sizes separated by commas, each once and in capitals", () => {
    expect(parseSizes("6, 8,10 ; s, M, m\nXL")).toEqual(["6", "8", "10", "S", "M", "XL"]);
    expect(parseSizes("")).toEqual([]);
  });
  it("needs a name and a valid price", () => {
    const ok = productSchema.safeParse({ slug: "c", name: "Camiseta", price: "24,90", sizes: "S, M", personalization: "on" });
    expect(ok.success && ok.data).toMatchObject({ price: 2490, sizes: ["S", "M"], personalization: true });
    expect(productSchema.safeParse({ slug: "c", name: "", price: "10" }).success).toBe(false);
    expect(productSchema.safeParse({ slug: "c", name: "X", price: "0" }).success).toBe(false);
  });
  it("orders between 1 and 10 units", () => {
    const base = { slug: "c", playerId: "6f1c1c55-0000-4000-8000-000000000001", productId: "6f1c1c55-0000-4000-8000-000000000002" };
    expect(orderSchema.safeParse({ ...base, quantity: "2" }).success).toBe(true);
    expect(orderSchema.safeParse({ ...base, quantity: "11" }).success).toBe(false);
  });
});
