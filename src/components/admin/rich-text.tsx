import { Extension } from "@tiptap/core";
import { TextStyleKit } from "@tiptap/extension-text-style";
import { useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Italic, Underline } from "lucide-react";
import { cn } from "@/lib/utils";

const SingleLine = Extension.create({
  name: "singleLine",
  priority: 1000,
  addKeyboardShortcuts: () => ({ Enter: () => true, "Shift-Enter": () => true }),
});

export function useRichText(options: {
  content: string;
  label: string;
  singleLine?: boolean;
  onFocus: (editor: Editor) => void;
}) {
  return useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    content: options.content,
    extensions: [
      StarterKit.configure({
        heading: false,
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
        link: false,
      }),
      TextStyleKit,
      ...(options.singleLine ? [SingleLine] : []),
    ],
    editorProps: {
      attributes: {
        "aria-label": options.label,
        role: "textbox",
        class: cn(
          "rich-text rounded-md border border-line bg-surface px-3 py-2.5 text-ink focus:outline-none focus:border-forest",
          options.singleLine ? "text-lg" : "min-h-48 text-sm leading-relaxed",
        ),
      },
    },
    onFocus: ({ editor }) => options.onFocus(editor),
  });
}

/** Colours that stay readable on the dark theme. */
const TEXT_COLORS = ["#f5f5f5", "#ff00a8", "#00e5ff", "#ffd60a", "#7ddc7a", "#ff8c42"];
const BACKGROUNDS = ["#4a1038", "#05454d", "#4d4100", "#1f3d1e", "#3a3a3a"];
const FONTS = [
  { label: "Default font", value: "" },
  { label: "Serif", value: "Georgia, serif" },
  { label: "Monospace", value: "Courier New, monospace" },
  { label: "Comic", value: "Comic Sans MS, Comic Neue, cursive" },
  { label: "Headline", value: "Impact, sans-serif" },
];
const SIZES = [
  { label: "Normal size", value: "" },
  { label: "Small", value: "0.85em" },
  { label: "Large", value: "1.3em" },
  { label: "Extra large", value: "1.7em" },
];

const control = "h-9 rounded-sm border border-line bg-surface px-2 text-xs text-ink";

/** One toolbar; it formats whichever text field was used last. */
export function Toolbar({ editor }: { editor: Editor | null }) {
  const run = () => editor!.chain().focus();
  const style = editor?.getAttributes("textStyle") ?? {};
  const marks = [
    { label: "Bold", icon: Bold, name: "bold", toggle: () => run().toggleBold().run() },
    { label: "Italic", icon: Italic, name: "italic", toggle: () => run().toggleItalic().run() },
    {
      label: "Underline",
      icon: Underline,
      name: "underline",
      toggle: () => run().toggleUnderline().run(),
    },
  ];

  const swatches = (
    label: string,
    colors: string[],
    set: (color: string) => void,
    unset: () => void,
  ) => (
    <div className="flex items-center gap-1">
      <span className="text-xs text-muted">{label}</span>
      {colors.map((color) => (
        <button
          key={color}
          type="button"
          aria-label={`${label} ${color}`}
          disabled={!editor}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => set(color)}
          className="size-6 rounded-sm border border-subtle"
          style={{ background: color }}
        />
      ))}
      <button
        type="button"
        aria-label={`${label}: none`}
        disabled={!editor}
        onMouseDown={(e) => e.preventDefault()}
        onClick={unset}
        className={cn(control, "h-6 px-1.5")}
      >
        ✕
      </button>
    </div>
  );

  return (
    <div className="sticky top-16 z-10 flex flex-wrap items-center gap-3 rounded-md border border-line bg-panel p-2">
      <div className="flex gap-1">
        {marks.map((mark) => (
          <button
            key={mark.name}
            type="button"
            aria-label={mark.label}
            aria-pressed={editor?.isActive(mark.name) ?? false}
            disabled={!editor}
            onMouseDown={(e) => e.preventDefault()}
            onClick={mark.toggle}
            className={cn(control, "w-9", editor?.isActive(mark.name) && "border-teal text-teal")}
          >
            <mark.icon className="mx-auto size-4" />
          </button>
        ))}
      </div>
      <select
        aria-label="Font size"
        className={control}
        disabled={!editor}
        value={style.fontSize ?? ""}
        onChange={(e) =>
          e.target.value ? run().setFontSize(e.target.value).run() : run().unsetFontSize().run()
        }
      >
        {SIZES.map((s) => (
          <option key={s.label} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
      <select
        aria-label="Font"
        className={control}
        disabled={!editor}
        value={style.fontFamily ?? ""}
        onChange={(e) =>
          e.target.value ? run().setFontFamily(e.target.value).run() : run().unsetFontFamily().run()
        }
      >
        {FONTS.map((f) => (
          <option key={f.label} value={f.value}>
            {f.label}
          </option>
        ))}
      </select>
      {swatches(
        "Text",
        TEXT_COLORS,
        (color) => run().setColor(color).run(),
        () => run().unsetColor().run(),
      )}
      {swatches(
        "Background",
        BACKGROUNDS,
        (color) => run().setBackgroundColor(color).run(),
        () => run().unsetBackgroundColor().run(),
      )}
    </div>
  );
}
