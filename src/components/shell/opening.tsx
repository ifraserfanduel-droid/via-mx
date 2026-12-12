export function Opening({ label }: { label: string }) {
  return (
    <div className="grid h-dvh place-items-center bg-paper px-6 text-center">
      <div>
        <p className="font-serif text-4xl tracking-tight">Fieldnote</p>
        <p className="mt-2 text-sm text-muted">{label}</p>
      </div>
    </div>
  );
}
