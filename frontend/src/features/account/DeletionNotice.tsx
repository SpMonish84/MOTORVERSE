"use client";
import { useEffect, useState } from "react";

export default function DeletionNotice() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (location.hash !== "#account-deleted") return;
    history.replaceState(
      history.state,
      "",
      location.pathname + location.search,
    );
    queueMicrotask(() => setVisible(true));
  }, []);
  return visible ? (
    <div className="mvDeleted" role="status">
      Your account has been permanently deleted.{" "}
      <button onClick={() => setVisible(false)}>Dismiss</button>
    </div>
  ) : null;
}
