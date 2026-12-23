"use client";
export default function ErrorState({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="notice">
      Unable to show this collection. <button onClick={reset}>Try again</button>
    </div>
  );
}
