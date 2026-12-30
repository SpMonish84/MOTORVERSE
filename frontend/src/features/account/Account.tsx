"use client";
import { BuildList } from "../configurator/Workshop";
import { VehiclePhoto } from "../showroom/VehiclePhoto";
import { ModelName } from "@/components/ModelName";
import { Upcoming } from "@/features/appointments/Booking";
import Link from "next/link";
import { BrandHome } from "@/components/brand/Wordmark";
import { useEffect, useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import {
  useLoadPrefs,
  usePrefs,
  mutate,
  post,
  guestData,
} from "@/stores/preferences";
import { Pending } from "@/components/Pending";
import "./account.css";

function passwordRules(value: string) {
  const n = Array.from(value).length;
  return {
    "8–15 characters": n >= 8 && n <= 15,
    "Uppercase letter": /\p{Lu}/u.test(value),
    "Lowercase letter": /\p{Ll}/u.test(value),
    Digit: /\p{Nd}/u.test(value),
    "Special symbol": /[\p{P}\p{S}]/u.test(value),
  };
}
function Secret({
  label,
  name,
  fresh = false,
}: {
  label: string;
  name: string;
  fresh?: boolean;
}) {
  const [show, set] = useState(false);
  const [rules, check] = useState(() => passwordRules(""));
  const missing = Object.entries(rules)
    .filter(([, met]) => !met)
    .map(([label]) => label);
  return (
    <div>
      <label htmlFor={name}>{label}</label>
      <div className="secret9">
        <input
          id={name}
          name={name}
          type={show ? "text" : "password"}
          aria-describedby={fresh ? "requirements" : undefined}
          onChange={(e) => {
            if (!fresh) return;
            const next = passwordRules(e.currentTarget.value);
            check(next);
            e.currentTarget.setCustomValidity(
              Object.values(next).every(Boolean)
                ? ""
                : "Meet all five password requirements below.",
            );
          }}
          required
          autoComplete={
            fresh || name === "confirm" ? "new-password" : "current-password"
          }
        />
        <button
          type="button"
          aria-label={(show ? "Hide " : "Show ") + label.toLowerCase()}
          onClick={() => set(!show)}
        >
          {show ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </div>
      {fresh && (
        <div id="requirements">
          <ul className="passwordRules">
            {Object.entries(rules).map(([label, met]) => (
              <li key={label} data-met={met}>
                <span aria-hidden="true">{met ? "✓" : "○"}</span>{" "}
                <span className="sr-only">{met ? "Met" : "Required"} </span>
                {label}
              </li>
            ))}
          </ul>
          <span className="sr-only" aria-live="polite">
            {missing.length
              ? "Still needed " + missing.join(", ")
              : "All password requirements met"}
          </span>
        </div>
      )}
    </div>
  );
}
const pages = ["overview", "garage", "builds", "bookings", "settings"];
export default function Account({ view }: { view: string }) {
  useLoadPrefs();
  const { account: user, checked, issue, saved, selected, update } = usePrefs();
  const [message, say] = useState(""),
    [busy, wait] = useState(false),
    [query, search] = useState("");
  const [offer, setOffer] = useState<ReturnType<typeof guestData> | null>(null);
  const [deleting, confirmDeletion] = useState(false);
  const [version, reset] = useState(0);
  const [back, setBack] = useState("");
  useEffect(() => {
    const value = new URLSearchParams(location.search).get("return") || "";
    if (/^\/book\/[a-z0-9-]{1,100}\?slot=[a-f0-9-]{36}$/.test(value))
      queueMicrotask(() => setBack(value));
  }, []);
  const recovery = view === "recovery",
    auth = view === "login" || view === "register" || recovery,
    join = view === "register",
    home = view === "overview";
  useEffect(() => {
    if (!checked || issue) return;
    if (!user && !auth) location.replace("/login");
    if (user && auth) location.replace(back || "/account");
    if (user && home) {
      const guest = guestData();
      try {
        if (localStorage.getItem("mv-import-offered")) return;
      } catch {}
      if (guest.vehicles.length || guest.builds.length)
        queueMicrotask(() => setOffer(guest));
    }
  }, [checked, issue, user, auth, home, back]);
  function dismiss() {
    setOffer(null);
    try {
      localStorage.setItem("mv-import-offered", "1");
    } catch {}
  }
  async function send(path: string, data: object = {}, to?: string) {
    if (busy) return;
    wait(true);
    say("");
    try {
      await mutate(path, data, to);
      if (path === "account/import") dismiss();
      if (to) return;
      say("Changes saved.");
    } catch (e) {
      say(e instanceof Error ? e.message : "Try again.");
    } finally {
      wait(false);
    }
  }
  function submit(path: string, to?: string) {
    return (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const form = e.currentTarget;
      const values = Object.fromEntries(new FormData(form));
      if (join && values.password !== values.confirm) {
        say("Passwords must match.");
        return;
      }
      if (path === "account/delete") {
        values.current = values.deletePassword;
        delete values.deletePassword;
      }
      void send(path, values, to);
      if (path === "account/password") reset((x) => x + 1);
    };
  }
  const name = (
    <label>
      {join ? "Full name" : "Display name"}
      <input
        name="display_name"
        required
        maxLength={48}
        autoComplete={join ? "name" : "nickname"}
        defaultValue={user?.display_name}
      />
    </label>
  );
  const result = <p role="status">{issue || (deleting ? "" : message)}</p>;
  const bar = (
    <div className="bar9">
      <BrandHome>
        MOTOR<span>VERSE</span>
      </BrandHome>
      <Link href="/discover">Discover ↗</Link>
      {user && (
        <button
          disabled={busy}
          onClick={() => send("auth/logout", {}, "/login")}
        >
          Log out
        </button>
      )}
    </div>
  );
  if (auth)
    return (
      <main className="mv9 access9">
        <Pending
          active={busy || !checked}
          label={
            !checked
              ? "Checking session"
              : join
                ? "Creating account"
                : "Signing in"
          }
        />
        <div className="photo9">
          <p>
            01 / MOTORVERSE
            <br />
            Driver access
          </p>
        </div>
        <div>
          {bar}
          {recovery ? (
            <Recovery ready={checked && !issue} />
          ) : (
            <form onSubmit={submit("auth/" + view, back || "/account")}>
              <small>Member access</small>
              <h1>
                {join ? "Create account" : "Welcome back"}
                <span>.</span>
              </h1>
              {join && name}
              <label>
                {join ? "Email address" : "Email or phone"}
                <input
                  name="email"
                  required
                  type={join ? "email" : "text"}
                  autoComplete="username"
                  maxLength={254}
                />
              </label>
              {join && (
                <label>
                  Mobile phone
                  <input
                    name="phone"
                    required
                    type="tel"
                    autoComplete="tel"
                    defaultValue="+91"
                    maxLength={32}
                  />
                </label>
              )}
              <label>
                Phone country
                <select name="country" defaultValue="">
                  <option value="">International (+country code)</option>
                  <option value="IN">India (+91 or national number)</option>
                </select>
              </label>
              <Secret label="Password" name="password" fresh={join} />
              {join ? (
                <Secret label="Confirm password" name="confirm" />
              ) : (
                <Link href="/forgot-password">Forgot password?</Link>
              )}

              <button className="go9" disabled={!checked || busy}>
                {join ? "Create account" : "Log in"} →
              </button>
              {result}
              <Link
                href={
                  (join ? "/login" : "/register") +
                  (back ? "?return=" + encodeURIComponent(back) : "")
                }
              >
                {join
                  ? "Already registered? Log in"
                  : "New here? Create account"}
              </Link>
            </form>
          )}
        </div>
      </main>
    );
  if (!user)
    return (
      <main className="mv9">
        {bar}
        <p role="status">{issue || "Checking session…"}</p>
      </main>
    );
  const vehicles = user.vehicles.filter((v) =>
    v.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <main key={view} className="mv9 profile9">
      <Pending active={busy} label="Updating account" />
      {bar}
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
      <div className="hero9">
        <small>Motorverse / Driver profile</small>
        <h1>
          {home
            ? "Welcome, " + user.display_name
            : view === "builds"
              ? "Saved builds"
              : view === "garage"
                ? "My garage"
                : "Settings"}
          <span>.</span>
        </h1>
        <div className="row9">
          <Link href="/cars">Explore cars ↗</Link>
          <Link href="/motorcycles">Motorcycles ↗</Link>
          <Link className="startWorkshop" href="/configurator#workshop">
            Build Custom Vehicle ↗
          </Link>
        </div>
      </div>
      {result}
      {(view === "garage" || view === "builds") && <BuildList />}
      {home && (
        <>
          <div className="stats9">
            <Link href="/account/garage">
              <strong>{saved.length}</strong>Saved vehicles ↗
            </Link>
            <Link href="/account/builds">
              <strong>{user.builds.length}</strong>Studio builds ↗
            </Link>
          </div>
          <Upcoming />
          {user.role === "admin" && <Link href="/admin">Administration ↗</Link>}
          {offer && (
            <div className="card9">
              <h2>Bring your guest garage?</h2>
              <p>
                Copy {offer.vehicles.length} vehicles and {offer.builds.length}{" "}
                builds to this account. Guest copies will stay on this browser.
              </p>
              <div className="row9">
                <button
                  disabled={busy}
                  className="go9"
                  onClick={() => send("account/import", offer)}
                >
                  Import guest garage
                </button>
                <button onClick={dismiss}>Skip</button>
              </div>
            </div>
          )}
        </>
      )}
      <div className={home || view === "settings" ? "grid9" : ""}>
        {(home || view === "garage") && (
          <section>
            <h2>{home ? "Recently saved" : "Saved vehicles"}</h2>
            {!home && (
              <div className="row9">
                <input
                  type="search"
                  aria-label="Search saved vehicles"
                  placeholder="Search saved vehicles"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <Link
                  href={
                    selected.length
                      ? "/compare?ids=" + selected.join(",")
                      : "/compare"
                  }
                >
                  Compare ({selected.length}/4) ↗
                </Link>
              </div>
            )}
            {!vehicles.length && (
              <p>
                {query
                  ? "No matching machines."
                  : "Bookmark a machine in the catalogue to see it here."}
              </p>
            )}
            {vehicles.slice(0, home ? 3 : undefined).map((v) => (
              <article key={v.id} className="card9">
                <VehiclePhoto view="garage" slug={v.slug} />
                <small>{v.kind}</small>
                <h3>
                  <Link
                    href={
                      (v.kind === "car" ? "/cars/" : "/motorcycles/") + v.slug
                    }
                  >
                    <ModelName text={v.name} /> ↗
                  </Link>
                </h3>
                {!home && (
                  <div className="row9">
                    <Link href={"/configurator/" + v.slug}>Edit in Studio</Link>
                    <button
                      disabled={
                        !selected.includes(v.id) && selected.length >= 4
                      }
                      aria-pressed={selected.includes(v.id)}
                      onClick={() =>
                        update({
                          selected: selected.includes(v.id)
                            ? selected.filter((i) => i !== v.id)
                            : [...selected, v.id],
                        })
                      }
                    >
                      {selected.includes(v.id)
                        ? "Selected"
                        : "Add to comparison"}
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => send("account/garage/" + v.id + "/remove")}
                    >
                      Remove
                    </button>
                  </div>
                )}
              </article>
            ))}
          </section>
        )}
        {(home || view === "builds") && (
          <section>
            <h2>{home ? "Recent builds" : "Studio collection"}</h2>
            {!user.builds.length && (
              <p>
                Save a named configuration in Studio to start your collection.
              </p>
            )}
            {user.builds
              .slice(0, home ? 3 : undefined)
              .map(({ id, name, slug, code, total_cents }) => (
                <article className="card9" key={id + name}>
                  <small>
                    {slug} / Simulated USD $
                    {(total_cents / 100).toLocaleString("en-US")}
                  </small>
                  <h3>{name}</h3>
                  <div className="row9">
                    <Link href={"/configurator/" + slug + "?build=" + code}>
                      Restore in Studio ↗
                    </Link>
                    {!home && (
                      <>
                        <button
                          disabled={busy}
                          onClick={() =>
                            send("account/builds", {
                              name: name.slice(0, 42) + " copy",
                              code,
                              slug,
                            })
                          }
                        >
                          Duplicate
                        </button>
                        <button
                          disabled={busy}
                          onClick={() => {
                            if (confirm("Delete this build?"))
                              void send("account/builds/" + id + "/delete");
                          }}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                  {!home && (
                    <form
                      className="row9"
                      onSubmit={submit("account/builds/" + id + "/rename")}
                    >
                      <input
                        name="name"
                        aria-label="Build name"
                        required
                        maxLength={48}
                        defaultValue={name}
                      />
                      <button disabled={busy}>Rename</button>
                    </form>
                  )}
                </article>
              ))}
          </section>
        )}
        {view === "settings" && (
          <>
            <section>
              <h2>Profile</h2>
              <p>{user.email}</p>
              <form onSubmit={submit("account/profile")}>
                {name}
                <button className="go9" disabled={busy}>
                  Save profile
                </button>
              </form>
            </section>
            <section>
              <h2>Security</h2>
              <form onSubmit={submit("account/password")}>
                <Secret
                  key={"current" + version}
                  name="current"
                  label="Current password"
                />
                <Secret
                  key={version}
                  name="password"
                  label="New password"
                  fresh
                />
                <p>Changing your password signs out other devices.</p>
                <button className="go9" disabled={busy}>
                  Change password
                </button>
              </form>
              <button
                disabled={busy}
                onClick={() => send("auth/logout-all", {}, "/login")}
              >
                Log out all devices
              </button>
            </section>
            <section className="danger9" aria-labelledby="danger9">
              <h2 id="danger9">Danger Zone</h2>
              <p>
                Deleting your account is permanent. Your profile, garage, saved
                builds and bookings will be erased. All devices will be signed
                out. This cannot be undone.
              </p>
              {deleting ? (
                <form onSubmit={submit("account/delete", "/#account-deleted")}>
                  <Secret
                    name="deletePassword"
                    label="Current password for deletion"
                  />
                  <label>
                    Type DELETE to confirm
                    <input
                      required
                      name="confirmation"
                      autoComplete="off"
                      pattern="DELETE"
                    />
                  </label>
                  <button className="go9" disabled={busy}>
                    Permanently delete account
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      confirmDeletion(false);
                      say("");
                    }}
                  >
                    Cancel
                  </button>
                  <p role="alert">{message}</p>
                </form>
              ) : (
                <button
                  disabled={busy}
                  onClick={() => {
                    say("");
                    confirmDeletion(true);
                  }}
                >
                  Delete account
                </button>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}

function Recovery({ ready }: { ready: boolean }) {
  const [stage, setStage] = useState<"request" | "verify" | "reset">("request");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  async function run(
    action: typeof stage,
    fields: Record<string, FormDataEntryValue> = {},
  ) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      if (action === "reset" && fields.password !== fields.confirm)
        throw Error("Passwords must match.");
      await post("auth/recovery/" + action, { ...fields, email });
      if (action === "request") {
        setStage("verify");
        setSeconds(60);
        setMessage(
          "If the email is registered, a six-digit code will arrive shortly. It expires in five minutes.",
        );
      } else if (action === "verify") setStage("reset");
      else location.replace("/login");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Please retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      key={stage}
      onSubmit={(e) => {
        e.preventDefault();
        void run(stage, Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      <Pending active={busy} label="Processing recovery request" />
      <small>Driver access / Email recovery</small>
      <h1>
        {stage === "request"
          ? "Forgot password?"
          : stage === "verify"
            ? "Check your email"
            : "New password"}
      </h1>
      {stage === "request" ? (
        <label>
          Email address
          <input
            type="email"
            autoComplete="email"
            value={email}
            required
            maxLength={254}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
      ) : stage === "verify" ? (
        <label>
          Six-digit code
          <input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            maxLength={6}
            pattern="[0-9]{6}"
          />
        </label>
      ) : (
        <>
          <Secret label="New password" name="password" fresh />
          <Secret label="Confirm password" name="confirm" />
        </>
      )}
      <p role="status">{message}</p>
      <button className="go9" disabled={!ready || busy}>
        {stage === "request"
          ? "Send code"
          : stage === "verify"
            ? "Verify code"
            : "Reset password"}
      </button>
      {stage === "verify" && (
        <button
          type="button"
          disabled={busy || seconds > 0}
          onClick={() => run("request")}
        >
          Resend code{seconds > 0 ? " in " + seconds + "s" : ""}
        </button>
      )}
      {stage !== "request" && (
        <button
          type="button"
          onClick={() => {
            setStage("request");
            setMessage("");
          }}
        >
          Start again
        </button>
      )}
      <Link href="/login">Back to log in</Link>
    </form>
  );
}
