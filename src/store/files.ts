// ไฟล์แนบ (รูป/PDF): เก็บไฟล์จริงในพื้นที่เก็บไฟล์ของหน้า artifact (assets capability)
// ในทริปเก็บแค่ { id, name, type } — เปิดดูได้ที่ "/_blob/" + id
import type { Attachment, Trip } from "../domain/types";

let assetsP: Promise<any> | null = null;
/** ที่เก็บไฟล์ หรือ null ถ้าแนบไฟล์ไม่ได้ (ไม่ใช่หน้า artifact หรือไม่มีสิทธิ์ Editor) */
export function getAssets(): Promise<any> {
  if (!assetsP) {
    const c = (window as any).claude;
    assetsP = c && typeof c.use === "function" ? c.use("assets").catch(() => null) : Promise.resolve(null);
  }
  return assetsP!;
}

export const fileUrl = (id: string) => "/_blob/" + id;
export const isImage = (f: Attachment) => f.type.startsWith("image/");
export const isPdf = (f: Attachment) => f.type === "application/pdf";

export const ACCEPT = "image/jpeg,image/png,image/webp,image/gif,application/pdf";
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_BYTES = 20 * 1024 * 1024;

export class FileError extends Error {}

/** รูปใหญ่มาก (ภาพจากกล้อง) ย่อด้านยาวเหลือ 2400px เพื่อประหยัดพื้นที่ ยังอ่าน QR และตัวหนังสือได้ชัด */
async function shrink(file: File): Promise<Blob> {
  if (file.type === "image/gif" || file.size < 1.5 * 1024 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    if (k === 1 && file.size < 4 * 1024 * 1024) return file;
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    const out = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.9));
    return out && out.size < file.size ? out : file;
  } catch {
    return file;
  }
}

const errorText = (code: string) =>
  code === "too_large" ? "ไฟล์ใหญ่เกิน 20 MB"
  : code === "unsupported_type" ? "รองรับเฉพาะรูป (JPG, PNG, WebP, GIF) และ PDF"
  : code === "quota_or_state" ? "พื้นที่เก็บไฟล์ของหน้านี้เต็ม ลองลบไฟล์ที่ไม่ใช้แล้ว"
  : code === "rate_limited" ? "อัปโหลดถี่เกินไป รอสักครู่แล้วลองใหม่"
  : code === "upstream_auth" ? "กรุณาโหลดหน้าใหม่หรือเข้าสู่ระบบอีกครั้ง"
  : code === "not_granted" || code === "capability_disabled" ? "บัญชีนี้แนบไฟล์ในหน้านี้ไม่ได้ (ต้องเป็น Editor)"
  : "อัปโหลดไม่สำเร็จ ลองอีกครั้ง";

/** อัปโหลดไฟล์ 1 ไฟล์ คืนข้อมูลไว้เก็บในทริป */
export async function uploadFile(file: File): Promise<Attachment> {
  const assets = await getAssets();
  if (!assets) throw new FileError("แนบไฟล์ไม่ได้ในหน้านี้");
  const type = file.type === "application/pdf" || /\.pdf$/i.test(file.name) ? "application/pdf"
    : IMAGE_TYPES.includes(file.type) ? file.type : "";
  if (!type) throw new FileError(errorText("unsupported_type"));
  if (file.size > MAX_BYTES) throw new FileError(errorText("too_large"));
  const blob = type === "application/pdf" ? file : await shrink(file);
  const upType = blob === file ? type : "image/jpeg";
  let res: any;
  try {
    res = await assets.upload(blob, { type: upType });
  } catch (e: any) {
    if (e?.code === "store_unavailable") {
      await new Promise((r) => setTimeout(r, 1200));
      try { res = await assets.upload(blob, { type: upType }); } catch (e2: any) { throw new FileError(errorText(String(e2?.code))); }
    } else throw new FileError(errorText(String(e?.code)));
  }
  return { id: res.id, name: (file.name || "ไฟล์แนบ").slice(0, 200), type: res.contentType || upType, added: Date.now() };
}

/** มีทริปไหนยังอ้างถึงไฟล์นี้อยู่ไหม */
export function fileInUse(id: string, trips: Trip[]): boolean {
  return trips.some((t) =>
    (t.files || []).some((f) => f.id === id)
    || t.stays.some((s) => (s.files || []).some((f) => f.id === id))
    || t.days.some((d) => d.items.some((it) => (it.files || []).some((f) => f.id === id))));
}

/** ลบไฟล์ออกจากพื้นที่เก็บ (เรียกเฉพาะเมื่อไม่มีทริปไหนอ้างถึงแล้ว) — ลบไม่ได้ก็ไม่เป็นไร */
export async function deleteFile(id: string): Promise<void> {
  const assets = await getAssets();
  if (!assets) return;
  try { await assets.delete(id); } catch { /* ไฟล์ค้างไม่กระทบการใช้งาน */ }
}
