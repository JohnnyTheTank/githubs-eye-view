/** Embed mode (`?embed=1`): the bare map for use in an iframe on another page (docs/features/embed.md). */

export const isEmbed = (search: string) => new URLSearchParams(search).get("embed") === "1";

/** The same view as a full page. */
export function fullViewUrl(href: string): string {
  const url = new URL(href);
  url.searchParams.delete("embed");
  return url.href;
}

/** HTML that shows the view at `href` inside another page; `params` such as `scheme` and `lang` go into its query. */
export function embedCode(href: string, params: Record<string, string | undefined> = {}): string {
  const url = new URL(href);
  url.search = "?embed=1";
  for (const [key, value] of Object.entries(params)) if (value) url.searchParams.set(key, value);
  const src = url.href.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  return `<iframe src="${src}" width="100%" height="500" style="border:0" loading="lazy" title="GitHub's Eye View"></iframe>`;
}
