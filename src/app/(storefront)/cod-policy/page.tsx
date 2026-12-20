import { getSettings } from "@/lib/settings";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Cash on Delivery Policy" };

export default async function CodPolicyPage() {
  const settings = await getSettings();
  return (
    <div className="container-luxe max-w-3xl py-14">
      <div className="boutique-panel p-6 sm:p-10">
        <h1 className="section-heading mb-6 text-cocoa">Cash on Delivery Policy</h1>
        <div className="flex flex-col gap-4 text-sm leading-relaxed text-espresso">
          <p>{settings.codEnabled ? "Cash on Delivery is available in Pakistan." : "Cash on Delivery is currently unavailable."}</p>
          <p>COD adds PKR 120 to the delivery charge shown at checkout.</p>
          <p>{settings.codAdvancePercent}% is due in advance and the balance is due on delivery. The store confirms any required advance on WhatsApp.</p>
        </div>
      </div>
    </div>
  );
}
