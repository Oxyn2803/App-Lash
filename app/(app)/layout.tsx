import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { dataMode } from "@/lib/db";
import { getSnapshot } from "@/lib/services/snapshot";
import { AppHeader } from "@/components/app-header";
import { BottomNav, Sidebar } from "@/components/nav";
import { SetupNotice } from "@/components/setup-notice";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const mode = dataMode();
  if (mode === "unconfigured") redirect("/login");
  const session = await requireSession();
  const { settings } = await getSnapshot();
  return (
    <div className="min-h-dvh">
      <Sidebar business={settings.business_name} />
      <div className="lg:pl-64 xl:pl-72">
        <AppHeader business={settings.business_name} email={session.email} localMode={mode === "local"} />
        <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:pb-12">
          {mode === "local" && <SetupNotice />}
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
