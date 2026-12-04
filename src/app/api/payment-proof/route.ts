import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import sharp from "sharp";
import { v2 as cloudinary } from "cloudinary";
import { rateLimit, clientKey } from "@/lib/rate-limit";

export const runtime = "nodejs";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const hasCloudinary = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET,
);

function uploadToCloudinary(buffer: Buffer): Promise<string> {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "brand-bucket/payment-proofs", resource_type: "image", format: "webp" },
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

export async function POST(req: Request) {
  const limit = rateLimit(`payment-proof:${clientKey(req)}`, 5, 60_000);
  if (!limit.ok) {
    return NextResponse.json({ error: "Too many uploads. Please wait and try again." }, { status: 429 });
  }

  const formData = await req.formData().catch(() => null);
  const file = formData?.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "Choose a payment screenshot first." }, { status: 400 });
  }
  if (file.size <= 0 || file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Screenshot must be no larger than 5MB." }, { status: 400 });
  }
  if (!ALLOWED_MIME.has(file.type)) {
    return NextResponse.json({ error: "Only JPEG, PNG or WebP screenshots are allowed." }, { status: 400 });
  }

  let normalized: Buffer;
  try {
    normalized = await sharp(Buffer.from(await file.arrayBuffer()))
      .rotate()
      .resize(1800, 1800, { fit: "inside", withoutEnlargement: true })
      .toColorspace("srgb")
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    return NextResponse.json({ error: "The selected file is not a valid image." }, { status: 400 });
  }

  if (!hasCloudinary) {
    return NextResponse.json(
      { error: "Payment screenshot storage is not configured. Please contact the store." },
      { status: 503 },
    );
  }

  try {
    return NextResponse.json({ url: await uploadToCloudinary(normalized) });
  } catch (error) {
    console.error("Payment proof upload failed", error);
    return NextResponse.json({ error: "Could not upload the screenshot. Please try again." }, { status: 500 });
  }
}
