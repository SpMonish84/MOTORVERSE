import Link from "next/link";
const pages = ["overview", "garage", "bookings", "settings"];
export function AccountNav({ view }: { view: string }) {
  return (
    <nav aria-label="Account">
      {pages.map((x) => (
        <Link
          key={x}
          aria-current={view === x ? "page" : undefined}
          href={x === "overview" ? "/account" : "/account/" + x}
        >
          {x}
        </Link>
      ))}
    </nav>
  );
}
