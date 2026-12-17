// สภาพอากาศรายวัน (ค่าประมาณตามฤดูกาลจาก AI ไม่ใช่พยากรณ์จริง)
import type { Day, ItemWeather, Trip, Weather } from "./types";
import { isUrl, normTime } from "./util";
import { stayForDay } from "./trip";

export type Sky = Weather["sky"];
const SKIES: Sky[] = ["sun", "partly", "cloud", "rain", "snow"];
export const SKY_LABEL: Record<Sky, string> = { sun: "แดดดี", partly: "มีเมฆบางส่วน", cloud: "มีเมฆมาก", rain: "ฝนตก", snow: "หิมะตก" };

const num = (v: unknown) => (v == null || v === "" || !isFinite(Number(v)) ? null : Number(v));

/** ตรวจข้อมูลอากาศของวัน (คืน undefined ถ้าใช้ไม่ได้) */
export function sanitizeWeather(w: any): Weather | undefined {
  if (!w || typeof w !== "object") return undefined;
  const lo = num(w.lo), hi = num(w.hi);
  if (lo == null || hi == null || lo < -60 || hi > 60) return undefined;
  const out: Weather = {
    lo: Math.round(Math.min(lo, hi)), hi: Math.round(Math.max(lo, hi)),
    sky: SKIES.includes(w.sky) ? w.sky : "partly",
    rain: Math.max(0, Math.min(100, Math.round(num(w.rain) ?? 0))),
  };
  if (w.snow) out.snow = true;
  if (w.wind) out.wind = true;
  if (w.uv) out.uv = true;
  if (typeof w.place === "string" && w.place.trim()) out.place = w.place.trim().slice(0, 60);
  if (typeof w.note === "string" && w.note.trim()) out.note = w.note.trim().slice(0, 300);
  if (Number(w.at)) out.at = Number(w.at);
  return out;
}

/** เมืองหลักของวันนั้น ใช้บอก AI: ชื่อวัน + ที่พักคืนนั้น + สถานที่ของกิจกรรม */
export function dayPlaceHints(t: Trip, d: Day, di: number): string[] {
  const hints = [d.title, stayForDay(t, di)?.name, stayForDay(t, di)?.address]
    .concat(d.items.map((i) => (i.place && !isUrl(i.place) ? i.place : "")).slice(0, 5))
    // ชื่อกิจกรรมช่วยบอกเมือง เช่น "เดินทางไป Lake Yamanaka" (แผนจาก ChatGPT มักไม่มีช่องสถานที่)
    .concat(d.items.map((i) => i.title).slice(0, 5));
  const seen = new Set<string>();
  return hints.filter((x): x is string => !!x && !!x.trim()).map((x) => x.slice(0, 80))
    .filter((x) => (seen.has(x) ? false : (seen.add(x), true)));
}

/** ตรวจข้อมูลอากาศของกิจกรรม (คืน undefined ถ้าใช้ไม่ได้) */
export function sanitizeItemWeather(w: any): ItemWeather | undefined {
  if (!w || typeof w !== "object") return undefined;
  const t = num(w.temp);
  if (t == null || t < -60 || t > 60) return undefined;
  const out: ItemWeather = {
    temp: Math.round(t),
    sky: SKIES.includes(w.sky) ? w.sky : "partly",
    rain: Math.max(0, Math.min(100, Math.round(num(w.rain) ?? 0))),
  };
  if (w.snow) out.snow = true;
  if (w.wind) out.wind = true;
  if (w.uv) out.uv = true;
  if (typeof w.note === "string" && w.note.trim()) out.note = w.note.trim().slice(0, 200);
  if (Number(w.at)) out.at = Number(w.at);
  return out;
}

export function weatherPrompt(t: Trip): string {
  const days = t.days.map((d, i) => ({
    day: i + 1, date: d.date || null, hints: dayPlaceHints(t, d, i),
    events: d.items.map((it) => ({ id: it.id, time: normTime(it.time) || null, title: it.title.slice(0, 80), place: it.place && !isUrl(it.place) ? it.place.slice(0, 80) : undefined })),
  }));
  return `คุณคือผู้ช่วยด้านภูมิอากาศสำหรับนักท่องเที่ยว ทริป "${t.name}"${t.destination ? " ปลายทาง " + t.destination : ""}
บอกสภาพอากาศ "ตามปกติของฤดูกาล" (ค่าเฉลี่ยภูมิอากาศ ไม่ใช่พยากรณ์) ของแต่ละวัน และของแต่ละกิจกรรม ณ เวลาและสถานที่ของกิจกรรมนั้น
- เมืองของวัน: ดูจาก hints; สถานที่ของกิจกรรม: ดูจาก place หรือ title ถ้าไม่มีให้ใช้เมืองของวันนั้น
- อุณหภูมิของกิจกรรม (temp) ให้คิดตามช่วงเวลา (เช้าตรู่/กลางคืนเย็นกว่าบ่าย) และความสูงของสถานที่ (ภูเขา/ทะเลสาบบนที่สูงเย็นกว่าในเมือง) ถ้าไม่มีเวลาให้ใช้ช่วงกลางวัน
- ถ้าวันที่เป็น null ให้ใช้ช่วงเวลาของทริปโดยรวม
ตอบเป็น JSON object เท่านั้น รูปแบบ:
{"days":[{"day":1,"place":"เมืองสั้นๆ","lo":°C,"hi":°C,"sky":"sun|partly|cloud|rain|snow","rain":0-100,"snow":bool,"wind":bool,"uv":bool,"note":"คำแนะนำการแต่งตัว 1 ประโยค"}],
"events":[{"id":"id ของกิจกรรม","temp":°C ณ เวลานั้น,"sky":"sun|partly|cloud|rain|snow","rain":0-100,"snow":bool,"wind":bool,"uv":bool,"note":"เฉพาะถ้ามีเรื่องอากาศที่ควรรู้สำหรับกิจกรรมนี้ สั้นมาก ไม่มีให้ละไว้"}]}
ใส่ทุกวันและทุกกิจกรรม ตอบตามข้อมูลภูมิอากาศที่เชื่อถือได้ ถ้าไม่แน่ใจให้ประมาณจากเมืองใกล้เคียง

วัน:
${JSON.stringify(days)}`;
}

export interface WeatherResult { days: Map<number, Weather>; items: Map<string, ItemWeather> }

/** อ่านคำตอบของ AI: อากาศรายวัน (index เริ่ม 0) และรายกิจกรรม (ตาม id) */
export function parseWeather(v: unknown, t: Pick<Trip, "days">): WeatherResult {
  const days = new Map<number, Weather>();
  const items = new Map<string, ItemWeather>();
  const o: any = v;
  const dayList = Array.isArray(o) ? o : Array.isArray(o?.days) ? o.days : [];
  const evList = Array.isArray(o?.events) ? o.events : Array.isArray(o?.items) ? o.items : [];
  const ids = new Set(t.days.flatMap((d) => d.items.map((i) => i.id)));
  const at = Date.now();
  dayList.forEach((r: any) => {
    const i = Number(r?.day) - 1;
    if (!Number.isInteger(i) || i < 0 || i >= t.days.length) return;
    const w = sanitizeWeather({ ...r, at });
    if (w) days.set(i, w);
  });
  evList.forEach((r: any) => {
    const id = String(r?.id ?? "");
    if (!ids.has(id)) return;
    const w = sanitizeItemWeather({ ...r, at });
    if (w) items.set(id, w);
  });
  return { days, items };
}
