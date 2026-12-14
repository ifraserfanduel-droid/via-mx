import { ViaMxLogo } from "@/components/brand/ViaMxLogo";

export function Opening({ label }: { label: string }) {
  return (
    <div className="grid h-dvh place-items-center bg-paper px-6 text-center">
      <div className="flex flex-col items-center">
        <ViaMxLogo variant="stacked" markSize={168} />
        <p className="mt-4 text-sm text-muted">{label}</p>
      </div>
    </div>
  );
}
