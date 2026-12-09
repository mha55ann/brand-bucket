import { expect, it, vi } from "vitest";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { POST as upload } from "../../upload/route";
import { POST as createBanner } from "../route";
import { PATCH } from "../[id]/route";
import { heroMediaKind } from "@/lib/hero-media";
import { getActiveHeroBanner } from "@/server/catalog";

vi.mock("@/auth", () => ({ auth: async () => ({ user: { role: "SUPER_ADMIN" } }) }));

it("uploads a studio model, saves it without a description and publishes it", async () => {
  const json = Buffer.from(JSON.stringify({ asset: { version: "2.0" }, scenes: [{ nodes: [] }], scene: 0 }));
  const length = Math.ceil(json.length / 4) * 4;
  const bytes = Buffer.alloc(20 + length, 32);
  bytes.write("glTF");
  bytes.writeUInt32LE(2, 4);
  bytes.writeUInt32LE(bytes.length, 8);
  bytes.writeUInt32LE(length, 12);
  bytes.write("JSON", 16);
  json.copy(bytes, 20);
  const form = new FormData();
  form.set("studio", "1");
  form.set("file", new File([new Uint8Array(bytes)], "studio.glb", { type: "model/gltf-binary" }));
  const result = await upload(
    new Request("http://localhost/api/admin/upload", { method: "POST", body: form }),
  );
  expect(result.status).toBe(200);
  const { url } = await result.json();
  expect(heroMediaKind(url)).toBe("model");
  try {
    const created = await createBanner(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({
          title: "Product studio",
          desktopImageUrl: url,
          mobileImageUrl: "/turntable.webm",
        }),
      }),
    );
    expect(created.status).toBe(201);
    const { banner } = await created.json();
    const live = await PATCH(
      new Request("http://localhost", { method: "PATCH", body: '{"isActive":true}' }),
      { params: Promise.resolve({ id: banner.id }) },
    );
    expect(live.status).toBe(200);
    expect(await getActiveHeroBanner()).toMatchObject({
      desktopImageUrl: url,
      mobileImageUrl: "/turntable.webm",
      subtitle: "",
    });
  } finally {
    await unlink(path.join(process.cwd(), "public", url));
  }
});
