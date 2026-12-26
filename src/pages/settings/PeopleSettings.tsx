import { useState } from "react";
import { Plus } from "lucide-react";
import * as api from "../../service";
import type { Person } from "../../model";
import { Invitation } from "../../components/Invitation";
import { Visibility } from "../../components/Visibility";
import type { SettingsProps } from "../SettingsPage";

const roles: [Person["role"], string][] = [
  ["Bralec", "Bralec – bere, komentira in se odziva"],
  ["Urednik", "Urednik – tudi piše v dnevnik"],
  ["Izvajalec", "Izvajalec – vidi in izpolnjuje svoje termine"],
  ["Administrator", "Administrator – vidi in ureja vse"],
];
export function PeopleSettings({
  email,
  busy,
  revision,
  profiles,
  people,
  setPeople,
  options,
  act,
  setMessage,
}: SettingsProps) {
  const [invite, setInvite] = useState("");
  /** Kratek opis dostopa, da ga ni treba iskati v obrazcu. */
  function access(person: Person) {
    if (person.role == "Administrator") return "Vidi vse";
    if (person.role == "Izvajalec" && !person.categories?.length)
      return "Samo dodeljeni termini";
    const children = person.children
      .map((id) => profiles[id]?.name)
      .filter(Boolean);
    const categories = person.categories
      ? options.categories
          .filter((c) => person.categories!.includes(c.id))
          .map((c) => c.name)
      : ["vse kategorije"];
    return (
      (children.join(", ") || "Brez otroka") + " · " + categories.join(", ")
    );
  }
  function save(id: string, form: HTMLFormElement) {
    const data = new FormData(form);
    const address = String(data.get("email")).trim().toLowerCase();
    const role = String(data.get("role"));
    const guest = role == "Izvajalec";
    // Izvajalcu so kategorije le neobvezen vpogled, zato jih vedno shranimo.
    const everything =
      !guest && (data.has("everything") || role == "Administrator");
    const categories = data.getAll("category").map(String);
    if (!id && (people[address] || address == email)) {
      setMessage("Ta naslov že obstaja. Uredite obstoječega uporabnika.");
      return;
    }
    if (!everything && !guest && !categories.length) {
      setMessage(
        "Izberite kategorije, ki jih oseba vidi, ali »Vse kategorije«.",
      );
      return;
    }
    setInvite("");
    act(
      async () => {
        if (!everything) await api.alignComments();
        await api.save({
          ["allowedUsers/" + address]: {
            name: data.get("name"),
            relation: data.get("relation"),
            active: data.has("active"),
            children: data.getAll("kid"),
            role,
            ...(!everything && { categories }),
            ...(guest && data.has("propose") && { propose: true }),
            ...(guest && data.has("record") && { record: true }),
            ...(data.get("advanced") && {
              advanced: data.get("advanced") == "open",
            }),
            family: data.has("family"),
            photos: data.has("photos"),
          },
        });
        if (!id && data.has("active")) setInvite(address);
      },
      "Shranjeno: " + data.get("name"),
    );
  }
  function remove(id: string) {
    if (
      !confirm(
        `Odstranim uporabnika ${people[id].name} (${id}) iz aplikacije Mali koraki? Oseba bo izgubila dostop. Njeni zapisi in komentarji bodo ostali.`,
      )
    )
      return;
    act(async () => {
      await api.save({ ["allowedUsers/" + id]: null });
      setPeople((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
    });
  }
  const check = (
    name: string,
    label: string,
    checked: boolean,
    value?: string,
  ) => (
    <label className="chip" key={name + value}>
      <input
        type="checkbox"
        name={name}
        value={value}
        defaultChecked={checked}
      />
      {label}
    </label>
  );
  const form = (id: string) => {
    const person: Person | undefined = people[id];
    return (
      <form
        key={id + revision}
        className="fields"
        onSubmit={(e) => {
          e.preventDefault();
          save(id, e.currentTarget);
        }}
      >
        <label>
          Ime
          <input name="name" required defaultValue={person?.name} />
        </label>
        <label>
          Odnos
          <input
            name="relation"
            defaultValue={person?.relation}
            placeholder="Npr. fizioterapevt"
          />
        </label>
        <label>
          Googlov e-naslov
          <input
            type="email"
            name="email"
            readOnly={!!id}
            required
            defaultValue={id}
          />
        </label>
        <label>
          Vloga
          <select name="role" defaultValue={person?.role}>
            {roles.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="wide">
          <legend>Otroci</legend>
          <div className="chips">
            {Object.entries(profiles).map(([key, p]) =>
              check("kid", p.name, !!person?.children.includes(key), key),
            )}
          </div>
        </fieldset>
        <fieldset className="wide access">
          <legend>
            <span className="for-writers">
              Katere kategorije vidi in vanje piše
            </span>
            <span className="for-guests">
              Dodaten vpogled v kategorije (neobvezno)
            </span>
          </legend>
          <div className="chips">
            {check(
              "everything",
              "Vse kategorije",
              !!person && !person.categories,
            )}
          </div>
          <div className="chips limited">
            {options.categories.map((c) =>
              check(
                "category",
                c.name,
                !!person?.categories?.includes(c.id),
                c.id,
              ),
            )}
          </div>
        </fieldset>
        <div className="wide for-guests">
          <div className="chips">
            {check("record", "Lahko dodaja nove zapise", !!person?.record)}
            {check("propose", "Lahko predlaga termine", !!person?.propose)}
          </div>
        </div>
        <fieldset className="wide">
          <legend>Dodatno</legend>
          <div className="chips">
            {check(
              "photos",
              "Vidi fotografije drugih oseb",
              person?.photos !== false,
            )}
            {check(
              "family",
              "Vidi tudi skrite zapise",
              !!person && person.family !== false,
            )}
            {check("active", "Dostop je omogočen", person?.active ?? true)}
          </div>
        </fieldset>
        <label className="wide">
          Dodatna polja v obrazcu (»Več podatkov«)
          <select
            name="advanced"
            defaultValue={
              person?.advanced === undefined
                ? ""
                : person.advanced
                  ? "open"
                  : "closed"
            }
          >
            <option value="">Po izbiri osebe</option>
            <option value="open">Vedno odprta</option>
            <option value="closed">Vedno zložena</option>
          </select>
        </label>
        <div className="wide actions">
          <button className="primary" disabled={busy}>
            {id ? "Shrani" : "Dodaj osebo"}
          </button>
          {person?.active && (
            <button type="button" onClick={() => setInvite(id)}>
              Pripravi vabilo
            </button>
          )}
          {id && (
            <button
              type="button"
              className="danger"
              disabled={busy}
              onClick={() => remove(id)}
            >
              Odstrani uporabnika
            </button>
          )}
        </div>
      </form>
    );
  };
  return (
    <>
      <article>
        <h2>Osebe z dostopom</h2>
        {invite && (
          <Invitation
            key={invite}
            address={invite}
            close={() => setInvite("")}
          />
        )}
        {Object.entries(people)
          .filter(([id]) => id != email)
          .sort(([, a], [, b]) => a.name.localeCompare(b.name, "sl"))
          .map(([id, person]) => (
            <details className="row" key={id}>
              <summary>
                <span className="initial">{person.name[0]}</span>
                <span>
                  <b>{person.name}</b>
                  <small>{person.relation || id}</small>
                  <small>{access(person)}</small>
                </span>
                <span className={person.active ? "badge" : "badge off"}>
                  {person.active ? person.role : "Brez dostopa"}
                </span>
              </summary>
              {form(id)}
            </details>
          ))}
        <details className="row">
          <summary>
            <span className="initial">
              <Plus />
            </span>
            <span>
              <b>Nova oseba</b>
              <small>Po shranjevanju lahko pošlješ vabilo po e-pošti.</small>
            </span>
          </summary>
          {form("")}
        </details>
      </article>
      <article>
        <h2>Kako deluje vidnost</h2>
        <Visibility act={act} />
      </article>
    </>
  );
}
