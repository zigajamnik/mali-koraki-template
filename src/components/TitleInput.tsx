import { useState } from "react";

const LIMIT = 8;
/** Prosto besedilo z izbiro med preteklimi naslovi. */
export function TitleInput({
  label,
  value,
  suggestions,
  onChange,
}: {
  label: string;
  value: string;
  suggestions: string[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false),
    [active, setActive] = useState(-1);
  const text = value.trim().toLowerCase();
  const found = suggestions
    .filter((s) => s != value && s.toLowerCase().includes(text))
    .slice(0, LIMIT);
  const shown = open && found.length > 0;
  function pick(title: string) {
    onChange(title);
    setOpen(false);
    setActive(-1);
  }
  return (
    <div className="combo">
      <label>
        {label}
        <input
          required
          maxLength={1999}
          autoComplete="off"
          role="combobox"
          aria-expanded={shown}
          aria-controls="past-titles"
          value={value}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onKeyDown={(e) => {
            if (!shown) return;
            if (e.key == "ArrowDown" || e.key == "ArrowUp") {
              e.preventDefault();
              const step = e.key == "ArrowDown" ? 1 : -1;
              setActive((active + step + found.length) % found.length);
            } else if (e.key == "Enter" && active >= 0) {
              e.preventDefault();
              pick(found[active]);
            } else if (e.key == "Escape") setOpen(false);
          }}
        />
      </label>
      {shown && (
        <ul id="past-titles" role="listbox" aria-label="Pretekli naslovi">
          {found.map((title, i) => (
            <li
              key={title}
              role="option"
              aria-selected={i == active}
              // Pred izgubo fokusa, sicer se seznam zapre pred izbiro.
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => pick(title)}
            >
              {title}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
