"use client";
import { VehiclePhoto } from "../showroom/VehiclePhoto";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { usePrefs, post } from "@/stores/preferences";
import { Frame, Pager, useApi, when, type RecordItem } from "./Booking";

type Row = RecordItem & {
  enabled: boolean;
  reserved: boolean;
  display_name: string;
  disabled_at: string;
  actor_id: string;
  resource_id: string;
  resource_type: string;
  action: string;
  created_at: string;
  verification: string;
  published: boolean;
  featured: boolean;
  bookable: boolean;
  short_description: string;
  road_legal: boolean;
  archived_at: string;
};
type Choices = {
  locations: { name: string; id: string; archived_at: string }[];
  vehicles: { name: string; id: string }[];
};
type Props = { view: string; customer: string };
export default function Admin(props: Props) {
  const role = usePrefs((s) => s.account?.role);
  return (
    <Frame privatePage>
      {role === "admin" ? (
        <Panel {...props} />
      ) : (
        <p role="alert">Administrator access required.</p>
      )}
    </Frame>
  );
}
function Overview() {
  const { data, error } = useApi<{
    totals: Record<string, number>;
    charts: Record<string, { label: string; value: number }[]>;
  }>("admin/overview");
  if (!data) return <p role="status">{error?.message || "Loading metrics…"}</p>;
  return (
    <>
      <div className="counts10">
        {Object.entries(data.totals).map(([k, n]) => (
          <article key={k} className="card9">
            <small>{k}</small>
            <strong>{n}</strong>
          </article>
        ))}
      </div>
      <div className="grid9">
        {Object.entries(data.charts).map(([label, items]) => (
          <section key={label} className="card9">
            <h2>{label}</h2>
            {!items.length ? (
              <p>No reservations yet.</p>
            ) : (
              items.map(({ label, value }) => (
                <div key={label}>
                  {label} · {value}
                  <meter
                    aria-label={label}
                    value={value}
                    max={Math.max(...items.map((x) => x.value))}
                  />
                </div>
              ))
            )}
          </section>
        ))}
      </div>
    </>
  );
}
function Panel({ view, customer }: Props) {
  const [expanded, toggle] = useState(true),
    [page, go] = useState(1),
    [filters, set] = useState(""),
    [message, say] = useState(""),
    [busy, wait] = useState(false);
  const client = useQueryClient();
  const bookings = view === "bookings",
    slots = view === "slots",
    vehicles = view === "vehicles";
  const { data: choices } = useApi<Choices>(
    "admin/locations",
    slots || bookings,
  );
  const { data, error, isFetching } = useApi<{ items: Row[]; more: boolean }>(
    "admin/" +
      view +
      "?page=" +
      page +
      "&" +
      filters +
      (customer ? "&customer=" + encodeURIComponent(customer) : ""),
    view !== "overview",
  );
  async function save(path: string, body: object) {
    if (busy) return;
    wait(true);
    say("");
    try {
      await post("admin/" + path, body);
      await client.invalidateQueries();
      say("Changes saved.");
    } catch (e) {
      say(e instanceof Error ? e.message : "Please retry.");
    } finally {
      wait(false);
    }
  }
  function filter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const params = new URLSearchParams();
    new FormData(e.currentTarget).forEach((v, k) => {
      if (v) params.set(k, String(v));
    });
    go(1);
    set(params.toString());
  }
  function select(type: "vehicles" | "locations", create = false) {
    const field = type.slice(0, -1);
    return (
      <select
        required={create}
        name={field + (create ? "_id" : "")}
        aria-label={(create ? "New " : "Filter ") + field}
      >
        <option value="">
          {create ? "Select" : "All"} {type}
        </option>
        {choices?.[type].map((x) => (
          <option key={x.id} value={x.id}>
            {x.name}
          </option>
        ))}
      </select>
    );
  }
  return (
    <div className={"panel10 " + (expanded ? "expanded10" : "")}>
      <aside>
        <button aria-expanded={expanded} onClick={() => toggle(!expanded)}>
          ☰ Menu
        </button>
        {expanded && (
          <nav aria-label="Administration">
            {[
              "overview",
              "vehicles",
              "bookings",
              "users",
              "slots",
              "activity",
            ].map((x) => (
              <Link
                key={x}
                aria-current={view === x ? "page" : undefined}
                href={x === "overview" ? "/admin" : "/admin/" + x}
              >
                {x}
              </Link>
            ))}
          </nav>
        )}
      </aside>
      <section>
        <small>Administration / Simulation</small>
        <h1>
          {view === "overview" ? "Operations" : view}
          <span>.</span>
        </h1>
        {view === "overview" ? (
          <Overview />
        ) : (
          <>
            {view !== "activity" && (
              <form className="row9" onSubmit={filter}>
                {!slots && (
                  <input
                    name="q"
                    type="search"
                    aria-label="Search"
                    placeholder={
                      bookings ? "Booking reference" : "Search by name"
                    }
                  />
                )}
                {vehicles && (
                  <select name="kind" aria-label="Vehicle type">
                    <option value="">All types</option>
                    <option value="car">Cars</option>
                    <option value="bike">Motorcycles</option>
                  </select>
                )}
                {(bookings || slots) && (
                  <>
                    {select("vehicles")}
                    {select("locations")}
                    <input
                      aria-label="Appointment date"
                      type="date"
                      name="on"
                    />
                  </>
                )}
                {bookings && (
                  <select aria-label="Status" name="status">
                    <option value="">All statuses</option>
                    {[
                      "pending",
                      "confirmed",
                      "cancelled",
                      "completed",
                      "no-show",
                    ].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                )}
                <button className="go9">Filter</button>
              </form>
            )}
            {customer && (
              <Link href="/admin/bookings">Clear customer filter</Link>
            )}
            {slots && (
              <>
                <details>
                  <summary>Location availability</summary>
                  {choices?.locations.map((x) => (
                    <div key={x.id} className="row9">
                      {x.name}
                      <button
                        disabled={busy}
                        onClick={() =>
                          save("locations/" + x.id, {
                            enabled: !!x.archived_at,
                          })
                        }
                      >
                        {x.archived_at ? "Enable" : "Disable"}
                      </button>
                    </div>
                  ))}
                </details>
                <form
                  className="row9"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    void save("slots", {
                      location_id: f.get("location_id"),
                      vehicle_id: f.get("vehicle_id"),
                      starts_at:
                        f.get("date") + "T" + f.get("hour") + ":30:00+05:30",
                    });
                  }}
                >
                  {select("locations", true)}
                  {select("vehicles", true)}
                  <input
                    type="date"
                    name="date"
                    required
                    aria-label="New slot date"
                  />
                  <select name="hour" aria-label="New slot time">
                    {["09", "10", "11", "12", "13", "14", "15", "16", "17"].map(
                      (h) => (
                        <option key={h} value={h}>
                          {h}:30 IST
                        </option>
                      ),
                    )}
                  </select>
                  <button className="go9" disabled={busy}>
                    Create slot
                  </button>
                </form>
              </>
            )}
            <p role="status">
              {message || error?.message || (isFetching ? "Loading…" : "")}
            </p>
            {data && !data.items.length && <p>No matching records.</p>}
            {data?.items.map((x) => (
              <article className="card9" key={x.booking_id || x.id}>
                {vehicles ? (
                  <>
                    <VehiclePhoto slug={x.slug} view="garage" />
                    <small>
                      {x.kind} / {x.verification}
                    </small>
                    <h3>{x.name}</h3>
                    {x.published && (
                      <Link
                        href={
                          (x.kind === "car" ? "/cars/" : "/motorcycles/") +
                          x.slug
                        }
                      >
                        View details ↗
                      </Link>
                    )}
                    {x.archived_at ? (
                      <p>Archived</p>
                    ) : (
                      <form
                        className="row9"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const f = new FormData(e.currentTarget);
                          void save("vehicles/" + x.id, {
                            short_description: f.get("description"),
                            published: f.has("published"),
                            featured: f.has("featured"),
                            bookable: f.has("bookable"),
                          });
                        }}
                      >
                        <input
                          aria-label="Catalogue summary"
                          maxLength={280}
                          name="description"
                          defaultValue={x.short_description || ""}
                        />
                        {(["published", "featured", "bookable"] as const).map(
                          (k) => (
                            <label key={k}>
                              <input
                                type="checkbox"
                                name={k}
                                disabled={k === "bookable" && !x.road_legal}
                                defaultChecked={x[k]}
                              />
                              {k}
                            </label>
                          ),
                        )}
                        <button disabled={busy}>Save vehicle</button>
                      </form>
                    )}
                  </>
                ) : bookings ? (
                  <Reservation row={x} busy={busy} save={save} />
                ) : slots ? (
                  <>
                    <small>
                      {x.city} / {when(x.starts_at)}
                    </small>
                    <h3>{x.name}</h3>
                    {x.reserved ? (
                      "Reserved"
                    ) : (
                      <button
                        disabled={busy}
                        onClick={() =>
                          save("slots/" + x.id, { enabled: !x.enabled })
                        }
                      >
                        {x.enabled ? "Disable slot" : "Enable slot"}
                      </button>
                    )}
                  </>
                ) : view === "users" ? (
                  <>
                    <h3>{x.display_name}</h3>
                    <p>
                      Joined {when(x.created_at)} · {x.id}
                    </p>
                    <div className="row9">
                      <Link href={"/admin/bookings?customer=" + x.id}>
                        Reservation history
                      </Link>
                      <button
                        disabled={busy}
                        onClick={() => {
                          if (
                            x.disabled_at ||
                            confirm(
                              "Suspend this customer and revoke sessions?",
                            )
                          )
                            void save("users/" + x.id, {
                              enabled: !!x.disabled_at,
                            });
                        }}
                      >
                        {x.disabled_at ? "Reactivate" : "Suspend"}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <small>{when(x.created_at)}</small>
                    <h3>
                      {x.resource_type} / {x.action}
                    </h3>
                    <p>Actor · {x.actor_id || "Local CLI"}</p>
                    <p>Record · {x.resource_id}</p>
                  </>
                )}
              </article>
            ))}
            <Pager page={page} go={go} more={!!data?.more} />
          </>
        )}
      </section>
    </div>
  );
}
function Reservation({
  row: x,
  save,
  busy,
}: {
  row: Row;
  save: (path: string, body: object) => Promise<void>;
  busy: boolean;
}) {
  const start = new Date(x.starts_at),
    end = new Date(x.ends_at),
    now = new Date();
  function change(status: string) {
    const reason =
      status === "cancelled"
        ? prompt("Cancellation reason (1–48 characters)")
        : null;
    if (status === "cancelled" && !reason) return;
    void save("bookings/" + x.booking_id, { status, reason });
  }
  return (
    <>
      <small>
        {x.status} / {x.reference}
      </small>
      <h3>{x.name}</h3>
      <p>
        {x.display_name} · {x.location} · {when(x.starts_at)}
      </p>
      <p>{x.reason}</p>
      {["pending", "confirmed"].includes(x.status) && (
        <div className="row9">
          {start > now ? (
            <>
              {x.status === "pending" && (
                <button disabled={busy} onClick={() => change("confirmed")}>
                  Confirm
                </button>
              )}
              <button disabled={busy} onClick={() => change("cancelled")}>
                Cancel with reason
              </button>
            </>
          ) : end <= now ? (
            <>
              <button disabled={busy} onClick={() => change("completed")}>
                Complete
              </button>
              <button disabled={busy} onClick={() => change("no-show")}>
                No-show
              </button>
            </>
          ) : (
            "In progress"
          )}
        </div>
      )}
    </>
  );
}
