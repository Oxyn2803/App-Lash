export default function Loading() {
  return (
    <div className="animate-rise" aria-busy="true" aria-label="Carregando">
      <div className="skeleton mb-3 h-3 w-24" />
      <div className="skeleton mb-6 h-9 w-56" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-28" />)}
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-5">
        <div className="skeleton h-64 lg:col-span-3" />
        <div className="skeleton h-64 lg:col-span-2" />
      </div>
    </div>
  );
}
