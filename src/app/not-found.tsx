import { Wordmark } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center bg-paper px-6 text-center">
      <div className="space-y-3">
        <Wordmark />
        <h1 className="font-serif text-4xl">That map is not public.</h1>
        <p className="text-sm text-muted">The link may be private, or the slug may have changed.</p>
      </div>
    </div>
  );
}
