/** The "Share" button in the toolbar: copies the link to the current view, then offers the code to embed it. */
import { icon } from "./icons.ts";
import { embedCode } from "./lib/embed.ts";
import { t } from "./lib/i18n.ts";

/** Copies `text`; `done` says how it went, `reset` comes two seconds later. */
async function copy(text: string, done: (ok: boolean) => void, reset: () => void) {
  try {
    await navigator.clipboard.writeText(text);
    done(true);
  } catch {
    try {
      // The old way out: a dialog with the text selected.
      window.prompt(t("share.prompt"), text);
    } catch {
      // Some embedded browsers have no dialogs.
      done(false);
    }
  }
  setTimeout(reset, 2000);
}

/**
 * `currentUrl` writes the selection into the address bar and returns the address. `embedParams` are the colour scheme
 * and language the visitor chose, which an embed of this view keeps.
 */
export function setupShare(currentUrl: () => string, embedParams: () => Record<string, string | undefined>) {
  const share = document.getElementById("share") as HTMLButtonElement;
  const extra = document.getElementById("share-extra")!;
  const embed = document.getElementById("embed-code") as HTMLButtonElement;
  let hide: ReturnType<typeof setTimeout> | undefined;
  const offer = () => {
    clearTimeout(hide);
    extra.hidden = false;
    hide = setTimeout(() => {
      extra.hidden = true;
    }, 12_000);
  };
  share.addEventListener("click", () => {
    void copy(
      currentUrl(),
      (ok) => {
        if (ok) offer();
        share.innerHTML = icon(ok ? "check" : "x");
        share.dataset.tip = t(ok ? "share.copied" : "share.failed");
      },
      () => {
        share.innerHTML = icon("share");
        share.dataset.tip = t("share.tip");
      },
    );
  });
  embed.addEventListener("click", () => {
    offer();
    void copy(
      embedCode(currentUrl(), embedParams()),
      (ok) => {
        embed.textContent = t(ok ? "share.embedCopied" : "share.failed");
      },
      () => {
        embed.textContent = t("share.embed");
      },
    );
  });
}
