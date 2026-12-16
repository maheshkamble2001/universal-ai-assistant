import { cn } from "../../lib/utils";

export default function Select({ className = "", children, ...props }) {
  return <select className={cn("min-h-10 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-60", className)} {...props}>{children}</select>;
}
