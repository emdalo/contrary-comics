import type { Editor } from "@tiptap/core";
import { EditorContent } from "@tiptap/react";
import { useEffect, useState, type FormEvent } from "react";
import { AiHelper } from "@/components/admin/ai-helper";
import { Chips, Field, OptionSelect, selectClass } from "@/components/admin/fields";
import { MediaField } from "@/components/admin/media-field";
import { Toolbar, useRichText } from "@/components/admin/rich-text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getOptions, getUploadStatus, saveComic } from "@/lib/comics/api";
import { parsePrice, type ImportRow } from "@/lib/comics/import";
import {
  SALE_SITES,
  STATUSES,
  STATUS_LABELS,
  isWebUrl,
  type ComicInput,
  type Options,
  type Status,
} from "@/lib/comics/model";

const NO_OPTIONS: Options = {
  format: [],
  publisher: [],
  condition: [],
  writer: [],
  artist: [],
  weight: [],
};

export function ComicForm({
  id,
  initial,
  onSaved,
}: {
  id?: string;
  initial: ComicInput;
  onSaved: (id: string, addAnother: boolean) => void;
}) {
  const [comic, setComic] = useState(initial);
  const [price, setPrice] = useState(
    initial.priceCents == null ? "" : String(initial.priceCents / 100),
  );
  const [options, setOptions] = useState(NO_OPTIONS);
  const [uploadsEnabled, setUploadsEnabled] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [active, setActive] = useState<Editor | null>(null);

  const titleEditor = useRichText({
    content: initial.titleHtml,
    label: "Title",
    singleLine: true,
    onFocus: setActive,
  });
  const descriptionEditor = useRichText({
    content: initial.descriptionHtml,
    label: "Description",
    onFocus: setActive,
  });

  useEffect(() => {
    getOptions()
      .then(setOptions)
      .catch(() => setError("Could not load the drop-down lists."));
    getUploadStatus()
      .then((s) => setUploadsEnabled(s.enabled))
      .catch(() => setUploadsEnabled(false));
  }, []);

  const set = <K extends keyof ComicInput>(key: K, value: ComicInput[K]) =>
    setComic((current) => ({ ...current, [key]: value }));

  const whole = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 5);
    return digits ? Number(digits) : null;
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const addAnother = (event.nativeEvent as SubmitEvent).submitter?.dataset.again === "true";
    const title = titleEditor?.getText().trim() ?? "";
    const priceCents = parsePrice(price);
    if (!title) return setError("Title is required.");
    if (priceCents === undefined) return setError("Price is not a number, for example 12,50.");
    const saleLinks = Object.fromEntries(
      Object.entries(comic.saleLinks)
        .map(([site, url]) => [site, url.trim()])
        .filter(([, url]) => url),
    );
    if (!Object.values(saleLinks).every((url) => isWebUrl(String(url)))) {
      return setError("A sales link must start with https://");
    }
    setSaving(true);
    setError("");
    try {
      const saved = await saveComic({
        data: {
          id,
          comic: {
            ...comic,
            title,
            titleHtml: titleEditor?.getHTML() ?? "",
            descriptionHtml: descriptionEditor?.isEmpty ? "" : (descriptionEditor?.getHTML() ?? ""),
            priceCents,
            saleLinks,
          },
        },
      });
      onSaved(saved.id, addAnother);
    } catch (e) {
      setError(`Saving failed: ${(e as Error).message}`);
      setSaving(false);
    }
  }

  /** Copy what the AI found into the form; fields it left empty stay as they were. */
  function fill({ comic: found }: ImportRow) {
    const same = (kind: keyof Options, value: string) =>
      options[kind].find((o) => o.toLowerCase() === value.toLowerCase()) ?? value;
    setComic((c) => ({
      ...c,
      series: found.series || c.series,
      issue: found.issue || c.issue,
      year: found.year || c.year,
      isbn: found.isbn || c.isbn,
      format: found.format ? same("format", found.format) : c.format,
      publisher: found.publisher ? same("publisher", found.publisher) : c.publisher,
      condition: found.condition ? same("condition", found.condition) : c.condition,
      writers: found.writers.length ? found.writers.map((v) => same("writer", v)) : c.writers,
      artists: found.artists.length ? found.artists.map((v) => same("artist", v)) : c.artists,
      tags: found.tags.length ? found.tags : c.tags,
      pages: found.pages ?? c.pages,
      weight: found.weight || c.weight,
      saleLinks: { ...c.saleLinks, ...found.saleLinks },
    }));
    if (found.priceCents != null) setPrice(String(found.priceCents / 100));
    titleEditor?.commands.setContent(found.titleHtml);
    if (found.descriptionHtml) descriptionEditor?.commands.setContent(found.descriptionHtml);
  }

  const select = (key: "format" | "publisher" | "condition", label: string) => (
    <Field label={label}>
      <OptionSelect
        label={label}
        value={comic[key]}
        options={options[key]}
        onChange={(v) => set(key, v)}
      />
    </Field>
  );

  return (
    <form onSubmit={submit} className="mt-6 space-y-5">
      {!id && <AiHelper options={options} onFill={fill} />}

      <MediaField
        media={comic.media}
        uploadsEnabled={uploadsEnabled}
        onBusy={setUploading}
        onChange={(update) => setComic((c) => ({ ...c, media: update(c.media) }))}
      />

      <Toolbar editor={active} />

      <Field label="Title">
        <EditorContent editor={titleEditor} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
        <Field label="Series (optional)">
          <Input
            aria-label="Series"
            value={comic.series}
            onChange={(e) => set("series", e.target.value)}
          />
        </Field>
        <Field label="Issue(s)">
          <Input
            aria-label="Issue"
            value={comic.issue}
            placeholder="21 or 1-20"
            onChange={(e) => set("issue", e.target.value)}
          />
        </Field>
        <Field label="Year">
          <Input
            aria-label="Year"
            value={comic.year}
            placeholder="1989 or 1988-1990"
            onChange={(e) => set("year", e.target.value)}
          />
        </Field>
        <Field label="ISBN" hint="Only if it is printed on the book.">
          <Input
            aria-label="ISBN"
            value={comic.isbn}
            onChange={(e) => set("isbn", e.target.value)}
          />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {select("format", "Format")}
        {select("publisher", "Publisher")}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Writer">
          <Chips
            label="Writer"
            values={comic.writers}
            suggestions={options.writer}
            onChange={(v) => set("writers", v)}
          />
        </Field>
        <Field label="Artist">
          <Chips
            label="Artist"
            values={comic.artists}
            suggestions={options.artist}
            onChange={(v) => set("artists", v)}
          />
        </Field>
        <Field label="Availability">
          <select
            aria-label="Availability"
            className={selectClass}
            value={comic.status}
            onChange={(e) => set("status", e.target.value as Status)}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {select("condition", "Condition")}
        <Field label="Price €">
          <Input
            aria-label="Price"
            inputMode="decimal"
            value={price}
            placeholder="12,50"
            onChange={(e) => setPrice(e.target.value)}
          />
        </Field>
      </div>

      <Field
        label="Tags"
        hint="For search on this site. Google ignores keyword tags: a clear title and description matter more."
      >
        <Chips label="Tags" values={comic.tags} onChange={(v) => set("tags", v)} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Pages">
          <Input
            aria-label="Pages"
            inputMode="numeric"
            value={comic.pages ?? ""}
            onChange={(e) => set("pages", whole(e.target.value))}
          />
        </Field>
        <Field label="Weight">
          <select
            aria-label="Weight"
            className={selectClass}
            value={comic.weight}
            onChange={(e) => set("weight", e.target.value)}
          >
            <option value="">Choose…</option>
            {(comic.weight && !options.weight.includes(comic.weight)
              ? [...options.weight, comic.weight]
              : options.weight
            ).map((w) => (
              <option key={w}>{w}</option>
            ))}
          </select>
        </Field>
      </div>

      <fieldset className="rounded-md border border-line p-3">
        <legend className="px-1 text-sm font-bold">Also for sale on</legend>
        <p className="mb-3 text-xs text-muted">
          Paste the link to your listing. Leave a box empty if it is not for sale there.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {SALE_SITES.map((site) => (
            <Field key={site.id} label={site.label}>
              <Input
                type="url"
                aria-label={`${site.label} link`}
                placeholder="https://…"
                value={comic.saleLinks[site.id] ?? ""}
                onChange={(e) =>
                  set("saleLinks", { ...comic.saleLinks, [site.id]: e.target.value })
                }
              />
            </Field>
          ))}
        </div>
      </fieldset>

      <Field label="Description">
        <EditorContent editor={descriptionEditor} />
      </Field>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={saving || uploading}>
          {saving ? "Saving…" : "Save"}
        </Button>
        {!id && (
          <Button type="submit" variant="outline" data-again="true" disabled={saving || uploading}>
            Save and add another
          </Button>
        )}
      </div>
    </form>
  );
}
