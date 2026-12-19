// Cover-crop any image onto the exact pixel canvas Play Console requires.
// Shared by the store-assets panel and the feature-graphic tool.
export async function fileToExactSize(file, w, h) {
  const src = await new Promise((ok, bad) => {
    const img = new window.Image();
    img.onload = () => ok(img);
    img.onerror = () => bad(new Error("Image could not be read"));
    img.src = URL.createObjectURL(file);
  });
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  const scale = Math.max(w / src.naturalWidth, h / src.naturalHeight);
  const dw = src.naturalWidth * scale, dh = src.naturalHeight * scale;
  ctx.drawImage(src, (w - dw) / 2, (h - dh) / 2, dw, dh);
  URL.revokeObjectURL(src.src);
  const blob = await new Promise((ok) => c.toBlob(ok, "image/png"));
  return new File([blob], `${w}x${h}.png`, { type: "image/png" });
}

// Same exact-size pass for a URL (Kallel's generated art arrives any size).
export async function urlToExactSize(url, w, h) {
  const res = await fetch(url, { mode: "cors" });
  const blob = await res.blob();
  return fileToExactSize(new File([blob], "src.png", { type: blob.type || "image/png" }), w, h);
}