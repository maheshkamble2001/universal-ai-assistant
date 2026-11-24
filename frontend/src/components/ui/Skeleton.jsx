import { cn } from "../../lib/utils";

export default function Skeleton({ className = "", ...props }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-md bg-muted", className)} {...props} />;
}
