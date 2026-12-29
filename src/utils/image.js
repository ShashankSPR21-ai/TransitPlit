// Spark projects have no Cloud Storage, so photos are cropped to a small square
// and stored as a data URL on the public profile (size capped by security rules).
export async function toAvatarDataUrl(file, size = 160) {
  if (!file?.type?.startsWith("image/")) throw new Error("Choose an image file.");
  if (file.size > 8 * 1024 * 1024) throw new Error("Image must be under 8 MB.");
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const side = Math.min(bitmap.width, bitmap.height);
  canvas.getContext("2d").drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close();
  const url = canvas.toDataURL("image/jpeg", 0.8);
  if (url.length > 60000) throw new Error("That image is too detailed. Try another.");
  return url;
}
