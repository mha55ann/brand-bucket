import sharp from "sharp";

export async function decodeReceipt(file: FormDataEntryValue | null) {
  if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024) return null;
  let image: Buffer;
  try {
    const decoder = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 25000000 });
    const meta = await decoder.metadata();
    if (!["jpeg", "png", "webp"].includes(meta.format ?? "")) throw Error();
    image = await decoder
      .rotate()
      .resize(1500, 1500, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer();
    if (image.length > 1024 * 1024) throw Error();
  } catch {
    return null;
  }
  return image;
}
