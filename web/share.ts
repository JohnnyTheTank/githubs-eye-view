/** The "Share" button: copies the link to the current view, then offers the code to embed it. */
import { embedCode } from "./lib/embed.ts";

async function copy(text: string, button: HTMLButtonElement) {
  const label = button.dataset.label ?? button.textContent ?? "";
  button.dataset.label = label;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = "Copied";
  } catch {
    try {
      // The old way out: a dialog with the text selected.
      window.prompt("Copy this", text);
    } catch {
      // Some embedded browsers have no dialogs.
      button.textContent = "Copy failed";
    }
  }
  setTimeout(() => {
    button.textContent = label;
  }, 2000);
}

/** `currentUrl` writes the selection into the address bar and returns the address. */
export function setupShare(currentUrl: () => string) {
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
    offer();
    void copy(currentUrl(), share);
  });
  embed.addEventListener("click", () => {
    offer();
    void copy(embedCode(currentUrl()), embed);
  });
}
