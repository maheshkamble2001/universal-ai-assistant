export default function AdminPageContainer({
  children,
  className = "",
}) {
  return (
    <main className={`mx-auto w-full min-w-0 space-y-6 text-foreground ${className}`}>
      {children}
    </main>
  );
}
