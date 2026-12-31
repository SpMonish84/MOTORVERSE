import Link from "next/link";

export default function NotFound() {
  return (
    <main className="missingPage">
      <p className="eyebrow">MOTORVERSE / 404</p>
      <h1>
        Page not found<em>.</em>
      </h1>
      <p>Check the address or return to the catalogue.</p>
      <nav aria-label="Return to MOTORVERSE">
        <Link className="cta" href="/">
          Home
        </Link>
        <Link href="/cars">Cars</Link>
        <Link href="/motorcycles">Motorcycles</Link>
      </nav>
    </main>
  );
}
