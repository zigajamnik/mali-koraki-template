import type { ReactNode } from "react";
import { X } from "lucide-react";

/** Skupno okno: glava z ikono, vsebina, ki se pomika, na telefonu od spodaj. */
export function Modal({
  label,
  title,
  subtitle,
  icon,
  tone = "green",
  wide,
  locked,
  close,
  children,
}: {
  /** Ime okna za bralnike zaslona. */
  label: string;
  title: string;
  subtitle?: string;
  icon: ReactNode;
  tone?: "green" | "blue" | "amber" | "violet";
  wide?: boolean;
  /** Med shranjevanjem okna ni mogoče zapreti. */
  locked?: boolean;
  close: () => void;
  children: ReactNode;
}) {
  return (
    <div className="overlay">
      <article
        className={`sheet tone-${tone}${wide ? " wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
      >
        <div className="sheet-head">
          <span className="sheet-icon">{icon}</span>
          <span>
            <h2>{title}</h2>
            {subtitle && <small>{subtitle}</small>}
          </span>
          <button
            type="button"
            className="sheet-close"
            aria-label="Zapri"
            disabled={locked}
            onClick={close}
          >
            <X />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </article>
    </div>
  );
}
