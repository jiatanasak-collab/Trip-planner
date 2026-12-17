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
  it("อ่านคำตอบ AI ตามเลขวัน ข้ามวันที่ไม่มี", () => {
    const m = parseWeather([
      { day: 1, place: "Tokyo", lo: 2, hi: 10, sky: "sun", rain: 10, uv: false },
      { day: 2, place: "Kawaguchiko", lo: -4, hi: 6, sky: "snow", rain: 30, snow: true, wind: true, note: "ใส่เสื้อกันหนาวหนาๆ" },
      { day: 9, lo: 1, hi: 2 },
      { lo: 1, hi: 2 },
    ], 3);
    expect([...m.keys()]).toEqual([0, 1]);
    expect(m.get(1)).toMatchObject({ place: "Kawaguchiko", lo: -4, hi: 6, snow: true, wind: true, note: "ใส่เสื้อกันหนาวหนาๆ" });
    expect(parseWeather({ not: "array" }, 3).size).toBe(0);
  });
  it("บอก AI เมืองของแต่ละวันจากชื่อวัน ที่พัก และสถานที่", () => {
    const t = newTrip({ name: "ญี่ปุ่น", start: "2027-01-16", end: "2027-01-17" });
    t.days = [newDay({ date: "2027-01-16", title: "Asakusa", items: [{ id: "a", time: "", title: "x", place: "Senso-ji", cat: "sight", cost: 0, note: "", done: false }] }), newDay({ date: "2027-01-17" })];
    t.stays = [{ id: "s", name: "Hotel Gracery", address: "Shinjuku", map: "", startDay: 0, nights: 2, cost: 0, booking: "", note: "" }];
    expect(dayPlaceHints(t, t.days[0], 0)).toEqual(["Asakusa", "Hotel Gracery", "Shinjuku", "Senso-ji", "x"]);
    expect(weatherPrompt(t)).toContain('"date":"2027-01-17","hints":["Hotel Gracery","Shinjuku"]');
  });
  it("เก็บอากาศไว้กับวัน ผ่านการบันทึก/นำเข้า", () => {
    const t = sanitizeTrip({ name: "x", days: [{ title: "a", items: [], weather: { lo: 2, hi: 9, sky: "rain", rain: 60 } }, { items: [] }] });
    expect(t.days[0].weather).toEqual({ lo: 2, hi: 9, sky: "rain", rain: 60 });
    expect("weather" in t.days[1]).toBe(false);
  });
});
