/** The "Share" button in the toolbar: copies the link to the current view, then offers the code to embed it. */
import { icon } from "./icons.ts";
import { embedCode } from "./lib/embed.ts";

/** Copies `text`; `done` says how it went, `reset` comes two seconds later. */
async function copy(text: string, done: (ok: boolean) => void, reset: () => void) {
  try {
    await navigator.clipboard.writeText(text);
    done(true);
  } catch {
    try {
      // The old way out: a dialog with the text selected.
      window.prompt("Copy this", text);
    } catch {
      // Some embedded browsers have no dialogs.
      done(false);
    }
  }
  setTimeout(reset, 2000);
}

/** `currentUrl` writes the selection into the address bar and returns the address. */
export function setupShare(currentUrl: () => string) {
  const share = document.getElementById("share") as HTMLButtonElement;
  const extra = document.getElementById("share-extra")!;
  const embed = document.getElementById("embed-code") as HTMLButtonElement;
  const tip = share.dataset.tip ?? "";
  const embedLabel = embed.textContent ?? "";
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
        share.dataset.tip = ok ? "Link copied" : "Copy failed";
      },
      () => {
        share.innerHTML = icon("share");
        share.dataset.tip = tip;
      },
    );
  });
  embed.addEventListener("click", () => {
    offer();
    void copy(
      embedCode(currentUrl()),
      (ok) => {
        embed.textContent = ok ? "Copied" : "Copy failed";
      },
      () => {
        embed.textContent = embedLabel;
      },
    );
  });
}
