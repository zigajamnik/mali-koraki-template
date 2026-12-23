import { X } from "lucide-react";

export function Invitation({
  address,
  close,
}: {
  address: string;
  close: () => void;
}) {
  const subject = "Vabilo v Mali koraki";
  const body = [
    "Pozdravljeni,",
    "",
    "vabim vas v skupni dnevnik Mali koraki.",
    "",
    new URL("./", window.location.href).href,
    "",
    "Kliknite »Prijava z Googlom« in izberite račun, na katerega ste prejeli to vabilo.",
    "Če vabila niste pričakovali, ga lahko prezrete.",
    "",
    "Lep pozdrav",
  ].join("\r\n");
  const link =
    "mailto:" +
    encodeURIComponent(address).replace("%40", "@") +
    "?subject=" +
    encodeURIComponent(subject) +
    "&body=" +
    encodeURIComponent(body);
  return (
    <div className="overlay">
      <article role="dialog" aria-modal="true" aria-label="Vabilo">
        <h2>
          Vabilo
          <button aria-label="Zapri" onClick={close}>
            <X />
          </button>
        </h2>
        <p>Za · {address}</p>
        <p>
          <b>{subject}</b>
        </p>
        <p className="whitespace-pre-line">{body}</p>
        <a
          className="inline-block rounded-xl bg-[#245742] px-4 py-3 text-white"
          href={link}
        >
          Odpri v e-pošti
        </a>
        <p>
          Pošiljanje potrdi v e-poštnem programu. Če se ne odpre, lahko besedilo
          zgoraj kopiraš.
        </p>
      </article>
    </div>
  );
}
