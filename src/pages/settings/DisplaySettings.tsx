import * as api from "../../service";
import { Select } from "../../components/Select";
import type { SettingsProps } from "../SettingsPage";

export function DisplaySettings({
  me,
  email,
  uid,
  busy,
  selected,
  profiles,
  preferences,
  setPreferences,
  act,
}: SettingsProps) {
  const admin = me.role == "Administrator",
    hasProfile = !!profiles[selected];
  const change = (values: Partial<api.Preferences>) =>
    setPreferences({ ...preferences, ...values });
  return (
    <>
      <article>
        <h2>Prijavljeni račun</h2>
        <div className="identity">
          <span className="initial">{me.name[0]}</span>
          <span>
            <b>{me.name}</b>
            <small>{email}</small>
          </span>
          <span className="badge">{me.role}</span>
        </div>
        {!admin && (
          <p>Profile otrok in uporabnike lahko dodaja samo administrator.</p>
        )}
        {!hasProfile && (
          <p>
            {admin
              ? "Za začetek odprite zavihek Otroci in dodajte prvi profil."
              : "Temu računu še ni dodeljen noben profil. Administrator vam ga lahko dodeli v nastavitvah oseb."}
          </p>
        )}
        {!api.demo && (
          <>
            <p>
              Za zamenjavo računa se odjavite in ob naslednji prijavi izberite
              drug Googlov račun.
            </p>
            <button onClick={api.logout}>Odjava</button>
          </>
        )}
      </article>
      <article>
        <h2>Prikaz</h2>
        <form
          className="fields"
          onSubmit={(e) => {
            e.preventDefault();
            act(
              () => api.save({ ["preferences/" + uid]: preferences }),
              "Prikaz je shranjen",
            );
          }}
        >
          <label>
            Tema
            <Select
              value={preferences.theme}
              onChange={(theme) => change({ theme })}
              options={["Sistem", "Svetla", "Temna"]}
            />
          </label>
          <label>
            Pogled koledarja
            <Select
              value={preferences.mode}
              onChange={(mode) => change({ mode })}
              options={["Mesec", "Teden", "Dan", "Seznam"]}
            />
          </label>
          <label>
            Privzeti profil
            <Select
              label="Privzeti profil"
              empty="Prvi dostopni profil"
              value={preferences.preferred}
              onChange={(preferred) => change({ preferred })}
              options={Object.entries(profiles).map(([value, p]) => ({
                value,
                label: p.name,
              }))}
            />
          </label>
          <label>
            Samodejna odjava
            <Select
              value={preferences.idle}
              onChange={(idle) => change({ idle })}
              options={["5", "15", "30", "60"].map((value) => ({
                value,
                label: "Po " + value + " minutah",
              }))}
            />
          </label>
          <label className="wide">
            <input
              type="checkbox"
              disabled={me.advanced !== undefined}
              checked={me.advanced ?? preferences.advanced}
              onChange={(e) => change({ advanced: e.target.checked })}
            />
            V obrazcu vedno odpri dodatna polja
            {me.advanced !== undefined && <small>Določil administrator.</small>}
          </label>
          <div className="wide">
            <button className="primary" disabled={busy}>
              Shrani prikaz
            </button>
          </div>
        </form>
      </article>
    </>
  );
}
