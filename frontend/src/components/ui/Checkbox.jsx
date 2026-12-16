import { cn } from "../../lib/utils";

export default function Checkbox({ className = "", label, id, ...props }) {
  const control = <input id={id} type="checkbox" className={cn("h-4 w-4 rounded border-border accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background", className)} {...props} />;
  return label ? <label htmlFor={id} className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">{control}<span>{label}</span></label> : control;
}
