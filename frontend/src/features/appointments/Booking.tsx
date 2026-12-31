"use client";
import { AccountNav } from "../account/AccountNav";
import { Pending } from "@/components/Pending";
import { VehiclePhoto } from "../showroom/VehiclePhoto";
import { ModelName } from "@/components/ModelName";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { BrandHome } from "@/components/brand/Wordmark";
import { useState, useEffect, type ReactNode } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { usePrefs, useLoadPrefs, post } from "@/stores/preferences";
import "../account/account.css";
import "./appointments.css";

export type Slot = {
  id: string;
  location_id: string;
  vehicle_id: string;
  name: string;
  slug: string;
  kind: string;
  location: string;
  city: string;
  starts_at: string;
  ends_at: string;
};
export type RecordItem = Slot & {
  booking_id: string;
  reference: string;
  status: string;
  reason: string | null;
};
type List = { items: RecordItem[]; count: number; upcoming: number };
const zone = "Asia/Kolkata";
export const day = (time: string) =>
  new Date(time).toLocaleDateString("en-IN", {
    timeZone: zone,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
const hour = (time: string) =>
  new Date(time).toLocaleTimeString("en-IN", {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
  });
export const when = (time: string) => day(time) + " · " + hour(time) + " IST";
export function useApi<T>(path: string, enabled = true) {
  return useQuery<T>({
    queryKey: [path],
    refetchInterval: path.startsWith("availability/") ? 60000 : false,
    enabled,
    queryFn: async ({ signal }) => {
      const res = await fetch("/api/v1/" + path, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
        cache: "no-store",
      });
      if (!res.ok)
        throw Error((await res.json()).error?.message || "Try again.");
      return res.json();
    },
    retry: false,
  });
}
export function Cache({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient());
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
export function Frame({
  children,
  privatePage = false,
}: {
  children: ReactNode;
  privatePage?: boolean;
}) {
  useLoadPrefs();
  const { account, checked, issue } = usePrefs();
  useEffect(() => {
    if (privatePage && checked && !account && !issue)
      location.replace("/login");
  }, [account, checked, privatePage, issue]);
  return (
    <Cache>
      <main className="mv9 visits10">
        <div className="bar9">
          <BrandHome>
            MOTOR<span>VERSE</span>
          </BrandHome>
          <Link href="/discover">Discover</Link>
          <Link href={account ? "/account" : "/login"}>
            {account ? "Account" : "Log in"}
          </Link>
        </div>
        {privatePage && !account ? (
          <p role="status">{issue || "Checking access…"}</p>
        ) : (
          children
        )}
      </main>
    </Cache>
  );
}
type Props = { slug: string; initial: string; move: string };
export function Booking(props: Props) {
  return (
    <Frame>
      <SelectSlot {...props} />
    </Frame>
  );
}
function SelectSlot({ slug, initial, move }: Props) {
  const router = useRouter();
  const { account, checked } = usePrefs();
  const { data, error, refetch } = useApi<{
    vehicle: { name: string; kind: string };
    slots: Slot[];
  }>("availability/" + slug);
  const [locationId, choose] = useState(""),
    [date, pick] = useState(""),
    [id, select] = useState(initial),
    [message, say] = useState(""),
    [busy, wait] = useState(false);
  const [keys] = useState(() => new Map<string, string>());
  if (!data)
    return (
      <p role="status">
        {error
          ? "No demonstration available for this vehicle."
          : "Loading availability…"}
      </p>
    );
  const { vehicle, slots } = data;
  const selected = slots.find((x) => x.id === id);
  const city = locationId || selected?.location_id || "";
  const chosen = date || (selected ? day(selected.starts_at) : "");
  const options = slots.filter((x) => x.location_id === city);
  async function confirm(slot: Slot) {
    if (busy) return;
    wait(true);
    say("");
    try {
      const payload = {
        vehicle_id: slot.vehicle_id,
        slot_id: slot.id,
        location_id: slot.location_id,
      };
      if (!keys.has(slot.id)) keys.set(slot.id, crypto.randomUUID());
      const result = await post<{ id: string }>(
        move ? "bookings/" + move + "/move" : "bookings",
        move ? payload : { ...payload, request_key: keys.get(slot.id) },
      );
      router.replace("/account/bookings/" + result.id);
    } catch (e) {
      say(e instanceof Error ? e.message : "Please try again.");
      await refetch();
      wait(false);
    }
  }
  return (
    <>
      <Pending active={busy} label="Confirming booking" />
      <div className="hero9 bookingPhoto">
        <VehiclePhoto view="booking" slug={slug} />
        <small>
          Simulated test {vehicle.kind === "car" ? "drive" : "ride"} / 60 min
        </small>
        <h1>
          <ModelName text={vehicle.name} />
          <span>.</span>
        </h1>
        <p>
          Demo only. No real appointment will be made. Fictional locations ·
          India Standard Time
        </p>
      </div>
      {!slots.length ? (
        <p>No appointments available.</p>
      ) : (
        <div className="grid9">
          <section>
            <h2>01 / Location</h2>
            <select
              aria-label="Location"
              value={city}
              onChange={(e) => {
                choose(e.target.value);
                pick("");
                select("");
                say("");
              }}
            >
              <option value="">Select a city</option>
              {Array.from(
                new Map(slots.map((x) => [x.location_id, x.city])),
              ).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <h2>02 / Date</h2>
            <select
              aria-label="Date"
              disabled={!city}
              value={chosen}
              onChange={(e) => {
                choose(city);
                pick(e.target.value);
                select("");
              }}
            >
              <option value="">Select a date</option>
              {[...new Set(options.map((x) => day(x.starts_at)))].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <h2>03 / Time (IST)</h2>
            <div className="row9">
              {options
                .filter((x) => day(x.starts_at) === chosen)
                .map((x) => (
                  <button
                    className="chip10"
                    key={x.id}
                    aria-pressed={id === x.id}
                    onClick={() => {
                      select(x.id);
                      say("");
                    }}
                  >
                    {hour(x.starts_at)}
                  </button>
                ))}
            </div>
          </section>
          <section className="card9">
            <h2>04 / Review</h2>
            {selected ? (
              <>
                <h3>
                  <ModelName text={vehicle.name} />
                </h3>
                <p>{selected.location}</p>
                <p>{when(selected.starts_at)}</p>
                <p>{account?.display_name}</p>
              </>
            ) : (
              <p>
                {id
                  ? "That time is unavailable. Choose another."
                  : "Select a location, date and time."}
              </p>
            )}
            <h2>05 / Confirm</h2>
            <p>Simulation only. No real dealership will be contacted.</p>
            {account ? (
              <button
                className="go9"
                disabled={!selected || busy}
                onClick={() => selected && confirm(selected)}
              >
                {move ? "Reschedule booking" : "Confirm reservation"}
              </button>
            ) : (
              checked &&
              selected && (
                <Link
                  className="go9"
                  href={
                    "/login?return=" +
                    encodeURIComponent("/book/" + slug + "?slot=" + id)
                  }
                >
                  Log in to confirm
                </Link>
              )
            )}
            <p role="alert">{message}</p>
          </section>
        </div>
      )}
    </>
  );
}

export function Upcoming() {
  return (
    <Cache>
      <Summary />
    </Cache>
  );
}
function Summary() {
  const { data, error } = useApi<List>("bookings?group=upcoming");
  return (
    <div className="card9">
      <Link href="/account/bookings">
        {data
          ? data.upcoming + " upcoming appointments"
          : error
            ? "View bookings"
            : "Loading appointments…"}{" "}
        ↗
      </Link>
      {data?.items.slice(0, 2).map((x) => (
        <p key={x.booking_id}>
          <ModelName text={x.name} /> · {when(x.starts_at)}
        </p>
      ))}
    </div>
  );
}
export function HistoryPage({ id }: { id?: string }) {
  return (
    <Frame privatePage>
      <AccountNav view="bookings" />
      {id ? <Details id={id} /> : <History />}
    </Frame>
  );
}
function History() {
  const [group, set] = useState("all"),
    [page, go] = useState(1);
  const { data, error } = useApi<List>(
    "bookings?group=" + group + "&page=" + page,
  );
  return (
    <>
      <h1>
        My bookings<span>.</span>
      </h1>
      <p>
        Demonstration reservations only. All times are in India Standard Time
        (IST).
      </p>
      <div className="row9">
        {["all", "upcoming", "completed", "cancelled", "past"].map((x) => (
          <button
            key={x}
            aria-pressed={x === group}
            onClick={() => {
              set(x);
              go(1);
            }}
          >
            {x}
          </button>
        ))}
      </div>
      {!data ? (
        <p role="status">{error?.message || "Loading…"}</p>
      ) : !data.count ? (
        <p>No reservations in this view.</p>
      ) : (
        data.items.map((x) => (
          <article className="card9" key={x.booking_id}>
            <VehiclePhoto slug={x.slug} view="garage" />
            <small>
              Demo {x.kind === "car" ? "test drive" : "test ride"} / {x.status}{" "}
              / {x.city}
            </small>
            <h2>
              <Link href={"/account/bookings/" + x.booking_id}>
                <ModelName text={x.name} /> ↗
              </Link>
            </h2>
            <p>
              {when(x.starts_at)} · {x.reference}
            </p>
          </article>
        ))
      )}
      <Pager page={page} go={go} more={!!data && data.count > page * 10} />
    </>
  );
}
export function Pager({
  page,
  go,
  more,
}: {
  page: number;
  go: (n: number) => void;
  more: boolean;
}) {
  return page === 1 && !more ? null : (
    <div className="row9">
      <button disabled={page === 1} onClick={() => go(page - 1)}>
        Previous
      </button>
      Page {page}
      <button disabled={!more} onClick={() => go(page + 1)}>
        Next
      </button>
    </div>
  );
}
function Details({ id }: { id: string }) {
  const { data: x, error, refetch } = useApi<RecordItem>("bookings/" + id);
  const [message, say] = useState("");
  const [cancelling, cancelBusy] = useState(false);
  if (!x) return <p role="status">{error?.message || "Loading…"}</p>;
  const active =
    ["pending", "confirmed"].includes(x.status) &&
    new Date(x.starts_at) > new Date();
  return (
    <>
      <Link href="/account/bookings">← My bookings</Link>
      <article className="card9">
        <VehiclePhoto view="garage" slug={x.slug} />
        <small>Simulated reservation (demo only) · {x.status}</small>
        <h1>
          <ModelName text={x.name} />
          <span>.</span>
        </h1>
        <h3>
          {when(x.starts_at)} – {hour(x.ends_at)}
        </h3>
        <p>{x.location}</p>
        <p>{x.reference}</p>
        <p>{x.reason}</p>
        <div className="row9">
          <button onClick={() => print()}>Print confirmation</button>
          {x.status !== "cancelled" && (
            <a download href={"/api/v1/bookings/" + id + "/calendar"}>
              Download calendar
            </a>
          )}
          {active && (
            <>
              <Link href={"/book/" + x.slug + "?move=" + id}>Reschedule</Link>
              <button
                disabled={cancelling}
                onClick={async () => {
                  if (cancelling || !confirm("Cancel this reservation?"))
                    return;
                  cancelBusy(true);
                  try {
                    await post("bookings/" + id + "/cancel");
                    await refetch();
                  } catch (e) {
                    say(String(e));
                  } finally {
                    cancelBusy(false);
                  }
                }}
              >
                {cancelling ? "Cancelling booking..." : "Cancel booking"}
              </button>
            </>
          )}
        </div>
        <p role="alert">{message}</p>
      </article>
    </>
  );
}
