type Choice = string | { value: string; label: string };
export function Select({
  label,
  empty,
  value,
  onChange,
  options,
}: {
  label?: string;
  /** Besedilo prazne izbire. Brez njega prazna izbira ni na voljo. */
  empty?: string;
  value: string;
  onChange: (value: string) => void;
  options: Choice[];
}) {
  return (
    <select
      aria-label={label ?? empty}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {empty !== undefined && <option value="">{empty}</option>}
      {options.map((option) => {
        const { value, label } =
          typeof option == "string" ? { value: option, label: option } : option;
        return (
          <option key={value} value={value}>
            {label}
          </option>
        );
      })}
    </select>
  );
}
