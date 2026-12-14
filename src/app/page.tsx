import { Navbar } from "@/components/Navbar";
import { LandingPageClient } from "@/components/LandingPageClient";
import { getShopSession } from "@/lib/auth/session";

export default async function HomePage() {
  const session = await getShopSession();

  return (
    <div className="min-h-screen flex flex-col bg-[#fbfbf8]">
      <Navbar shopName={session?.shopName} shopId={session?.shopId} />
      <main className="flex-1">
        <LandingPageClient sessionShopId={session?.shopId} />
      </main>
    </div>
  );
}
