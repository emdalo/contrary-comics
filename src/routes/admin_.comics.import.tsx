import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AdminPage } from "@/components/admin/admin-page";
import { Button } from "@/components/ui/button";
import {
  updateComics,
  getOptions,
  getUploadStatus,
  importComics,
  listComics,
} from "@/lib/comics/api";
import {
  decodeCsv,
  guessDelimiter,
  additionsFor,
  parseTable,
  type ImportRow,
} from "@/lib/comics/import";
import {
  STATUS_LABELS,
  formatPrice,
  type Comic,
  type Media,
  type Options,
} from "@/lib/comics/model";
import { matchPhotos } from "@/lib/comics/photos";
import { uploadMedia } from "@/lib/comics/upload";

export const Route = createFileRoute("/admin_/comics/import")({ component: ImportPage });

function ImportPage() {
  return (
    <AdminPage title="Bulk import">
      <Importer />
    </AdminPage>
  );
}

/** `target`: this comic is already saved; only the listed things are added to it. */
type Target = { id: string; photos: boolean; links: string[] };
type Row = ImportRow & { notes: string[]; selected: boolean; target?: Target };

const keyOf = (c: { title: string; issue: string; format: string }) =>
  `${c.title}|${c.issue}|${c.format}`.toLowerCase();

async function readTable(file: File): Promise<unknown[][]> {
  if (/\.xlsx$/i.test(file.name)) {
    const { readSheet } = await import("read-excel-file/browser");
    return readSheet(file);
  }
  if (!/\.csv$/i.test(file.name)) {
    throw new Error("Use an .xlsx or .csv file. Save an old .xls file as .xlsx first.");
  }
  const { default: Papa } = await import("papaparse");
  const text = decodeCsv(await file.arrayBuffer()).replace(/^\uFEFF/, "");
  return Papa.parse<string[]>(text, { delimiter: guessDelimiter(text) }).data;
}

/** Point out what will be new, and what looks like a double. */
function annotate(rows: ImportRow[], options: Options, existing: Comic[]): Row[] {
  const titles = new Set(existing.map(keyOf));
  // With two saved comics of the same name, the one still without photos gets the additions.
  const saved = new Map(
    [...existing].sort((a, b) => b.media.length - a.media.length).map((c) => [keyOf(c), c]),
  );
  const known = new Map(
    Object.entries(options).map(([kind, values]) => [
      kind,
      new Set(values.map((v) => v.toLowerCase())),
    ]),
  );
  return rows.map((row) => {
    const c = row.comic;
    const notes: string[] = [];
    const fresh = (kind: string, label: string, value: string) => {
      if (value && !known.get(kind)!.has(value.toLowerCase())) notes.push(`New ${label}: ${value}`);
    };
    fresh("format", "format", c.format);
    fresh("publisher", "publisher", c.publisher);
    fresh("weight", "weight class", c.weight);
    fresh("condition", "condition", c.condition);
    const key = keyOf(c);
    const double = titles.has(key);
    const match = saved.get(key);
    saved.delete(key);
    const adds = match && additionsFor(row, match);
    const target =
      match && adds && (adds.photos || adds.links.length) ? { id: match.id, ...adds } : undefined;
    if (target) {
      const what = [target.photos && "the photos", ...target.links.map((l) => `the ${l} link`)];
      notes.push(`Already in your list: only adds ${what.filter(Boolean).join(", ")}`);
    } else if (double) notes.push("Looks like a double (same title, issue and format)");
    titles.add(key);
    return { ...row, notes, target, selected: !row.errors.length && (!double || !!target) };
  });
}

