import { useState } from "react";
import * as api from "../../service";
import { Storage } from "../../components/Storage";
import type { SettingsProps } from "../SettingsPage";

export function BackupSettings({ busy, act }: SettingsProps) {
  const [password, setPassword] = useState("");
  const last = Number(localStorage.getItem("backup-date"));
  const ready = password.length >= 12 && !busy;
  const run = (task: () => Promise<unknown>) =>
    act(async () => {
      await task();
      setPassword("");
    });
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
              disabled={!ready}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) run(() => api.restore(file, password));
              }}
            />
          </label>
        </div>
      </article>
    </>
  );
}
