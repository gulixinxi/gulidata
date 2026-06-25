export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint: string;
}) {
  return (
    <div className="rounded-card border border-slate-200/80 bg-white px-5 py-4 shadow-subtle">
      <p className="text-sm text-slate-500">{label}</p>
      <strong className="mt-1.5 block text-xl font-semibold text-slate-950">{value}</strong>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </div>
  );
}
