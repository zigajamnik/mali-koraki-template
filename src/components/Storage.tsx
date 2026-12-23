import { useState } from "react";
import * as api from "../service";
import { describeError } from "../errors";

const CAPACITY = 1024 ** 3;
const cacheKey = "mali-koraki:storage";
type Estimate = {
  checked: number;
  bytes: number;
  photoBytes: number;
  photos: number;
  entries: number;
};
function size(bytes: number) {
  const [value, unit] =
    bytes >= CAPACITY
      ? [bytes / CAPACITY, "GB"]
      : bytes >= 1024 ** 2
        ? [bytes / 1024 ** 2, "MB"]
        : [bytes / 1024, "kB"];
  return (
    value.toLocaleString("sl-SI", { maximumFractionDigits: 1 }) + " " + unit
  );
}
function cached(): Estimate | undefined {
  try {
    return JSON.parse(localStorage.getItem(cacheKey) || "null") ?? undefined;
  } catch {
    return undefined;
  }
}
/**
 * Firestore brskalniku ne razkrije dejanske porabe, zato jo ocenimo iz
 * dokumentov. Ker to prebere ves dnevnik, se izračuna samo na zahtevo.
 */
export function Storage() {
  const [estimate, setEstimate] = useState(cached),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function check() {
    setBusy(true);
    setMessage("");
    try {
      const rows = await api.snapshot(false);
      const values = Object.values(rows);
      const photos = values.flatMap((v) => v.photos || []);
      const photoBytes = photos.reduce((sum, p) => sum + p.size, 0);
      const next = {
        checked: Date.now(),
        photoBytes,
        bytes: photoBytes + new Blob([JSON.stringify(rows)]).size,
        photos: photos.length,
        entries: values.filter((v) => v.kind == "Zapis").length,
      };
      setEstimate(next);
      if (!api.demo) localStorage.setItem(cacheKey, JSON.stringify(next));
    } catch (reason) {
      setMessage(describeError(reason));
    } finally {
      setBusy(false);
    }
  }
  const free = estimate && Math.max(0, CAPACITY - estimate.bytes);
  const percent = estimate ? (estimate.bytes / CAPACITY) * 100 : 0;
  return (
    <div className="storage">
      {estimate && (
        <>
          <p>
            <b>Prosto še približno {size(free!)}</b> od 1 GB
          </p>
          <progress
            aria-label="Zasedenost baze"
            value={Math.min(100, percent)}
            max={100}
          />
          <p>
            Zasedeno {size(estimate.bytes)} (
            {percent.toLocaleString("sl-SI", { maximumFractionDigits: 1 })} %) ·{" "}
            {estimate.entries} zapisov · {estimate.photos} fotografij (
            {size(estimate.photoBytes)})
            {estimate.photos > 0 &&
              " · prostora še za približno " +
                Math.floor(
                  free! / (estimate.photoBytes / estimate.photos),
                ).toLocaleString("sl-SI") +
                " fotografij"}
          </p>
          {percent >= 70 && (
            <p role="alert">
              ⚠ Prostora zmanjkuje. Naredite varnostno kopijo in odstranite
              nepotrebne fotografije.
            </p>
          )}
          <small>
            Ocena z dne {new Date(estimate.checked).toLocaleString("sl-SI")}, za
            brezplačni paket in brez indeksov. Točna poraba je v Firebase
            Console → Firestore → Usage.
          </small>
        </>
      )}
      <button disabled={busy} onClick={check}>
        {busy ? "Računam …" : estimate ? "Osveži oceno" : "Preveri prostor"}
      </button>
      <p role="alert">{message}</p>
    </div>
  );
}
