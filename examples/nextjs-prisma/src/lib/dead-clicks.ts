/** Interactive HTML elements that are expected to receive clicks */
const INTERACTIVE_TAGS = new Set([
  "a", "button", "input", "select", "textarea",
  "label", "summary", "details", "option",
]);

/**
 * Determines if a CSS selector represents a "dead click" —
 * a click on a non-interactive element (div, span, p, section, etc.).
 *
 * Heuristic: if the selector starts with an interactive tag or contains
 * a known interactive class pattern, it's NOT a dead click.
 */
export function isDeadClick(selector: string | null | undefined): boolean {
  if (!selector) return true;

  const lower = selector.toLowerCase().trim();

  // #id selectors — can't determine interactivity, assume NOT dead
  if (lower.startsWith("#")) return false;

  // Tag-based selector: extract the tag name
  const tagMatch = lower.match(/^([a-z][a-z0-9]*)/);
  if (tagMatch && INTERACTIVE_TAGS.has(tagMatch[1])) return false;

  // Class-based selector: check for known interactive class patterns
  if (
    lower.includes("btn") || lower.includes("button") ||
    lower.includes("link") || lower.includes("clickable") ||
    lower.includes("toggle") || lower.includes("tab") ||
    lower.includes("menu-item") || lower.includes("dropdown")
  ) {
    return false;
  }

  return true;
}
