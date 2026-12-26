import { useState } from "react";
import * as api from "../../service";
import { Storage } from "../../components/Storage";
import { RestorePreview } from "../../components/RestorePreview";
import type { SettingsProps } from "../SettingsPage";

type Loaded = Awaited<ReturnType<typeof api.compareBackup>>;

export function BackupSettings({ busy, act, me, uid }: SettingsProps) {
  const [password, setPassword] = useState("");
  const [file, setFile] = useState<File>();
  const [loaded, setLoaded] = useState<Loaded>();
  const last = Number(localStorage.getItem("backup-date"));
  const ready = password.length >= 12 && !busy;
  const run = (task: () => Promise<unknown>, done?: string) =>
    act(async () => {
      await task();
      setPassword("");
    }, done);
  return (
    <>
      <article>
        <h2>Prostor v bazi</h2>
        <Storage />
      </article>
      <article>
        <h2>Varnostne kopije</h2>
        <p>
          {last
            ? "Zadnja kopija iz tega brskalnika: " +
              new Date(last).toLocaleDateString("sl-SI") +
              "."
            : "V tem brskalniku še ni bilo narejene kopije."}
        </p>
        {Date.now() - last > 30 * 24 * 60 * 60 * 1000 && (
          <p className="notice">
            Čas je za varnostno kopijo. Shranite jo na varno mesto.
          </p>
        )}
        <div className="fields">
          <label className="wide">
            Geslo za ZIP (vsaj 12 znakov)
            <input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <small>Geslo potrebujete tudi za obnovo, zato ga shranite.</small>
          </label>
          <div>
            <button
              className="primary"
              disabled={!ready}
              onClick={() => run(() => api.backup(password))}
            >
              Prenesi ZIP
            </button>
          </div>
          <label>
            Obnovi iz ZIP
            <input
              type="file"
              accept=".zip"
              disabled={busy}
              onChange={(e) => {
                setFile(e.target.files?.[0]);
                setLoaded(undefined);
              }}
            />
            <small>
              Najprej se pokažejo razlike. Brez potrditve se nič ne spremeni.
            </small>
          </label>
          <div>
            <button
              disabled={!ready || !file}
              onClick={() =>
                run(async () => {
                  setLoaded(undefined);
                  setLoaded(await api.compareBackup(file!, password));
                }, "Primerjava je pripravljena")
              }
            >
              Primerjaj s trenutnim stanjem
            </button>
          </div>
        </div>
        {loaded && (
          <RestorePreview
            {...loaded}
            busy={busy}
            cancel={() => setLoaded(undefined)}
            apply={(changes) =>
              act(async () => {
                await api.applyBackup(loaded.rows, changes, uid, me.name);
                setLoaded(undefined);
              }, "Končano. Za prikaz vseh sprememb osvežite stran.")
            }
          />
        )}
      </article>
    </>
  );
}
