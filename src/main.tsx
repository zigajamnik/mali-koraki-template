import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowRight } from "lucide-react";
import * as api from "./service";
import type { Person } from "./model";
import { Diary, logo } from "./Diary";
import "./style.css";

function loginError(reason: unknown) {
  const code =
    reason && typeof reason === "object" && "code" in reason
      ? String(reason.code)
      : "";
  switch (code) {
    case "auth/unauthorized-domain":
      return (
        "Prijava na domeni " +
        location.hostname +
        " ni omogočena. Administrator jo mora dodati v Firebase Authentication → Settings → Authorized domains."
      );
    case "auth/popup-blocked":
      return "Brskalnik je preprečil odprtje Googlove prijave. Dovoli pojavna okna za to stran in poskusi znova.";
    case "auth/popup-closed-by-user":
      return "Prijavno okno se je zaprlo pred zaključkom prijave. Poskusi znova.";
    case "auth/cancelled-popup-request":
      return "Prijava je že v teku. Dokončaj jo v odprtem oknu.";
    case "auth/network-request-failed":
      return "Povezava z Googlovo prijavo ni uspela. Preveri internetno povezavo.";
    case "auth/web-storage-unsupported":
      return "Za prijavo omogoči shranjevanje podatkov spletnega mesta v brskalniku.";
    default:
      return (
        "Prijava ni uspela. Poskusi znova." +
        (/^auth\/[a-z-]+$/.test(code) ? " (" + code + ")" : "")
      );
  }
}
function App() {
  const [checking, setChecking] = useState(api.ready),
    [session, setSession] = useState<{ email: string; uid: string }>(),
    [person, setPerson] = useState<Person>(),
    [message, setMessage] = useState("");
  useEffect(() => {
    if (api.ready)
      api
        .restoreSession()
        .then(setSession)
        .catch((reason) => setMessage(loginError(reason)))
        .finally(() => setChecking(false));
  }, []);
  useEffect(() => {
    if (session)
      return api.observe(session.email, (p) => {
        setPerson(p?.active ? p : undefined);
        setMessage(
          p?.active
            ? ""
            : "Dostop do aplikacije je omogočen samo povabljenim uporabnikom. Obrnite se na administratorja.",
        );
      });
  }, [session]);
  return session && person ? (
    <Diary key={JSON.stringify(person)} me={person} {...session} />
  ) : (
    <center>
      <article>
        {logo}
        <div className="land" />
        <h1>Vsak korak šteje.</h1>
        <p>
          Skupaj spremljajmo napredek, od prvih poskusov do velikih dosežkov.
        </p>
        {api.demo && (
          <p>
            <b>Demonstracija</b> · Uporabljajte samo izmišljene podatke.
            Spremembe se ob osvežitvi izbrišejo.
          </p>
        )}
        {checking || (session && !message) ? (
          <p>Preverjam prijavo …</p>
        ) : api.ready ? (
          <button
            className="primary"
            onClick={() =>
              api
                .login()
                .then((s) => {
                  setMessage("");
                  setPerson(undefined);
                  setSession(s);
                })
                .catch((reason) => setMessage(loginError(reason)))
            }
          >
            {api.demo ? "Odpri demonstracijo" : "Prijava z Googlom"}{" "}
            <ArrowRight />
          </button>
        ) : (
          <p>Manjka nastavitev Firebase.</p>
        )}
        <p role="alert">{message}</p>
        {session && <button onClick={api.logout}>Odjava</button>}
        <small>Različica {__APP_VERSION__}</small>
      </article>
    </center>
  );
}
if (
  import.meta.env.PROD &&
  location.protocol === "http:" &&
  !window.isSecureContext &&
  !api.demo
) {
  const secure = new URL(location.href);
  secure.protocol = "https:";
  location.replace(secure.href);
} else createRoot(document.getElementById("root")!).render(<App />);
