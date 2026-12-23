import { Bytes } from "firebase/firestore";
import { Plus } from "lucide-react";
import * as api from "../../service";
import { UserError } from "../../errors";
import { compress, type Profile } from "../../model";
import type { SettingsProps } from "../SettingsPage";

export function ChildSettings({
  me,
  email,
  busy,
  revision,
  selected,
  profiles,
  options,
  act,
  setMessage,
  onProfileDeleted,
}: SettingsProps) {
  function save(id: string, form: HTMLFormElement) {
    const data = new FormData(form);
    act(
      async () => {
        const file = data.get("avatar");
        const profile: Profile = {
          name: String(data.get("name")).trim(),
          year: String(data.get("year")),
          description: String(data.get("description")),
        };
        if (!profile.name) throw new UserError("Vpišite vzdevek otroka.");
        if (file instanceof File && file.size) {
          const photo = await compress(
            file,
            Math.min(options.max, 32000),
            me.name,
          );
          profile.avatar = Bytes.fromUint8Array(photo.data);
        } else if (profiles[id]?.avatar && !data.has("removeAvatar"))
          profile.avatar = profiles[id].avatar;
        await api.save({
          ["children/" + (id || crypto.randomUUID())]: profile,
        });
      },
      "Shranjeno: " + String(data.get("name")).trim(),
    );
  }
  function remove(id: string) {
    const name = profiles[id].name;
    const confirmation = window.prompt(
      `Trajno izbrišem profil »${name}« in vse njegove zapise, fotografije, komentarje, načrte in cilje? Tega ni mogoče razveljaviti. Za potrditev vpiši vzdevek »${name}«.`,
    );
    if (confirmation === null) return;
    if (confirmation !== name) {
      setMessage("Vzdevek se ne ujema. Profil je ostal nespremenjen.");
      return;
    }
    act(async () => {
      await api.deleteProfile(id, name, email);
      if (id === selected) onProfileDeleted();
    });
  }
  const form = (id: string) => {
    const profile: Profile | undefined = profiles[id];
    return (
      <form
        key={id + revision}
        className="fields"
        onSubmit={(e) => {
          e.preventDefault();
          save(id, e.currentTarget);
        }}
      >
        <label>
          Vzdevek
          <input name="name" required defaultValue={profile?.name} />
        </label>
        <label>
          Leto rojstva
          <input name="year" type="number" defaultValue={profile?.year} />
        </label>
        <label className="wide">
          Opis
          <input name="description" defaultValue={profile?.description} />
        </label>
        {options.max > 0 && (
          <label className="wide">
            Profilna slika
            <input
              name="avatar"
              type="file"
              accept="image/jpeg,image/png,image/webp"
            />
          </label>
        )}
        {profile?.avatar && (
          <label className="wide">
            <input type="checkbox" name="removeAvatar" />
            Odstrani sliko
          </label>
        )}
        <div className="wide actions">
          {profile?.deleting ? (
            <p>
              Izbris je bil prekinjen. Ponovno potrdi izbris za nadaljevanje.
            </p>
          ) : (
            <button className="primary" disabled={busy}>
              {id ? "Shrani" : "Dodaj otroka"}
            </button>
          )}
          {id && (
            <button
              type="button"
              className="danger"
              disabled={busy}
              onClick={() => remove(id)}
            >
              Izbriši profil
            </button>
          )}
        </div>
      </form>
    );
  };
  return (
    <article>
      <h2>Profili otrok</h2>
      {Object.entries(profiles).map(([id, profile]) => (
        <details className="row" key={id}>
          <summary>
            {profile.avatar ? (
              <img
                className="avatar"
                alt=""
                src={"data:image/webp;base64," + profile.avatar.toBase64()}
              />
            ) : (
              <span className="initial">{profile.name[0]}</span>
            )}
            <span>
              <b>{profile.name}</b>
              <small>
                {[profile.year, profile.description]
                  .filter(Boolean)
                  .join(" · ") || "Brez opisa"}
              </small>
            </span>
          </summary>
          {form(id)}
        </details>
      ))}
      <details className="row" open={!Object.keys(profiles).length}>
        <summary>
          <span className="initial">
            <Plus />
          </span>
          <b>Nov profil</b>
        </summary>
        {form("")}
      </details>
    </article>
  );
}
