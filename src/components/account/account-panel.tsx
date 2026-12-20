"use client";

import { GuestOrders } from "./guest-orders";
import { BoutiqueLoading } from "@/components/ui/boutique-loading";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { formatPaise } from "@/lib/money";
import { useCartStore, type CartLine } from "@/lib/cart-store";
type Order = {
  id: string;
  number: string;
  status: string;
  payment: string;
  total: number;
  currency: string;
  placed: string;
  updated: string;
};
type Overview = {
  account: { id: string; name: string; email: string };
  orders: Order[];
  bag: CartLine[];
  market: string;
};
export function AccountPanel() {
  const hasBag = useCartStore((state) => state.lines.length > 0);
  const [data, setData] = useState<Overview | null>(null),
    [ready, setReady] = useState(false),
    [register, setRegister] = useState(false),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/customer/account", { cache: "no-store" });
      if (r.status === 401) {
        setData(null);
        return;
      }
      if (!r.ok) throw Error();
      const account: Overview = await r.json();
      const order = new URLSearchParams(location.search).get("order");
      const saved = JSON.parse(sessionStorage.getItem("bb-hosted-bag") || "null");
      if (
        saved &&
        order === saved.number &&
        account.orders.some((o) => o.number === order && o.payment === "FULLY_PAID")
      ) {
        const lines = useCartStore
          .getState()
          .lines.map(({ productId, variantId, quantity }) => ({ productId, variantId, quantity }));
        if (JSON.stringify(lines) === JSON.stringify(saved.items)) useCartStore.getState().clear();
        sessionStorage.removeItem("bb-hosted-bag");
        sessionStorage.removeItem("card-attempt");
      }
      setData(account);
    } catch {
      setMessage("Unable to load your account. Please try again.");
    } finally {
      setReady(true);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  async function sign(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    const values = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const r = await fetch("/api/customer/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, action: register ? "register" : "login" }),
      });
      if (!r.ok) throw Error((await r.json()).error);
      window.dispatchEvent(new Event("bb-account-login"));
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Please retry.");
    } finally {
      setBusy(false);
    }
  }
  const field = "boutique-input block w-full mt-1";
  return (
    <div className="grid gap-5">
      {!ready ? (
        <BoutiqueLoading label="Loading your account" />
      ) : !data ? (
        <>
          <GuestOrders />
          <form className="boutique-panel mx-auto grid w-full gap-4 max-w-md p-6 sm:p-8" onSubmit={sign}>
            <Link
              href={hasBag ? "/checkout" : "/shop"}
              className="text-center text-lagoon underline underline-offset-4"
            >
              {hasBag ? "Checkout as a guest" : "Shop without an account"}
            </Link>
            <h2 className="text-xl">{register ? "Create account" : "Sign in"}</h2>
            {register && (
              <>
                <label>
                  Full name
                  <input className={field} autoComplete="name" name="fullName" required minLength={2} />
                </label>
                <label>
                  Mobile number
                  <input className={field} autoComplete="tel" name="mobile" type="tel" required />
                </label>
              </>
            )}
            <label>
              Email
              <input className={field} required name="email" type="email" autoComplete="email" />
            </label>
            <label>
              Password {register && "(at least 12 characters)"}
              <input
                className={field}
                required
                name="password"
                type="password"
                autoComplete={register ? "new-password" : "current-password"}
                minLength={register ? 12 : 1}
              />
            </label>
            <button disabled={busy} className="boutique-action p-3">
              {register ? "Create account" : "Sign in"}
            </button>
            <button type="button" className="underline" onClick={() => setRegister(!register)}>
              {register ? "Already registered? Sign in" : "Create an account"}
            </button>
          </form>
        </>
      ) : (
        <>
          <div className="flex gap-4 items-center flex-wrap">
            <strong>{data.account.name}</strong>
            <span>{data.account.email}</span>
            <button
              type="button"
              className="underline"
              onClick={async () => {
                const r = await fetch("/api/customer/session", { method: "DELETE" });
                if (r.ok) {
                  setData(null);
                  setMessage("");
                  window.dispatchEvent(new Event("bb-account-logout"));
                }
              }}
            >
              Sign out
            </button>
          </div>
          <section className="boutique-panel p-5">
            <h2 className="text-xl">Saved bag · {data.market}</h2>
            {data.bag.length ? (
              <>
                <p>{data.bag.map((l) => l.name + " × " + l.quantity).join(", ")}</p>
                <button
                  className="underline"
                  onClick={() => {
                    if (
                      useCartStore.getState().lines.length &&
                      !window.confirm("Replace the current bag with your saved items?")
                    )
                      return;
                    useCartStore.setState({ lines: data.bag, isDrawerOpen: true });
                  }}
                >
                  Restore saved bag
                </button>
              </>
            ) : (
              <p>No available saved items in this market.</p>
            )}{" "}
            <Link className="underline" href="/checkout">
              Continue to checkout
            </Link>
          </section>
          <section>
            <div className="flex justify-between">
              <h2 className="text-xl">Orders and tracking</h2>
              <button className="underline" onClick={load}>
                Refresh status
              </button>
            </div>
            {!data.orders.length && <p>No orders yet.</p>}
            {data.orders.map((o) => (
              <article className="border-b py-4" key={o.id}>
                <h3 className="font-medium">
                  {o.number} · {formatPaise(o.total, o.currency)}
                </h3>
                <p>
                  {o.status.replaceAll("_", " ")} · Payment: {o.payment.replaceAll("_", " ")}
                </p>
                <small>Updated {new Date(o.updated).toLocaleString()}</small>
              </article>
            ))}
          </section>
        </>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
