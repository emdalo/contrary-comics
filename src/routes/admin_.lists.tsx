import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { AdminPage } from "@/components/admin/admin-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  addOption,
  deleteOption,
  getLists,
  renameOption,
  saveShippingRate,
} from "@/lib/comics/api";
import { amount, parseAmount, SHIPPING_ZONES, type Rates } from "@/lib/comics/listing";
import type { Lists } from "@/lib/comics/lists";
import type { OptionKind } from "@/lib/comics/model";

export const Route = createFileRoute("/admin_/lists")({ component: ListsPage });

const TITLES: Record<Exclude<OptionKind, "weight">, string> = {
  format: "Formats",
  publisher: "Publishers",
  condition: "Conditions",
  writer: "Writers",
  artist: "Artists",
};

type Run = (action: () => Promise<unknown>, done: string) => Promise<boolean>;

function ListsPage() {
  return (
    <AdminPage title="Lists & shipping">
      <ListsEditor />
    </AdminPage>
  );
}

function ListsEditor() {
  const [data, setData] = useState<{ lists: Lists; rates: Rates } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");

  const load = () => getLists().then(setData);

  useEffect(() => {
    load().catch(() => setProblem("Could not load the lists."));
  }, []);

  const run: Run = async (action, done) => {
    setBusy(true);
    setMessage("");
    setProblem("");
    let ok = false;
    try {
      await action();
      await load();
      setMessage(done);
      ok = true;
    } catch (e) {
      setProblem((e as Error).message);
    }
    setBusy(false);
    return ok;
  };

  if (!data) {
    return <p className="mt-6 text-muted">{problem || "Loading…"}</p>;
  }

  return (
    <div className="mt-6 space-y-8">
      <div aria-live="polite" className="sticky top-2 z-10">
        {message && <p className="rounded-md bg-panel p-2 text-sm text-teal">{message}</p>}
        {problem && <p className="rounded-md bg-panel p-2 text-sm text-danger">{problem}</p>}
      </div>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-extrabold">Weight classes and shipping costs</h2>
        <p className="text-sm text-muted">
          Costs in euro per parcel. The Listing button shows these. Leave a box empty if you do not
          ship there.
        </p>
        {data.lists.weight.map(({ value, used }) => (
          <ShippingRow
            key={`${value} ${JSON.stringify(data.rates[value])}`}
            weight={value}
            used={used}
            rate={data.rates[value]}
            busy={busy}
            run={run}
          />
        ))}
        <AddBox kind="weight" placeholder="New class, such as 10-20 kg" busy={busy} run={run} />
      </section>

      {(Object.keys(TITLES) as (keyof typeof TITLES)[]).map((kind) => (
        <details key={kind} className="rounded-md border border-line p-3">
          <summary className="cursor-pointer font-bold">
            {TITLES[kind]} ({data.lists[kind].length})
          </summary>
          <ul className="mt-3 space-y-2">
            {data.lists[kind].map(({ value, used }) => (
              <li key={value}>
                <ValueRow kind={kind} value={value} used={used} busy={busy} run={run} />
              </li>
            ))}
          </ul>
          <div className="mt-3">
            <AddBox kind={kind} placeholder={`New ${kind}`} busy={busy} run={run} />
          </div>
        </details>
      ))}
    </div>
  );
}

/** "10-20" is enough; the unit is added for you. */
const tidy = (kind: OptionKind, text: string) => {
  const value = text.trim();
  return kind === "weight" && /^[\d.,]+-[\d.,]+$/.test(value) ? `${value} kg` : value;
};

const uses = (used: number) => (used === 1 ? "1 comic" : `${used} comics`);

/** A value you can rename, or delete when no comic uses it. */
function ValueRow({
  kind,
  value,
  used,
  busy,
  run,
}: {
  kind: OptionKind;
  value: string;
  used: number;
  busy: boolean;
  run: Run;
}) {
  const [draft, setDraft] = useState(value);
  const to = tidy(kind, draft);

  const rename = (event: FormEvent) => {
    event.preventDefault();
    if (!to || to === value) return;
    void run(
      () => renameOption({ data: { kind, value, to } }),
      `"${value}" is now "${to}"${used ? ` on ${uses(used)}` : ""}.`,
    );
  };

  return (
    <form onSubmit={rename} className="flex flex-wrap items-center gap-2">
      <Input
        aria-label={`Name of ${value}`}
        className="min-w-0 flex-1 basis-32"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      <span className="w-16 text-xs tabular-nums text-subtle">{uses(used)}</span>
      {to && to !== value && (
        <Button type="submit" size="sm" disabled={busy}>
          Rename
        </Button>
      )}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={busy || used > 0}
        title={used ? "Still in use: rename it, or change those comics first." : undefined}
        onClick={() => {
          if (!window.confirm(`Delete "${value}" from the list?`)) return;
          void run(() => deleteOption({ data: { kind, value } }), `"${value}" deleted.`);
        }}
      >
        Delete
      </Button>
    </form>
  );
}

function ShippingRow({
  weight,
  used,
  rate,
  busy,
  run,
}: {
  weight: string;
  used: number;
  rate: Rates[string];
  busy: boolean;
  run: Run;
}) {
  const [draft, setDraft] = useState({
    be: amount(rate.be),
    nl: amount(rate.nl),
    eu: amount(rate.eu),
  });
  const changed = SHIPPING_ZONES.some((z) => draft[z.id] !== amount(rate[z.id]));

  const save = () =>
    run(async () => {
      const be = parseAmount(draft.be);
      const nl = parseAmount(draft.nl);
      const eu = parseAmount(draft.eu);
      if (be === undefined || nl === undefined || eu === undefined) {
        throw new Error("Write shipping costs as numbers, such as 11,75.");
      }
      await saveShippingRate({ data: { weight, rate: { be, nl, eu } } });
    }, `Shipping costs for ${weight} saved.`);

  return (
    <div className="space-y-2 rounded-md border border-line p-3">
      <ValueRow kind="weight" value={weight} used={used} busy={busy} run={run} />
      <div className="grid grid-cols-3 gap-2">
        {SHIPPING_ZONES.map((zone) => (
          <label key={zone.id} className="text-xs font-bold text-teal">
            {zone.label}
            <Input
              aria-label={`${weight} to ${zone.label}`}
              inputMode="decimal"
              className="mt-1 font-normal"
              value={draft[zone.id]}
              onChange={(e) => setDraft({ ...draft, [zone.id]: e.target.value })}
            />
          </label>
        ))}
      </div>
      {changed && (
        <Button type="button" size="sm" disabled={busy} onClick={() => void save()}>
          Save costs
        </Button>
      )}
    </div>
  );
}

function AddBox({
  kind,
  placeholder,
  busy,
  run,
}: {
  kind: OptionKind;
  placeholder: string;
  busy: boolean;
  run: Run;
}) {
  const [draft, setDraft] = useState("");

  const add = async (event: FormEvent) => {
    event.preventDefault();
    const value = tidy(kind, draft);
    if (!value) return;
    if (await run(() => addOption({ data: { kind, value } }), `"${value}" added.`)) setDraft("");
  };

  return (
    <form onSubmit={add} className="flex gap-2">
      <Input
        aria-label={placeholder}
        placeholder={placeholder}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      <Button type="submit" size="sm" variant="outline" className="h-11" disabled={busy}>
        Add
      </Button>
    </form>
  );
}
