/** Native share sheet, falling back to WhatsApp (as the original app did). */
export async function shareText(text, url, toast) {
  if (navigator.share) {
    try { await navigator.share({ title: "TransitSplit", text, url }); return; }
    catch (e) { if (e.name === "AbortError") return; }
  }
  const opened = window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`, "_blank", "noopener,noreferrer");
  if (opened === null) navigator.clipboard?.writeText(`${text}\n${url}`).then(() => toast?.("Link copied."), () => {});
}
