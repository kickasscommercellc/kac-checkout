import { describe, it, expect, beforeEach, vi } from "vitest";
import { tmtCheckTransaction } from "../lib/tmt";

const tx = (over: Record<string, unknown> = {}) => ({ id: 77, status: "complete", total: 12018, currencies: "USD", channels: "123", transaction_types: "purchase", bookings: [{ id: 5 }], ...over });

function mockFetch(transaction: unknown, booking: unknown = { id: 5, reference: "SXM-1" }) {
  globalThis.fetch = vi.fn(async (url: string) => {
    const body = String(url).includes("/bookings/") ? booking : transaction;
    return new Response(JSON.stringify(body), { status: 200 });
  }) as any;
}

describe("tmtCheckTransaction", () => {
  beforeEach(() => {
    process.env.TMT_SITE_PATH = "site";
    process.env.TMT_API_TOKEN = "x";
    process.env.TMT_CHANNEL_ID = "123";
  });
  const expectArgs = { amount: 120.18, currency: "USD", reference: "SXM-1" };

  it("accepts a complete purchase for our booking", async () => {
    mockFetch(tx());
    expect((await tmtCheckTransaction("77", expectArgs)).state).toBe("complete");
  });
  it("reports pending (3DS not finished)", async () => {
    mockFetch(tx({ status: "pending" }));
    expect((await tmtCheckTransaction("77", expectArgs)).state).toBe("pending");
  });
  it("reports failed", async () => {
    mockFetch(tx({ status: "failed" }));
    expect((await tmtCheckTransaction("77", expectArgs)).state).toBe("failed");
  });
  it("rejects a wrong amount", async () => {
    mockFetch(tx({ total: 100 }));
    expect((await tmtCheckTransaction("77", expectArgs)).state).toBe("mismatch");
  });
  it("rejects an authorisation", async () => {
    mockFetch(tx({ transaction_types: "authorize" }));
    expect((await tmtCheckTransaction("77", expectArgs)).state).toBe("mismatch");
  });
  it("rejects a transaction from another booking", async () => {
    mockFetch(tx(), { id: 5, reference: "SXM-OTHER" });
    expect((await tmtCheckTransaction("77", expectArgs)).state).toBe("mismatch");
  });
  it("rejects a non-numeric id", async () => {
    mockFetch(tx());
    expect((await tmtCheckTransaction("../x", expectArgs)).state).toBe("mismatch");
  });
});
