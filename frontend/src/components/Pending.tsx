"use client";
import { useState, useEffect } from "react";

export function Pending({
  active = true,
  local = false,
  label = "Loading MOTORVERSE",
}: {
  active?: boolean;
  local?: boolean;
  label?: string;
}) {
  const [visible, show] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => show(active), active ? 320 : 0);
    return () => clearTimeout(timer);
  }, [active]);
  return (
    <div
      className={"mvPending" + (local ? " inlinePending" : "")}
      data-visible={visible && active}
      role="status"
      aria-atomic="true"
    >
      {visible && active ? (
        <>
          <i aria-hidden="true" />
          {label}
        </>
      ) : null}
    </div>
  );
}
