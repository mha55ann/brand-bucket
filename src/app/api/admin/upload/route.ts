import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { randomBytes } from "crypto";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import sharp from "sharp";
import { v2 as cloudinary } from "cloudinary";

export const runtime = "nodejs";

const MAX_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

const hasCloudinary = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET,
);

function uploadToCloudinary(buffer: Buffer): Promise<string> {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "pakeeza-fashion/products", resource_type: "image", format: "webp" },
      (error, result) => {
        if (error || !result?.secure_url) {
          reject(error ?? new Error("Cloudinary did not return an image URL"));
          return;
        }
        resolve(result.secure_url);
      },
    );
    stream.end(buffer);
  });
}

function studioFormat(buffer: Buffer) {
  if (buffer.length < 20) return null;
  if (
    buffer.toString("ascii", 4, 8) === "ftyp" &&
    /^(isom|iso[2-9]|mp4[12]|avc1|M4V )$/.test(buffer.toString("ascii", 8, 12))
  )
    return "mp4";
  if (buffer.readUInt32BE(0) === 0x1a45dfa3 && buffer.subarray(0, 256).includes(Buffer.from("webm")))
    return "webm";
  if (
    buffer.toString("ascii", 0, 4) !== "glTF" ||
    buffer.readUInt32LE(4) !== 2 ||
    buffer.readUInt32LE(8) !== buffer.length ||
    buffer.toString("ascii", 16, 20) !== "JSON"
  )
    return null;
  const length = buffer.readUInt32LE(12);
  if (length > buffer.length - 20) return null;
  try {
    const doc = JSON.parse(buffer.toString("utf8", 20, 20 + length));
    if (
      doc.asset?.version !== "2.0" ||
      !doc.scenes?.length ||
      [...(doc.buffers || []), ...(doc.images || [])].some(
        (resource) => resource.uri && !resource.uri.startsWith("data:"),
      )
    )
      return null;
    return "glb";
  } catch {
    return null;
  }
}

async function uploadStudioFile(buffer: Buffer) {
  const format = studioFormat(buffer);
  if (!format)
    return NextResponse.json({ error: "Use an MP4, WebM or self-contained GLB file." }, { status: 400 });
  const name = randomBytes(16).toString("hex");
  if (hasCloudinary) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
    const url = await new Promise<string>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "brand-bucket/studio",
          resource_type: format === "glb" ? "raw" : "video",
          public_id: format === "glb" ? name + ".glb" : name,
        },
        (error, result) => {
          if (error || !result?.secure_url) reject(error || new Error("Studio upload failed"));
          else resolve(result.secure_url);
        },
      );
      stream.end(buffer);
    });
    return NextResponse.json({ url });
  }
  if (process.env.NODE_ENV === "production")
    return NextResponse.json({ error: "Configure Cloudinary to upload studio media." }, { status: 503 });
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, name + "." + format), buffer);
  return NextResponse.json({ url: "/uploads/" + name + "." + format });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const formData = await req.formData().catch(() => null);
  const file = formData?.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  if (formData?.get("studio") === "1") {
    if ((session.user as { role?: string }).role !== "SUPER_ADMIN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    if (file.size > 4 * 1024 * 1024)
      return NextResponse.json(
        { error: "Studio uploads are limited to 4 MB. Paste a hosted URL for larger files." },
        { status: 413 },
      );
    if (!ALLOWED_MIME.has(file.type)) {
      try {
        return await uploadStudioFile(Buffer.from(await file.arrayBuffer()));
      } catch {
        return NextResponse.json(
          { error: "Studio upload failed. Check the file and storage configuration." },
          { status: 500 },
        );
      }
    }
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "File too large — max 5MB" }, { status: 400 });
  }
  // Trust neither the client-reported MIME type nor the filename/extension —
  // sniff the real content below via sharp, which will throw on anything
  // that isn't a genuine, decodable image (blocks disguised executables,
  // SVG/XML with embedded scripts, polyglot files, etc).
  if (!ALLOWED_MIME.has(file.type)) {
    return NextResponse.json({ error: "Only JPEG, PNG or WebP images are allowed" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  let metadata;
  try {
    metadata = await sharp(buffer).metadata();
    if (!metadata.format || !["jpeg", "png", "webp"].includes(metadata.format)) {
      throw new Error("unrecognized image format");
    }
  } catch {
    return NextResponse.json({ error: "File is not a valid image" }, { status: 400 });
  }

  // Re-encode through sharp rather than saving the original bytes — this
  // strips any non-image payload smuggled inside a technically-valid image
  // container, and normalizes output to webp.
  try {
    const normalized = await sharp(buffer, { failOn: "none" })
      .rotate()
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .toColorspace("srgb")
      .webp({ quality: 82 })
      .toBuffer();

    if (hasCloudinary) {
      return NextResponse.json({ url: await uploadToCloudinary(normalized) });
    }

    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        {
          error:
            "Image storage is not configured. Add the Cloudinary environment variables in your hosting provider.",
        },
        { status: 503 },
      );
    }

    const safeFilename = `${randomBytes(16).toString("hex")}.webp`;
    await mkdir(UPLOAD_DIR, { recursive: true });
    const outPath = path.join(UPLOAD_DIR, safeFilename);
    if (!outPath.startsWith(UPLOAD_DIR)) {
      return NextResponse.json({ error: "Invalid file path" }, { status: 400 });
    }
    await writeFile(outPath, normalized);
    return NextResponse.json({ url: `/uploads/${safeFilename}` });
  } catch (error) {
    console.error("Admin image upload failed", error);
    return NextResponse.json(
      {
        error: hasCloudinary
          ? "The image could not be uploaded to Cloudinary. Check the Cloudinary settings."
          : "The image could not be saved. Check that the uploads folder is writable and try again.",
      },
      { status: 500 },
    );
  }
}
