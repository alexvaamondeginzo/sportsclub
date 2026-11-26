import { Suspense } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireSchool } from "@/modules/institutions/access";

export default function SchoolLayout({ children, params }: LayoutProps<"/centro/[schoolId]">) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-10 w-64" />}>
      <Shell params={params}>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children, params }: { children: React.ReactNode; params: LayoutProps<"/centro/[schoolId]">["params"] }) {
  const { schoolId } = await params;
  const ctx = await requireSchool(schoolId);
  return (
    <>
      <AppHeader email={ctx.email}>
        <span className="display hidden rounded-md bg-primary px-2.5 py-1.5 text-base leading-none text-primary-foreground sm:inline">Centro</span>
      </AppHeader>
      <main className="mx-auto grid max-w-[1400px] gap-16 px-5 pt-14 pb-24 md:px-12">{children}</main>
    </>
  );
}
