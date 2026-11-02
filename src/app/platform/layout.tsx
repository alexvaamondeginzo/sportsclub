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
        <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">Plataforma</span>
      </AppHeader>
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">{children}</main>
    </>
  );
}
