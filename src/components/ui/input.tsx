import * as React from "react"
import { cn } from "@/lib/utils"

/** Text field: no box, a single underline that turns white on focus (.field). */
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "field h-12 w-full min-w-0 px-0 py-2 text-base text-white outline-none selection:bg-white selection:text-black file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-white placeholder:text-white/35 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 read-only:text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

export { Input }
