import type { Metadata } from "next";
export const metadata: Metadata = { title: "FAQ" };

const faqs = [
  { q: "How do I place an order?", a: "Browse our collection, add items to your bag, and proceed to checkout. After you place your order, you'll be redirected to WhatsApp to confirm details and payment directly with us." },
  { q: "Is Cash on Delivery available?", a: "See our COD policy for availability, fees and the current advance requirement." },
  { q: "Do I need to create an account to order?", a: "Yes. Register or sign in with your email and password during checkout." },
  { q: "How long does delivery take?", a: "Most orders arrive within 5–7 business days across Pakistan, though remote areas may take a little longer. See our Shipping Information page for details." },
  { q: "Can I return or exchange an item?", a: "Yes, for damaged, defective, or incorrect items — message us on WhatsApp within 3 days of delivery. See our Returns Policy for full details." },
  { q: "Is my payment information safe?", a: "For online payment, upload your receipt at checkout. Store administrators review it privately." },
];

export default function FaqPage() {
  return (
    <div className="container-luxe max-w-3xl py-14">
      <div className="boutique-panel p-6 sm:p-10">
        <h1 className="section-heading mb-6 text-cocoa">Frequently Asked Questions</h1>
        <div className="flex flex-col divide-y divide-rose/40">
          {faqs.map((f) => (
            <details key={f.q} className="group py-4">
              <summary className="cursor-pointer list-none text-sm font-medium marker:content-none text-cocoa">{f.q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-espresso">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </div>
  );
}
