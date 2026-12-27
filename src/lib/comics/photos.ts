/** Match the names typed in a spreadsheet to the photo files chosen with it. Pure, tested. */

const stem = (name: string) => name.replace(/\.[a-z0-9]{2,5}$/i, "");
/** "Hell 14 - 17" and "hell 14-17" are the same name. */
const tidy = (name: string) =>
  name
    .toLowerCase()
    .replace(/\s*-\s*/g, "-")
    .replace(/\s+/g, " ")
    .trim();
const byName = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/**
 * Each entry is a file name ("IMG_2041.jpg", with or without extension) or a
 * code followed by a number in the file names: "weaponx" matches "weaponx-1.jpg"
 * and "weaponx (2).jpg", but not "weaponx-pe-1.jpg", which belongs to another
 * book. Returns positions in `files`, in the order to show them.
 */
export function matchPhotos(refs: string[], files: string[]) {
  const found: number[] = [];
  const missing: string[] = [];
  for (const ref of refs) {
    const wanted = tidy(ref);
    const all = files.map((name, at) => ({ name: tidy(name), at }));
    let hits = all.filter((f) => f.name === wanted || stem(f.name) === wanted);
    if (!hits.length) {
      hits = all.filter(
        (f) =>
          f.name.startsWith(wanted) && /^[-_ .(]+\d+\)?$/.test(stem(f.name).slice(wanted.length)),
      );
    }
    if (!hits.length) missing.push(ref);
    hits
      .sort((a, b) => byName.compare(stem(a.name), stem(b.name)))
      .forEach((f) => {
        if (!found.includes(f.at)) found.push(f.at);
      });
  }
  return { found, missing };
}
