/** Only the formatting the editor can produce survives; scripts and links do not. */
import sanitizeHtml from "sanitize-html";

const color = /^(#[0-9a-f]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/i;

const styles: sanitizeHtml.IOptions["allowedStyles"] = {
  "*": {
    color: [color],
    "background-color": [color],
    "font-size": [/^\d{1,2}(\.\d+)?(px|em|rem)$/],
    "font-family": [/^[a-z0-9 ,'"-]+$/i],
  },
};

export function cleanDescription(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ["p", "br", "strong", "em", "u", "span", "ul", "ol", "li"],
    allowedAttributes: { span: ["style"] },
    allowedStyles: styles,
  });
}

export function cleanTitle(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ["strong", "em", "u", "span"],
    allowedAttributes: { span: ["style"] },
    allowedStyles: styles,
  }).trim();
}
