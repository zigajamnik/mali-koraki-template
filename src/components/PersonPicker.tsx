import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { NEW_PERSON } from "../model";

export type PersonChoice = { value: string; label: string; hint: string };
/** Iskanje ne razlikuje šumnikov in velikih črk. */
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

export function PersonPicker({
  label,
  value,
  people,
  onChange,
}: {
  label: string;
  value: string;
  people: PersonChoice[];
  onChange: (value: string) => void;
}) {
  // Besedilo iskanja obstaja samo, dokler je seznam odprt.
  const [query, setQuery] = useState<string>(),
    [active, setActive] = useState(0);
  const open = query !== undefined;
  const nobody = { value: "", label: "Nikomur", hint: "" },
    fresh = { value: NEW_PERSON, label: "Nova oseba …", hint: "" };
  const words = plain(query ?? "")
    .split(/\s+/)
    .filter(Boolean);
  const found = people.filter((p) =>
    words.every((w) => plain(`${p.label} ${p.hint} ${p.value}`).includes(w)),
  );
  const options = [...(words.length ? [] : [nobody]), ...found, fresh];
  const selected = [nobody, ...people, fresh].find((p) => p.value == value);
  function choose(next: string) {
    onChange(next);
    setQuery(undefined);
  }
  return (
    <div
      className="picker"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setQuery(undefined);
      }}
    >
      <span className="picker-field">
        <Search />
        <input
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-controls="people-list"
          autoComplete="off"
          placeholder={open ? "Ime, odnos ali e-naslov" : ""}
          value={open ? query : (selected?.label ?? value)}
          onFocus={() => {
            setQuery("");
            setActive(0);
          }}
          onClick={() => !open && setQuery("")}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (!open) return;
            if (e.key == "ArrowDown" || e.key == "ArrowUp") {
              e.preventDefault();
              const step = e.key == "ArrowDown" ? 1 : -1;
              setActive((active + step + options.length) % options.length);
            } else if (e.key == "Enter") {
              // Enter izbere osebo in ne odda obrazca.
              e.preventDefault();
              choose(options[active].value);
            } else if (e.key == "Escape") {
              e.preventDefault();
              setQuery(undefined);
            }
          }}
        />
      </span>
      {open && (
        <ul id="people-list" role="listbox" aria-label={label}>
          {options.map((p, i) => (
            <li
              key={p.value}
              role="option"
              aria-selected={p.value == value}
              className={i == active ? "active" : ""}
              ref={(el) => {
                if (i == active) el?.scrollIntoView({ block: "nearest" });
              }}
              // Pritisk ne sme vzeti fokusa polju, sicer se seznam zapre.
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.preventDefault();
                choose(p.value);
              }}
            >
              {p.value == NEW_PERSON && <Plus />}
              <span>{p.label}</span>
              {p.hint && <small>{p.hint}</small>}
            </li>
          ))}
          {!found.length && words.length > 0 && (
            <li className="empty">Ni zadetkov.</li>
          )}
        </ul>
      )}
    </div>
  );
}
