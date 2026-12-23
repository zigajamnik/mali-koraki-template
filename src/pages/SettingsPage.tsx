import { useState, type Dispatch, type SetStateAction } from "react";
import {
  Baby,
  BookOpen,
  Database,
  Palette,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import type * as api from "../service";
import type { List, Options, Person, Profile } from "../model";
import { BackupSettings } from "./settings/BackupSettings";
import { CategorySettings } from "./settings/CategorySettings";
import { ChildSettings } from "./settings/ChildSettings";
import { DisplaySettings } from "./settings/DisplaySettings";
import { Guide } from "./settings/Guide";
import { PeopleSettings } from "./settings/PeopleSettings";

export type SettingsProps = {
  me: Person;
  email: string;
  uid: string;
  busy: boolean;
  /** Se poveča po vsakem shranjevanju, da obrazci prevzamejo nove vrednosti. */
  revision: number;
  selected: string;
  profiles: List<Profile>;
  people: List<Person>;
  setPeople: Dispatch<SetStateAction<List<Person>>>;
  options: Options;
  setOptions: (options: Options) => void;
  preferences: api.Preferences;
  setPreferences: (preferences: api.Preferences) => void;
  act: (task: () => Promise<unknown>, done?: string) => Promise<void>;
  setMessage: (message: string) => void;
  onProfileDeleted: () => void;
};
const tabs = [
  { title: "Moj račun", Icon: SlidersHorizontal, Panel: DisplaySettings },
  { title: "Otroci", Icon: Baby, Panel: ChildSettings },
  { title: "Osebe", Icon: Users, Panel: PeopleSettings },
  { title: "Kategorije", Icon: Palette, Panel: CategorySettings },
  { title: "Podatki", Icon: Database, Panel: BackupSettings },
  { title: "Navodila", Icon: BookOpen, Panel: Guide },
];
export function SettingsPage(props: SettingsProps) {
  const [active, setActive] = useState(0);
  const { Panel } = tabs[active];
  return (
    <div className="settings">
      {props.me.role == "Administrator" && (
        <div className="tabs" role="tablist" aria-label="Razdelki nastavitev">
          {tabs.map(({ title, Icon }, i) => (
            <button
              key={title}
              role="tab"
              aria-selected={i == active}
              onClick={() => {
                setActive(i);
                props.setMessage("");
              }}
            >
              <Icon />
              {title}
            </button>
          ))}
        </div>
      )}
      <Panel {...props} />
    </div>
  );
}
