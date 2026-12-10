export function PageHeader({ title, description, action }: { title: string; description?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
      <div className="min-w-0">
        <h1 className="text-[32px] font-bold tracking-[-0.02em] text-ink text-balance">{title}</h1>
        {description && <p className="text-[15.5px] text-ink-2 mt-1 max-w-[70ch]">{description}</p>}
      </div>
      {action}
    </div>
  );
}
