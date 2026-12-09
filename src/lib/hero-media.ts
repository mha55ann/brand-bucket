export function heroMediaKind(url: string) {
  const path = url.split(/[?#]/, 1)[0] || "";
  if (/\.glb$/i.test(path)) return "model";
  if (/\.(mp4|webm)$/i.test(path)) return "video";
  return "image";
}
