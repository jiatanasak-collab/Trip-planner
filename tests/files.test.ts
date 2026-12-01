import { describe, expect, it } from "vitest";
import { makeBackup, readImportJson } from "../src/domain/backup";
import { newDay, newTrip, sanitizeFiles, sanitizeTrip } from "../src/domain/trip";
import { fileInUse } from "../src/store/files";

const A = "a".repeat(32), B = "b".repeat(32), C = "c".repeat(32);
const f = (id: string, type = "image/jpeg") => ({ id, name: "ticket.jpg", type, added: 1 });

describe("ไฟล์แนบ", () => {
  it("ตรวจรายการไฟล์: ตัด id ที่ผิดรูปแบบ, ว่างแล้วคืน undefined", () => {
    expect(sanitizeFiles([f(A), { id: "../x", name: "bad" }, { name: "noid" }])).toEqual([f(A)]);
    expect(sanitizeFiles([])).toBeUndefined();
    expect(sanitizeFiles("nope")).toBeUndefined();
  });
  it("เก็บไฟล์แนบของกิจกรรม ที่พัก และทั้งทริป ผ่านการส่งออก/นำเข้า", () => {
    const t = newTrip({ files: [f(C, "application/pdf")] });
    t.days = [newDay({ items: [{ id: "i", time: "", title: "Disneyland", place: "", cat: "sight", cost: 0, note: "", done: false, files: [f(A)] }] })];
    t.stays = [{ id: "s", name: "Hotel", address: "", map: "", startDay: 0, nights: 1, cost: 0, booking: "", note: "", files: [f(B)] }];
    const back = readImportJson(JSON.parse(JSON.stringify(makeBackup([t])))).trips[0];
    expect(back.days[0].items[0].files).toEqual([f(A)]);
    expect(back.stays[0].files).toEqual([f(B)]);
    expect(back.files).toEqual([f(C, "application/pdf")]);
  });
  it("ทริปเก่าที่ไม่มีไฟล์แนบ ไม่มีช่อง files", () => {
    const t = sanitizeTrip({ name: "x", days: [{ items: [{ title: "a" }] }], stays: [{ name: "h" }] });
    expect("files" in t.days[0].items[0]).toBe(false);
    expect("files" in t.stays[0]).toBe(false);
    expect("files" in t).toBe(false);
  });
  it("ไม่ลบไฟล์ที่ยังมีทริปอื่นอ้างถึง", () => {
    const t1 = newTrip({ files: [f(A)] });
    const t2 = newTrip();
    t2.stays = [{ id: "s", name: "H", address: "", map: "", startDay: 0, nights: 1, cost: 0, booking: "", note: "", files: [f(B)] }];
    expect(fileInUse(A, [t1, t2])).toBe(true);
    expect(fileInUse(B, [t1, t2])).toBe(true);
    expect(fileInUse(C, [t1, t2])).toBe(false);
  });
});
