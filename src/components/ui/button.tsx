import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 font-display text-lg leading-none font-bold tracking-[0.01em] whitespace-nowrap uppercase transition-[background-color,color,box-shadow,opacity] outline-none focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-white disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // White block, black text: the one strong action on a screen.
        default: "bg-white text-black hover:bg-white/80",
        destructive: "text-destructive shadow-[inset_0_0_0_1px_var(--destructive)] hover:bg-destructive hover:text-black",
        // Thin white outline that fills on hover.
        outline: "text-white shadow-[inset_0_0_0_1px_rgb(255_255_255_/_0.5)] hover:bg-white hover:text-black",
        secondary: "bg-white/10 text-white hover:bg-white/20",
        ghost: "text-white/70 hover:text-white",
        link: "font-sans text-base font-medium normal-case text-white underline decoration-white/40 underline-offset-4 hover:decoration-white",
      },
      size: {
        default: "h-12 px-7 has-[>svg]:px-6",
        xs: "h-7 gap-1 px-2.5 text-sm [&_svg:not([class*='size-'])]:size-3",
        sm: "h-9 gap-1.5 px-4 text-base has-[>svg]:px-3.5",
        lg: "h-14 px-9 text-xl has-[>svg]:px-7",
        icon: "size-10",
        "icon-xs": "size-7 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-9",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
