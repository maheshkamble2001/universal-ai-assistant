import { cn } from "../../lib/utils";

export default function Input({ className = "", ...props }) {
  return (
    <input
      className={cn("min-h-10 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-60", className)}
      {...props}
    />
  );
}
