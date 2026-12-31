import { useEffect, useRef, useState, type FormEvent } from "react";
import { Camera, Pencil, Trash2 } from "lucide-react";
import { mutate } from "@/stores/preferences";

const fields = {
  birth_date: "Date of birth",
  city: "City",
  country: "Country",
  category: "Preferred vehicle category",
  manufacturer: "Favourite manufacturer",
};
type Details = Partial<Record<keyof typeof fields | "portrait", string>>;
type RecordData = {
  id: string;
  phone: string | null;
  created_at: string;
  details: Details;
};
type Member = { id: string; display_name: string; email: string };

async function portrait(file: File) {
  const invalid = Error(
    "Choose a valid JPEG or PNG up to 2 MB and 4096 × 4096 pixels.",
  );
  if (!file.size || file.size > 2097152) throw invalid;
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (!(
    (file.type === "image/png" &&
      bytes.join() === "137,80,78,71,13,10,26,10") ||
    (file.type === "image/jpeg" && bytes.slice(0, 3).join() === "255,216,255")
  ))
    throw invalid;
  const image = await createImageBitmap(file).catch(() => {
    throw invalid;
  });
  try {
    if (
      !image.width ||
      !image.height ||
      image.width > 4096 ||
      image.height > 4096
    )
      throw invalid;
    const edge = Math.min(image.width, image.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(
      image,
      (image.width - edge) / 2,
      (image.height - edge) / 2,
      edge,
      edge,
      0,
      0,
      96,
      96,
    );
    return btoa(String.fromCharCode(...ctx.getImageData(0, 0, 96, 96).data));
  } finally {
    image.close();
  }
}

function Picture({ name, pixels }: { name: string; pixels?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (pixels)
      ref.current?.getContext("2d")?.putImageData(
        new ImageData(
          Uint8ClampedArray.from(atob(pixels), (c) => c.charCodeAt(0)),
          96,
          96,
        ),
        0,
        0,
      );
  }, [pixels]);
  return pixels ? (
    <canvas
      className="avatar9"
      aria-label="Profile picture"
      role="img"
      ref={ref}
      width={96}
      height={96}
    />
  ) : (
    <div className="avatar9" aria-hidden>
      {name
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => Array.from(word)[0])
        .join("")
        .toUpperCase()}
    </div>
  );
}

export default function Profile({ user }: { user: Member }) {
  const [saved, setSaved] = useState<RecordData>(),
    [edit, setEdit] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [message, say] = useState(""),
    [pixels, picture] = useState<string>(),
    [contact, confirm] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/v1/account/profile", {
      cache: "no-store",
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
    })
      .then(async (res) => {
        if (!res.ok) throw Error();
        const data: RecordData = await res.json();
        if (data.id !== user.id) throw Error();
        if (!controller.signal.aborted) setSaved(data);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          fail("Could not load profile. Reload to retry.");
      });
    return () => controller.abort();
  }, [user.id]);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!saved || busy) return;
    const values = new FormData(e.currentTarget);
    const get = (key: string) => String(values.get(key) ?? "").trim();
    const details: Details = { portrait: pixels };
    for (const key of Object.keys(fields) as (keyof typeof fields)[])
      if (get(key)) details[key] = get(key);
    wait(true);
    fail("");
    try {
      const phone = get("phone") || null;
      await mutate("account/profile", {
        display_name: get("display_name"),
        phone,
        email: get("email"),
        details,
        current: values.get("current") ?? "",
      });
      setSaved({ ...saved, phone, details });
      setEdit(false);
      say("Changes saved.");
    } catch (err) {
      fail(
        err instanceof Error && !err.message.includes("Invalid request")
          ? err.message
          : "Check your name, phone with country code, email and optional fields.",
      );
    } finally {
      wait(false);
    }
  }
  const today = new Date().toISOString().slice(0, 10);
  return (
    <section className="driver9">
      <h2>Profile</h2>
      {!saved && !error && <p role="status">Loading profile…</p>}
      {saved && (
        <>
          <div className="row9">
            <Picture
              name={user.display_name}
              pixels={edit ? pixels : saved.details.portrait}
            />
            <div>
              <strong>{user.display_name}</strong>
              <p>
                Member since{" "}
                {new Date(saved.created_at).toLocaleDateString("en-GB", {
                  dateStyle: "long",
                })}
              </p>
            </div>
            {!edit && (
              <button
                onClick={() => {
                  picture(saved.details.portrait);
                  setEdit(true);
                  confirm(false);
                  say("");
                }}
              >
                <Pencil size={16} /> Edit profile
              </button>
            )}
          </div>
          {edit ? (
            <form onSubmit={save} aria-busy={busy}>
              <div className="row9">
                <label>
                  <Camera size={18} />{" "}
                  {pixels ? "Change picture" : "Upload picture"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    disabled={busy}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      wait(true);
                      fail("");
                      try {
                        picture(await portrait(file));
                      } catch {
                        fail(
                          "Choose a valid JPEG or PNG up to 2 MB and 4096 × 4096 pixels.",
                        );
                      } finally {
                        wait(false);
                      }
                    }}
                  />
                </label>
                {pixels && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => picture(undefined)}
                  >
                    <Trash2 size={16} /> Remove picture
                  </button>
                )}
              </div>
              <p>
                JPEG or PNG up to 2 MB. A square crop is saved privately.
                Personal details below the phone number are optional.
              </p>
              <div className="fields9">
                <label>
                  Full name
                  <input
                    name="display_name"
                    autoComplete="name"
                    defaultValue={user.display_name}
                    maxLength={48}
                    required
                  />
                </label>
                <label>
                  Email address
                  <input
                    name="email"
                    type="email"
                    autoComplete="email"
                    defaultValue={user.email}
                    maxLength={254}
                    required
                    onChange={() => confirm(true)}
                  />
                </label>
                <label>
                  International phone
                  <input
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="+91 …"
                    defaultValue={saved.phone ?? ""}
                    pattern="[+][0-9]{7,15}"
                    maxLength={16}
                    required={!!saved.phone}
                    onChange={() => confirm(true)}
                  />
                </label>
                {Object.entries(fields).map(([key, title]) => {
                  const value = saved.details[key as keyof Details] ?? "";
                  return (
                    <label key={key}>
                      {title}
                      {key === "category" ? (
                        <select name={key} defaultValue={value}>
                          <option value="">No preference</option>
                          <option>Cars</option>
                          <option>Motorcycles</option>
                        </select>
                      ) : (
                        <input
                          name={key}
                          type={key === "birth_date" ? "date" : "text"}
                          min="1900-01-01"
                          max={today}
                          maxLength={48}
                          defaultValue={value}
                        />
                      )}
                    </label>
                  );
                })}
              </div>
              {contact && (
                <label>
                  Current password to change contact details
                  <input
                    type="password"
                    name="current"
                    autoComplete="current-password"
                    required
                  />
                  Changing login details signs out other devices.
                </label>
              )}
              <div className="row9">
                <button className="go9" disabled={busy}>
                  {busy ? "Processing…" : "Save profile"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setEdit(false);
                    picture(undefined);
                    fail("");
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <dl className="fields9">
              {Object.entries({
                "Email address": user.email,
                "International phone": saved.phone,
                ...Object.fromEntries(
                  Object.entries(fields).map(([key, label]) => [
                    label,
                    saved.details[key as keyof Details],
                  ]),
                ),
              }).map(([title, value]) => (
                <div key={title}>
                  <dt>{title}</dt>
                  <dd>{value || "—"}</dd>
                </div>
              ))}
            </dl>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
