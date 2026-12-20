import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { checkoutActivity } from "@/server/guest";
import { formatPaise } from "@/lib/money";

export const dynamic = "force-dynamic";
type Line = {
  name: string;
  size: string | null;
  color: string | null;
  quantity: number;
  unitPrice: number;
  currency: string;
};
export default async function Checkouts() {
  if (!(await auth())?.user) redirect("/admin/login");
  const [abandoned, clicks] = await Promise.all([checkoutActivity("checkout"), checkoutActivity("whatsapp")]);
  return (
    <div className="grid gap-7">
      <header>
        <h1 className="font-display text-3xl">Guest checkouts</h1>
        <p className="mt-2 text-sm">
          Latest 100 entries per list from the last 30 days. Times are in Pakistan time.
        </p>
      </header>
      {[
        {
          title: "Abandoned checkouts",
          description:
            "No website order or WhatsApp handoff after 30 minutes of checkout inactivity. Returning to checkout resets the timer.",
          rows: abandoned,
        },
        {
          title: "WhatsApp requests",
          description:
            "These are clicks to open a chat. Confirm the message and order in WhatsApp before fulfilment.",
          rows: clicks,
        },
      ].map((group) => (
        <section key={group.title} className="rounded-xl border bg-white p-5">
          <h2 className="text-xl font-medium">
            {group.title} ({group.rows.length})
          </h2>
          <p className="my-3 text-sm text-charcoal/75">{group.description}</p>
          {!group.rows.length && <p className="py-5 text-sm">No activity yet.</p>}
          {group.rows.map((row, i) => {
            const lines: Line[] = JSON.parse(row.payload);
            return (
              <article className="grid gap-2 border-t py-4 text-sm sm:grid-cols-[12rem_1fr_auto]" key={i}>
                <p>
                  {new Date(row.updated).toLocaleString("en-GB", {
                    timeZone: "Asia/Karachi",
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}{" "}
                  · {row.market}
                </p>
                <ul>
                  {lines.map((l, j) => (
                    <li key={j}>
                      {l.quantity} × {[l.name, l.size, l.color].filter(Boolean).join(" · ")}
                    </li>
                  ))}
                </ul>
                <span>
                  {formatPaise(
                    lines.reduce((n, l) => n + l.quantity * l.unitPrice, 0),
                    lines[0]?.currency,
                  )}
                </span>
              </article>
            );
          })}
        </section>
      ))}
    </div>
  );
}
