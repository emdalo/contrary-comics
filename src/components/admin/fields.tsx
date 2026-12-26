import { useId, useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";

export const selectClass =
  "h-11 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus-visible:border-forest focus-visible:outline-none";

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <p className="mb-1 text-xs font-bold uppercase tracking-widest text-teal">{label}</p>
      {children}
      {hint && <p className="mt-1 text-xs text-subtle">{hint}</p>}
    </div>
  );
}

const NEW = "__new__";

/** Drop-down that also accepts a new value. */
export function OptionSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  if (adding) {
    return (
      <div className="flex gap-2">
        <Input
          autoFocus
          aria-label={`New ${label.toLowerCase()}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={`New ${label.toLowerCase()}`}
        />
        <button type="button" className="text-xs text-teal" onClick={() => setAdding(false)}>
          Done
        </button>
      </div>
    );
  }
  const all = value && !options.includes(value) ? [...options, value] : options;
  return (
    <select
      aria-label={label}
      className={selectClass}
      value={value}
      onChange={(e) => {
        if (e.target.value !== NEW) return onChange(e.target.value);
        onChange("");
        setAdding(true);
      }}
    >
      <option value="">Choose…</option>
      {all.map((option) => (
        <option key={option}>{option}</option>
      ))}
      <option value={NEW}>+ Add new…</option>
    </select>
  );
}

/** Several values as removable chips, with suggestions. */
export function Chips({
  label,
  values,
  suggestions = [],
  onChange,
}: {
  label: string;
  values: string[];
  suggestions?: string[];
  onChange: (values: string[]) => void;
}) {
  const [draft, setDraft] = useState("");
  const listId = useId();

  const add = () => {
    const added = draft
      .split(";")
      .map((v) => v.trim())
      .filter((v) => v && !values.includes(v));
    if (added.length) onChange([...values, ...added]);
    setDraft("");
  };

  return (
    <div>
      {values.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1">
          {values.map((v) => (
            <button
              key={v}
              type="button"
              aria-label={`Remove ${v}`}
              onClick={() => onChange(values.filter((x) => x !== v))}
              className="rounded-sm border border-line bg-panel px-2 py-1 text-xs hover:border-danger"
            >
              {v} ✕
            </button>
          ))}
        </div>
      )}
      <Input
        aria-label={label}
        list={listId}
        value={draft}
        placeholder="Type and press Enter"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={add}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          add();
        }}
      />
      <datalist id={listId}>
        {suggestions
          .filter((s) => !values.includes(s))
          .map((s) => (
            <option key={s} value={s} />
          ))}
      </datalist>
    </div>
  );
}
