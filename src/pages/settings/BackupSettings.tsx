import { useState } from "react";
import { Upload } from "lucide-react";
import * as api from "../../service";
import { Storage } from "../../components/Storage";
import { OldTerms } from "./OldTerms";
import { RestoreModal } from "../../components/RestoreModal";
import type { SettingsProps } from "../SettingsPage";

export function BackupSettings({ busy, act, me, uid }: SettingsProps) {
  const [password, setPassword] = useState("");
  const [file, setFile] = useState<File>();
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
        </div>
        <h3>Obnova</h3>
        <label className="drop">
          <Upload />
          <span>
            <b>Naloži varnostno kopijo</b>
            <small>
              Izberite datoteko ZIP. Pred zapisom vidite primerjavo.
            </small>
          </span>
          <input
            type="file"
            accept=".zip"
            aria-label="Naloži varnostno kopijo"
            disabled={busy}
            onChange={(e) => {
              setFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {file && (
          <RestoreModal
            {...{ file, uid, busy, act }}
            by={me.name}
            close={() => setFile(undefined)}
          />
        )}
      </article>
      <OldTerms {...{ busy, act }} />
    </>
  );
}