function Importer() {
  const [rows, setRows] = useState<Row[]>([]);
  const [ignored, setIgnored] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [canUpload, setCanUpload] = useState(true);
  const [progress, setProgress] = useState("");
  const names = files.map((f) => f.name);
  const hasPhotos = (r: Row) =>
    r.comic.media.length > 0 || matchPhotos(r.photos, names).found.length > 0;
  const chosen = rows.filter(
    (r) => r.selected && (!r.target || r.target.links.length || hasPhotos(r)),
  );
  const fresh = chosen.filter((r) => !r.target);
  const additions = chosen.filter((r) => r.target);
  const adding = [
    additions.some((r) => r.target!.photos && hasPhotos(r)) && "photos",
    additions.some((r) => r.target!.links.length) && "links",
  ]
    .filter(Boolean)
    .join(" and ");
  const used = new Set(rows.flatMap((r) => matchPhotos(r.photos, names).found));

  useEffect(() => {
    getUploadStatus()
      .then((s) => setCanUpload(s.enabled))
      .catch(() => setCanUpload(false));
  }, []);

  async function open(file: File) {
    setMessage("");
    setDone("");
    setRows([]);
    setBusy(true);
    try {
      const [options, existing] = await Promise.all([getOptions(), listComics()]);
      const result = parseTable(await readTable(file), options.weight);
      if (result.missingTitle)
        throw new Error('The first row must contain a column called "Title".');
      if (!result.rows.length) throw new Error("No rows found below the header.");
      if (result.rows.length > 1000) throw new Error("At most 1000 rows per file.");
      setRows(annotate(result.rows, options, existing));
      setIgnored(result.unknownColumns);
    } catch (e) {
      setMessage((e as Error).message);
    }
    setBusy(false);
  }

  async function run() {
    setBusy(true);
    setMessage("");
    try {
      // Photos first: a comic is only saved when all its photos are online.
      const uploaded = new Map<number, Media>();
      const needsPhotos = chosen.filter((r) => !r.target || r.target.photos);
      const wanted = [...new Set(needsPhotos.flatMap((r) => matchPhotos(r.photos, names).found))];
      for (const [n, at] of wanted.entries()) {
        setProgress(`Uploading photo ${n + 1} of ${wanted.length}…`);
        uploaded.set(at, await uploadMedia(files[at]));
      }
      setProgress("");
      const mediaOf = (r: Row) => [
        ...matchPhotos(r.photos, names).found.map((at) => uploaded.get(at)!),
        ...r.comic.media,
      ];
      const parts: string[] = [];
      if (fresh.length) {
        const comics = fresh.map((r) => ({ ...r.comic, media: mediaOf(r) }));
        const { count } = await importComics({ data: { comics } });
        parts.push(`${count} comics imported`);
      }
      if (additions.length) {
        const comics = additions.map((r) => ({
          id: r.target!.id,
          media: r.target!.photos ? mediaOf(r) : [],
          saleLinks: r.comic.saleLinks,
        }));
        const { count } = await updateComics({ data: { comics } });
        parts.push(`${adding} added to ${count} comics`);
      }
      setDone(`${parts.join(", ")}.`);
      setRows([]);
      setFiles([]);
    } catch (e) {
      setMessage(`The import stopped: ${(e as Error).message}`);
    }
    setProgress("");
    setBusy(false);
  }

  return (
    <div className="mt-4 space-y-4">
      <p className="text-sm text-muted">
        Start from the template:{" "}
        <a className="text-teal underline" href="/templates/contrary-comics-template.xlsx" download>
          Excel
        </a>{" "}
        or{" "}
        <a className="text-teal underline" href="/templates/contrary-comics-template.csv" download>
          CSV
        </a>
        . Only Title is required. Separate several writers, artists, tags or links with “;”.
      </p>
      <div className="space-y-1 rounded-md border border-line bg-panel p-3 text-sm text-muted">
        <p className="font-bold text-ink">Photos</p>
        <p>
          In the column “Photo/Video links”, type a file name (IMG_2041.jpg) or a code: “hellblazer”
          takes hellblazer-1.jpg, hellblazer-2.jpg and so on. Number 1 is the cover. Web links work
          too.
        </p>
        <p>Photos are shrunk to 2000 px for you. Choose them here, all at once:</p>
        <input
          type="file"
          aria-label="Photos"
          multiple
          disabled={!canUpload || busy}
          accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
          className="text-sm"
          onChange={(e) => setFiles([...(e.target.files ?? [])])}
        />
        {!canUpload && <p>File upload is not switched on: no storage is connected.</p>}
        {files.length > 0 && (
          <p className="text-teal">
            {files.length} file(s) chosen
            {rows.length > 0 && `, ${files.length - used.size} not used by any row`}.
          </p>
        )}
      </div>
      <p className="text-sm font-bold">Spreadsheet</p>
      <input
        type="file"
        aria-label="Spreadsheet file"
        accept=".xlsx,.csv"
        className="text-sm"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void open(file);
          e.target.value = "";
        }}
      />
      {busy && <p className="text-sm text-teal">{progress || "Working…"}</p>}
      {message && (
        <p role="alert" className="text-sm text-danger">
          {message}
        </p>
      )}
      {done && (
        <p role="status" className="text-sm text-teal">
          {done}{" "}
          <Link to="/admin/comics" className="underline">
            View them
          </Link>
        </p>
      )}
      {ignored.length > 0 && rows.length > 0 && (
        <p className="text-sm text-muted">Ignored columns: {ignored.join(", ")}</p>
      )}
      {rows.length > 0 && (
        <>
          <p className="text-sm text-muted">Check the list. Nothing is saved yet.</p>
          <ul className="divide-y divide-line rounded-md border border-line">
            {rows.map((r, i) => (
              <li key={r.line} className="flex items-start gap-3 p-3 text-sm">
                <input
                  type="checkbox"
                  aria-label={`Import row ${r.line}`}
                  checked={r.selected}
                  disabled={r.errors.length > 0}
                  onChange={(e) =>
                    setRows(
                      rows.map((x, at) => (at === i ? { ...x, selected: e.target.checked } : x)),
                    )
                  }
                />
                <div className="min-w-0 flex-1">
                  <p className="font-bold">
                    <span className="mr-2 text-xs text-subtle">row {r.line}</span>
                    {r.comic.title || "(no title)"}
                  </p>
                  <p className="text-xs text-muted">
                    {[
                      r.comic.format,
                      r.comic.publisher,
                      r.comic.condition,
                      STATUS_LABELS[r.comic.status],
                      formatPrice(r.comic.priceCents),
                      r.comic.media.length && `${r.comic.media.length} link(s)`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {r.photos.length > 0 && (
                    <p className="text-xs text-muted">
                      {matchPhotos(r.photos, names).found.length} photo(s) found
                    </p>
                  )}
                  {matchPhotos(r.photos, names).missing.map((name) => (
                    <p key={name} className="text-xs text-danger">
                      No chosen photo matches “{name}”
                    </p>
                  ))}
                  {r.errors.map((e) => (
                    <p key={e} className="text-xs text-danger">
                      {e}
                    </p>
                  ))}
                  {r.notes.map((n) => (
                    <p key={n} className="text-xs text-teal">
                      {n}
                    </p>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          {files.length > 0 && used.size === 0 && (
            <p role="alert" className="text-sm font-bold text-danger">
              None of your {files.length} photos is named in this spreadsheet. Is the column
              “Photo/Video links” empty? Choose the spreadsheet that has the photo names.
            </p>
          )}
          <Button disabled={busy || !chosen.length} onClick={run}>
            {[
              fresh.length && `Import ${fresh.length} comic${fresh.length === 1 ? "" : "s"}`,
              additions.length &&
                `Add ${adding} to ${additions.length} comic${additions.length === 1 ? "" : "s"}`,
            ]
              .filter(Boolean)
              .join(" + ") || "Nothing to import"}
          </Button>
        </>
      )}
    </div>
  );
}
