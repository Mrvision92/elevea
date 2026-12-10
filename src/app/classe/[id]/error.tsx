"use client";
import { ErrorState } from "@/components/site/ErrorState";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="min-h-dvh bg-surface">
      <ErrorState error={error} retry={retry} />
    </div>
  );
}
