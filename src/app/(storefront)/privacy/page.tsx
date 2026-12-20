import type { Metadata } from "next";
export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <div className="container-luxe max-w-3xl py-14">
      <div className="boutique-panel p-6 sm:p-10">
        <h1 className="section-heading mb-6 text-cocoa">Privacy Policy</h1>
        <div className="flex flex-col gap-4 text-sm leading-relaxed text-espresso">
          <p>
            Brand Bucket uses your email, name, contact numbers and delivery address to process your order.
          </p>
          <p>
            We do not sell, rent, or share your personal information with third parties for marketing
            purposes. Your details are used solely to fulfill your order and communicate with you about it,
            primarily over WhatsApp.
          </p>
          <p>
            Your bag stays in browser storage. A secure guest cookie lets us restore your bag and show guest
            order status in My Account on this browser. Guest recovery records expire after 30 days. Clearing
            cookies removes access.
          </p>
          <p>
            If you choose to save contact and delivery details, we store them on our server for up to seven
            days. Anyone using this browser may see them. Uncheck the box at checkout or use Forget this
            browser in My Account to remove saved details. Submitted orders remain on file.
          </p>
          <p>
            We record guest checkout activity and WhatsApp clicks for up to 30 days, including items, market
            and time. The activity dashboard does not show saved addresses or phone numbers. WhatsApp receives
            the bag summary when you open the link. You choose whether to send it.
          </p>
          <p>
            Payment receipts uploaded at checkout are stored privately for staff verification. Please crop
            unrelated financial information before uploading.
          </p>
          <p>
            You may request that we delete your personal data at any time by messaging us on WhatsApp, subject
            to any records we&apos;re required to retain for accounting or legal purposes.
          </p>
        </div>
      </div>
    </div>
  );
}
