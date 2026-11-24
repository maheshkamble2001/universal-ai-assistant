import { cn } from "../../lib/utils";

export default function Card({ className = "", children, ...props }) {
  return (
    <section className={cn("rounded-xl border border-border bg-card text-card-foreground shadow-sm", className)} {...props}>
      {children}
    </section>
  );
}
