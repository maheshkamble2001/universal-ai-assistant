
export default function AdminPageContainer({
  children,
  className = "",
}) {
  return (
    <main className={`min-w-0 space-y-6 ${className}`}>
      {children}
    </main>
  );
}
