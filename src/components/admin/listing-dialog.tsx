import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { selectClass } from "@/components/admin/fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getShippingRates, saveShippingRate, setWeight } from "@/lib/comics/api";
import {
  SHIPPING_ZONES,
  TITLE_MAX,
  amount,
  listingDescription,
  parseAmount,
  type Rates,
} from "@/lib/comics/listing";
import type { Comic } from "@/lib/comics/model";

type Zones = Record<(typeof SHIPPING_ZONES)[number]["id"], string>;

const NO_ZONES: Zones = { be: "", nl: "", eu: "" };

/** Everything needed to place this comic on a sales site, one copy button per box. */
export function ListingDialog({
  comic,
  onClose,
  onWeight,
}: {
  comic: Comic;
  onClose: () => void;
  onWeight: (weight: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState(comic.title);
  const [description, setDescription] = useState(() => listingDescription(comic.descriptionHtml));
  const [weight, setWeightChoice] = useState(comic.weight);
  const [rates, setRates] = useState<Rates | null>(null);
  const [shipping, setShipping] = useState<Zones>(NO_ZONES);
  const [copied, setCopied] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const photos = comic.media.filter((m) => m.kind === "image");
  const price = amount(comic.priceCents);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    getShippingRates()
      .then(setRates)
      .catch(() => setMessage("Could not load the shipping costs."));
  }, []);

  // The shipping boxes follow the chosen weight.
  useEffect(() => {
    const rate = rates?.[weight];
    setShipping(
      rate ? { be: amount(rate.be), nl: amount(rate.nl), eu: amount(rate.eu) } : NO_ZONES,
    );
  }, [rates, weight]);

  async function copy(label: string, text: string) {
    setMessage("");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
    } catch {
      setCopied("");
      setMessage("Copying was blocked. Select the text and copy it yourself.");
    }
  }

  async function run(action: () => Promise<void>, failure: string) {
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch (e) {
      console.error(e);
      setMessage(failure);
    }
    setBusy(false);
  }

  const storeWeight = () =>
    run(async () => {
      const chosen = weight;
      await setWeight({ data: { id: comic.id, weight: chosen } });
      onWeight(chosen);
      setMessage("Weight saved.");
    }, "Could not save the weight.");

  const storeRate = () =>
    run(async () => {
      const rate = {
        be: parseAmount(shipping.be),
        nl: parseAmount(shipping.nl),
        eu: parseAmount(shipping.eu),
      };
      if (rate.be === undefined || rate.nl === undefined || rate.eu === undefined) {
        return setMessage("Write shipping costs as numbers, such as 11,75.");
      }
      const chosen = weight;
      const saved = { be: rate.be, nl: rate.nl, eu: rate.eu };
      await saveShippingRate({ data: { weight: chosen, rate: saved } });
      setRates((all) => ({ ...all, [chosen]: saved }));
      setMessage(`Shipping costs saved for every ${chosen} parcel.`);
    }, "Could not save the shipping costs.");

  const download = () =>
    run(async () => {
      const name = (comic.title.toLowerCase().match(/[a-z0-9]+/g) ?? ["comic"])
        .join("-")
        .slice(0, 50);
      for (const [i, photo] of photos.entries()) {
        const response = await fetch(photo.url);
        if (!response.ok) throw new Error(`Photo ${i + 1}: ${response.status}`);
        const blob = await response.blob();
        const extension = blob.type.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `${name}-${i + 1}.${extension}`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
      }
    }, "Could not download the photos.");

  const box = (label: string, value: string, children: ReactNode, note?: ReactNode) => (
    <div>
      <div className="mb-1 flex items-end justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-widest text-teal">{label}</p>
        {note && <p className="text-xs tabular-nums text-subtle">{note}</p>}
      </div>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">{children}</div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-11 w-20 shrink-0"
          disabled={!value}
          aria-label={`Copy ${label.toLowerCase()}`}
          onClick={() => void copy(label, value)}
        >
          {copied === label ? "Copied" : "Copy"}
        </Button>
      </div>
    </div>
  );

  const fixed = (label: string, value: string) =>
    box(
      label,
      value,
      <Input aria-label={label} readOnly value={value} placeholder="Not filled in" />,
    );

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label={`Listing for ${comic.title}`}
      className="m-auto max-h-[90vh] w-[min(36rem,calc(100vw-2rem))] overflow-y-auto rounded-md border border-line bg-panel p-4 text-ink backdrop:bg-overlay/70 md:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-bold">Listing</h2>
          <p className="text-xs text-muted">{comic.title}</p>
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={() => dialog.current?.close()}
          className="flex size-11 shrink-0 items-center justify-center rounded-sm hover:bg-ink/5"
        >
          <X className="size-5" />
        </button>
      </div>

      <div className="mt-3 space-y-4">
        {box(
          "Title",
          title,
          <Input aria-label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />,
          title.length > TITLE_MAX ? (
            <span className="text-danger">{`${title.length} / ${TITLE_MAX}: too long`}</span>
          ) : (
            `${title.length} / ${TITLE_MAX}`
          ),
        )}
        {box(
          "Description",
          description,
          <Textarea
            aria-label="Description"
            rows={9}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />,
        )}
        {fixed("Condition", comic.condition)}
        {fixed("Year", comic.year)}
        {fixed("ISBN", comic.isbn)}
        {box(
          "Weight",
          weight,
          <div className="flex gap-2">
            <select
              aria-label="Weight"
              className={selectClass}
              value={weight}
              onChange={(e) => setWeightChoice(e.target.value)}
            >
              <option value="">Choose…</option>
              {[...new Set([...Object.keys(rates ?? {}), comic.weight].filter(Boolean))].map(
                (w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ),
              )}
            </select>
            {weight && weight !== comic.weight && (
              <Button
                type="button"
                size="sm"
                className="h-11"
                disabled={busy}
                onClick={storeWeight}
              >
                Save
              </Button>
            )}
          </div>,
          "parcel, packaging included",
        )}
        {fixed("Price", price)}

        <fieldset className="space-y-3 rounded-md border border-line p-3">
          <legend className="px-1 text-sm font-bold">Shipping costs</legend>
          {SHIPPING_ZONES.map((zone) => (
            <div key={zone.id}>
              {box(
                zone.label,
                shipping[zone.id],
                <Input
                  aria-label={`Shipping to ${zone.label}`}
                  inputMode="decimal"
                  value={shipping[zone.id]}
                  disabled={!weight}
                  onChange={(e) => setShipping({ ...shipping, [zone.id]: e.target.value })}
                />,
              )}
            </div>
          ))}
          <p className="text-xs text-subtle">
            bpost with track &amp; trace, label made online: pickup point in Belgium and the
            Netherlands, home address elsewhere in the EU. Check before you quote it.
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy || !weight || !rates}
            onClick={storeRate}
          >
            Save these as my costs for {weight || "this weight"}
          </Button>
        </fieldset>

        <Button type="button" disabled={busy || !photos.length} onClick={download}>
          Download photos ({photos.length})
        </Button>
        <p role="status" className="text-sm text-muted empty:hidden">
          {message}
        </p>
      </div>
    </dialog>
  );
}
