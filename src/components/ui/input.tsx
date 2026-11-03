import * as React from "react"
import { cn } from "@/lib/utils"

/** Dark text field: a step lighter than the canvas, lit in the club colour on focus (.field). */
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "field h-11 w-full min-w-0 rounded-lg px-3.5 py-1 text-base text-foreground outline-none selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground/70 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 read-only:text-muted-foreground md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Input }
