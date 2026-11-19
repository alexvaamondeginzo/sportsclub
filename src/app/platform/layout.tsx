import { Suspense } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requirePlatformAdmin } from "@/core/auth/session";

export default function PlatformLayout({ children }: LayoutProps<"/platform">) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-10 w-64" />}>
      <Guard>{children}</Guard>
    </Suspense>
  );
}

async function Guard({ children }: { children: React.ReactNode }) {
  const user = await requirePlatformAdmin();
  return (
    <>
      <AppHeader email={user.email}>
        <span className="display rounded-md bg-primary px-2.5 py-1.5 text-base leading-none text-primary-foreground">Plataforma</span>
      </AppHeader>
      <main className="mx-auto max-w-[1400px] px-5 pt-14 pb-24 md:px-12 md:pt-20">{children}</main>
    </>
  );
}
