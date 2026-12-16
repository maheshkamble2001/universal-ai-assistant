import { useEffect } from "react";
import { cn } from "../../lib/utils";

export default function Modal({ open, title, description, onClose, children, footer, className = "" }) {
  useEffect(() => {
    if (!open) return undefined;
    function handleKeyDown(event) {
      if (event.key === "Escape") onClose?.();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-foreground/50 p-4" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose?.();
    }}>
      <section role="dialog" aria-modal="true" aria-label={title} className={cn("my-auto w-full max-w-xl rounded-xl border border-border bg-card text-card-foreground shadow-2xl", className)}>
        <header className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div><h2 className="text-lg font-semibold">{title}</h2>{description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}</div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded-lg p-2 hover:bg-muted">×</button>
        </header>
        <div className="max-h-[70vh] overflow-y-auto p-5">{children}</div>
        {footer && <footer className="flex justify-end gap-2 border-t border-border px-5 py-4">{footer}</footer>}
      </section>
    </div>
  );
}
