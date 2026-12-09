import { AccountPanel } from "@/components/account/account-panel";
export const metadata = { title: "My account", robots: { index: false, follow: false } };
export default function Page() {
  return (
    <main className="container-luxe py-12">
      <h1 className="section-heading mb-6">My account</h1>
      <AccountPanel />
    </main>
  );
}
