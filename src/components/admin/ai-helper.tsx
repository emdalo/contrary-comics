import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { getPrompt, savePrompt } from "@/lib/comics/api";
import type { ImportRow } from "@/lib/comics/import";
import type { Options } from "@/lib/comics/model";
import { DEFAULT_PROMPT, fillPrompt, parseAnswer } from "@/lib/comics/prompt";

/** Copy a prompt for any AI chat, then paste its answer back to fill the form. */
export function AiHelper({
  options,
  onFill,
}: {
  options: Options;
  onFill: (row: ImportRow) => void;
}) {
  const [template, setTemplate] = useState<string | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");
  const [fallback, setFallback] = useState("");

  useEffect(() => {
    getPrompt()
      .then((p) => setTemplate(p.template ?? DEFAULT_PROMPT))
      .catch(() => setProblem("Could not load your prompt."));
  }, []);

  const report = (ok: string, bad = "") => {
    setMessage(ok);
    setProblem(bad);
    setFallback("");
  };

  // The drop-down lists must be there, or the prompt would go out without them.
  const ready = template !== null && options.format.length > 0;

  async function copy() {
    const text = fillPrompt(template!, options);
    try {
      await navigator.clipboard.writeText(text);
      report("Prompt copied. Paste it into your AI chat together with your photos.");
    } catch {
      report("", "Copying was blocked. Select the text below and copy it yourself.");
      setFallback(text);
    }
  }

  async function save(next: string | null) {
    setBusy(true);
    try {
      await savePrompt({ data: { template: next } });
      setTemplate(next ?? DEFAULT_PROMPT);
      setDraft(null);
      report(next === null ? "Original prompt restored." : "Prompt saved.");
    } catch (e) {
      report("", `Saving the prompt failed: ${(e as Error).message}`);
    }
    setBusy(false);
  }

  function fill() {
    const row = parseAnswer(answer, options.weight.length ? options.weight : undefined);
    if (!row) return report("", 'No "Title:" line found in this answer. Nothing was changed.');
    onFill(row);
    setAnswer("");
    report(
      "Form filled in. Check every field, especially condition and price. Nothing is saved yet.",
      row.errors.join(". "),
    );
  }

  return (
    <section className="space-y-3 rounded-md border border-line bg-panel p-3">
      <h2 className="text-xs font-bold uppercase tracking-widest text-teal">AI helper</h2>
      <ol className="list-decimal pl-5 text-xs text-muted">
        <li>Copy the prompt and paste it into an AI chat, with photos of the comic.</li>
        <li>Paste the AI's answer below to fill in this form.</li>
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" disabled={!ready} onClick={() => void copy()}>
          Copy prompt
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={template === null}
          onClick={() => setDraft(draft === null ? template : null)}
        >
          {draft === null ? "Edit prompt" : "Cancel"}
        </Button>
      </div>

      {draft !== null && (
        <div className="space-y-2">
          <Textarea
            aria-label="Prompt"
            rows={18}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <p className="text-xs text-subtle">
            {"{{FORMATS}}, {{PUBLISHERS}}, {{CONDITIONS}} and {{WEIGHTS}}"} are replaced by your
            current lists when you copy. Keep the "Title:" … "END" block, or filling in the form
            stops working.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={busy || !draft.trim()}
              onClick={() => void save(draft)}
            >
              Save prompt
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                if (window.confirm("Replace your prompt with the original one?")) void save(null);
              }}
            >
              Restore original
            </Button>
          </div>
        </div>
      )}

      {fallback && (
        <Textarea
          aria-label="Prompt to copy"
          rows={8}
          readOnly
          value={fallback}
          onFocus={(e) => e.target.select()}
        />
      )}

      <Textarea
        aria-label="AI answer"
        rows={3}
        value={answer}
        placeholder="Paste the AI's answer here"
        onChange={(e) => setAnswer(e.target.value)}
      />
      <Button type="button" size="sm" variant="outline" disabled={!answer.trim()} onClick={fill}>
        Fill in form
      </Button>

      {message && (
        <p role="status" className="text-sm text-teal">
          {message}
        </p>
      )}
      {problem && (
        <p role="alert" className="text-sm text-danger">
          {problem}
        </p>
      )}
    </section>
  );
}
