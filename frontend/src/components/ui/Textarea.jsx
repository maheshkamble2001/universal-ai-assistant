import { cn } from "../../lib/utils";

export default function Textarea({ className = "", ...props }) {
  return <textarea className={cn("min-h-24 w-full resize-y rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60", className)} {...props} />;
}
