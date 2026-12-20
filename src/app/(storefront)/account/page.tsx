import { AccountPanel } from "@/components/account/account-panel";
export const metadata = { title: "My account", robots: { index: false, follow: false } };
export default function Page() {
  return (
    <div className="container-luxe max-w-4xl py-12">
      <h1 className="script mb-6 text-center">My account</h1>
      <AccountPanel />
    </div>
  );
}
