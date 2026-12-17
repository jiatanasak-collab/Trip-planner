// สภาพอากาศรายวัน (ค่าประมาณตามฤดูกาลจาก AI ไม่ใช่พยากรณ์จริง)
import type { Day, Trip, Weather } from "./types";
import { isUrl } from "./util";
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

export function weatherPrompt(t: Trip): string {
  const days = t.days.map((d, i) => ({ day: i + 1, date: d.date || null, hints: dayPlaceHints(t, d, i) }));
  return `คุณคือผู้ช่วยด้านภูมิอากาศสำหรับนักท่องเที่ยว ทริป "${t.name}"${t.destination ? " ปลายทาง " + t.destination : ""}
สำหรับแต่ละวันด้านล่าง ให้ระบุเมือง/พื้นที่หลักของวันนั้นจาก hints แล้วบอกสภาพอากาศ "ตามปกติของฤดูกาล" ในวันที่นั้น (ค่าเฉลี่ยภูมิอากาศ ไม่ใช่พยากรณ์) ถ้าวันที่เป็น null ให้ใช้ช่วงเวลาของทริปโดยรวม
ตอบเป็น JSON array เท่านั้น หนึ่งรายการต่อวัน รูปแบบ:
[{"day":1,"place":"ชื่อเมืองสั้นๆ","lo":อุณหภูมิต่ำสุดเฉลี่ย°C,"hi":อุณหภูมิสูงสุดเฉลี่ย°C,"sky":"sun|partly|cloud|rain|snow","rain":โอกาสฝน/หิมะ 0-100,"snow":true ถ้ามีโอกาสหิมะตกพอสมควร,"wind":true ถ้ามักมีลมแรง,"uv":true ถ้าแดดแรง/UV สูง,"note":"คำแนะนำสั้นๆ ภาษาไทย 1 ประโยค เรื่องการแต่งตัวหรือสิ่งที่ควรเตรียม"}]
ตอบตามข้อมูลภูมิอากาศที่เชื่อถือได้ ถ้าไม่แน่ใจบางวันให้ประมาณจากเมืองใกล้เคียง

วัน:
${JSON.stringify(days)}`;
}

/** อ่านคำตอบของ AI เป็นอากาศของแต่ละวัน (index เริ่ม 0) */
export function parseWeather(v: unknown, dayCount: number): Map<number, Weather> {
  const out = new Map<number, Weather>();
  (Array.isArray(v) ? v : []).forEach((r: any) => {
    const i = Number(r?.day) - 1;
    if (!Number.isInteger(i) || i < 0 || i >= dayCount) return;
    const w = sanitizeWeather({ ...r, at: Date.now() });
    if (w) out.set(i, w);
  });
  return out;
}
