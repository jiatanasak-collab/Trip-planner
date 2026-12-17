import { describe, expect, it } from "vitest";
import { newDay, newTrip, sanitizeTrip } from "../src/domain/trip";
import { dayPlaceHints, parseWeather, sanitizeWeather, weatherPrompt } from "../src/domain/weather";

describe("สภาพอากาศ", () => {
  it("ตรวจค่า: ปัดเลข สลับต่ำ/สูงถ้ากลับด้าน ตัดค่าที่เป็นไปไม่ได้", () => {
    expect(sanitizeWeather({ lo: 8.6, hi: 1.2, sky: "snow", rain: 140, snow: 1, wind: true })).toEqual({ lo: 1, hi: 9, sky: "snow", rain: 100, snow: true, wind: true });
    expect(sanitizeWeather({ lo: 5, hi: 12, sky: "storm" })!.sky).toBe("partly");
    expect(sanitizeWeather({ lo: "x", hi: 5 })).toBeUndefined();
    expect(sanitizeWeather({ lo: -80, hi: 5 })).toBeUndefined();
    expect(sanitizeWeather(null)).toBeUndefined();
  });
  it("อ่านคำตอบ AI: รายวันตามเลขวัน และรายกิจกรรมตาม id (ข้ามที่ไม่มีจริง)", () => {
    const trip = { days: [newDay({ items: [{ id: "e1", time: "10:00", title: "ทะเลสาบเตียนฉือ", place: "", cat: "sight" as const, cost: 0, note: "", done: false }] }), newDay(), newDay()] };
    const r = parseWeather({
      days: [
        { day: 1, place: "Kunming", lo: 3, hi: 16, sky: "sun", rain: 5, uv: true },
        { day: 2, place: "Lijiang", lo: -2, hi: 12, sky: "sun", rain: 5, wind: true, note: "ใส่เสื้อกันลม" },
        { day: 9, lo: 1, hi: 2 },
      ],
      events: [
        { id: "e1", temp: 11.6, sky: "sun", rain: 5, wind: true, note: "ริมทะเลสาบลมเย็น" },
        { id: "ghost", temp: 10, sky: "sun" },
        { id: "e1x", temp: 99 },
      ],
    }, trip);
    expect([...r.days.keys()]).toEqual([0, 1]);
    expect(r.days.get(1)).toMatchObject({ place: "Lijiang", lo: -2, wind: true });
    expect([...r.items.keys()]).toEqual(["e1"]);
    expect(r.items.get("e1")).toMatchObject({ temp: 12, sky: "sun", wind: true, note: "ริมทะเลสาบลมเย็น" });
    // คำตอบแบบเก่า (array รายวัน) ยังอ่านได้
    expect(parseWeather([{ day: 1, lo: 1, hi: 5 }], trip).days.size).toBe(1);
    expect(parseWeather("x", trip).items.size).toBe(0);
  });
  it("prompt ส่งกิจกรรมพร้อมเวลาและสถานที่", () => {
    const t = newTrip({ name: "ลี่เจียง" });
    t.days = [newDay({ date: "2027-02-10", items: [{ id: "e1", time: "10:00", title: "เที่ยวทะเลสาบเตียนฉือ", place: "ทะเลสาบเตียนฉือ คุนหมิง", cat: "sight", cost: 0, note: "", done: false }] })];
    expect(weatherPrompt(t)).toContain('"events":[{"id":"e1","time":"10:00","title":"เที่ยวทะเลสาบเตียนฉือ","place":"ทะเลสาบเตียนฉือ คุนหมิง"}]');
  });
  it("บอก AI เมืองของแต่ละวันจากชื่อวัน ที่พัก และสถานที่", () => {
    const t = newTrip({ name: "ญี่ปุ่น", start: "2027-01-16", end: "2027-01-17" });
    t.days = [newDay({ date: "2027-01-16", title: "Asakusa", items: [{ id: "a", time: "", title: "x", place: "Senso-ji", cat: "sight", cost: 0, note: "", done: false }] }), newDay({ date: "2027-01-17" })];
    t.stays = [{ id: "s", name: "Hotel Gracery", address: "Shinjuku", map: "", startDay: 0, nights: 2, cost: 0, booking: "", note: "" }];
    expect(dayPlaceHints(t, t.days[0], 0)).toEqual(["Asakusa", "Hotel Gracery", "Shinjuku", "Senso-ji", "x"]);
    expect(weatherPrompt(t)).toContain('"date":"2027-01-17","hints":["Hotel Gracery","Shinjuku"]');
  });
  it("เก็บอากาศไว้กับวันและกิจกรรม ผ่านการบันทึก/นำเข้า", () => {
    const t = sanitizeTrip({ name: "x", days: [{ title: "a", items: [{ title: "lake", weather: { temp: 8, sky: "partly", rain: 20, wind: true } }], weather: { lo: 2, hi: 9, sky: "rain", rain: 60 } }, { items: [{ title: "b" }] }] });
    expect(t.days[0].weather).toEqual({ lo: 2, hi: 9, sky: "rain", rain: 60 });
    expect(t.days[0].items[0].weather).toEqual({ temp: 8, sky: "partly", rain: 20, wind: true });
    expect("weather" in t.days[1]).toBe(false);
    expect("weather" in t.days[1].items[0]).toBe(false);
  });
});
