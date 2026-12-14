import { Navbar } from "@/components/Navbar";
import { ShopkeeperAuthForm } from "@/components/ShopkeeperAuthForm";

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1">
        <ShopkeeperAuthForm defaultMode="register" />
      </main>
    </div>
  );
}
