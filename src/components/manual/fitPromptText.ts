/** Trim unused space after wrapping while preserving the rendered line breaks. */
export function fitPromptText(container: HTMLElement) {
  const paragraphs = Array.from(container.querySelectorAll("p"));
  for (const paragraph of paragraphs) paragraph.style.inlineSize = "";
  for (const paragraph of paragraphs) {
    const range = document.createRange();
    range.selectNodeContents(paragraph);
    const lines = Array.from(range.getClientRects());
    if (!lines.length || !paragraph.clientWidth) continue;
    const longest = Math.ceil(Math.max(...lines.map(line => line.width)));
    paragraph.style.inlineSize = longest + "px";
  }
}
