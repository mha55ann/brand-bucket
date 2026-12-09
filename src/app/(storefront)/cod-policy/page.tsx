import { getSettings } from "@/lib/settings";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Cash on Delivery Policy" };

export default async function CodPolicyPage() {
  const settings = await getSettings();
  return (
    <div className="container-luxe max-w-3xl py-14">
      <div className="rounded-[24px] bg-[#111111] p-6 text-white shadow-[0_20px_45px_rgba(0,0,0,0.12)] sm:p-8">
        <h1 className="section-heading mb-6 text-white">Cash on Delivery Policy</h1>
        <div className="flex flex-col gap-4 text-sm leading-relaxed text-white/75">
          <p>{settings.codEnabled ? "Cash on Delivery is available in Pakistan." : "Cash on Delivery is currently unavailable."}</p>
          <p>COD adds PKR 120 to the delivery charge shown at checkout.</p>
          <p>{settings.codAdvancePercent}% is due in advance and the balance is due on delivery. The store confirms any required advance on WhatsApp.</p>
        </div>
      </div>
    </div>
  );
}
