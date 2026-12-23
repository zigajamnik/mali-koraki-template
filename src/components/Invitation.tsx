import { useState } from "react";
import { Copy, Mail } from "lucide-react";
import { Modal } from "./Modal";

/** Pripravljeno sporočilo v uporabnikovem e-poštnem programu. */
export const mailLink = (address: string, subject: string, body: string) =>
  "mailto:" +
  encodeURIComponent(address).replace("%40", "@") +
  "?subject=" +
  encodeURIComponent(subject) +
  "&body=" +
  encodeURIComponent(body);
export function Invitation({
  address,
  close,
}: {
  address: string;
  close: () => void;
}) {
  const [copied, setCopied] = useState(false);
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
  const link = mailLink(address, subject, body);
  return (
    <Modal
      label="Vabilo"
      title="Vabilo"
      subtitle={address}
      icon={<Mail />}
      close={close}
    >
      <div className="letter">
        <b>{subject}</b>
        <p className="whitespace-pre-line">{body}</p>
      </div>
      <p className="hint">
        Pošiljanje potrdi v e-poštnem programu. Če se ne odpre, besedilo
        kopiraj.
      </p>
      <div className="sheet-foot">
        <a className="cta" href={link}>
          Odpri v e-pošti
        </a>
        <button
          onClick={() =>
            navigator.clipboard.writeText(body).then(() => setCopied(true))
          }
        >
          <Copy />
          {copied ? "Kopirano" : "Kopiraj besedilo"}
        </button>
      </div>
    </Modal>
  );
}
