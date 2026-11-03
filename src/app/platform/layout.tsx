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
        <span className="rounded-full bg-white/[0.07] px-2.5 py-0.5 text-xs font-medium text-muted-foreground">Plataforma</span>
      </AppHeader>
      <main className="mx-auto max-w-6xl px-4 pt-12 pb-20 sm:px-8 sm:pt-16">{children}</main>
    </>
  );
}
