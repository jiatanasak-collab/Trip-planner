import { describe, expect, it } from "vitest";
import { expensesText, splitEqual, summarize, transfersFor } from "../src/domain/expenses";
import { newTrip, sanitizeTrip } from "../src/domain/trip";
import type { Expense, Trip } from "../src/domain/types";

const exp = (p: Partial<Expense>): Expense => ({ id: Math.random() + "", title: "x", amount: 0, currency: "THB", paidBy: "me", splitAmong: ["me", "gf"], date: "", note: "", created: 1, ...p });
const trip = (expenses: Expense[], extra: Partial<Trip> = {}) => newTrip({
  name: "ญี่ปุ่น", people: [{ id: "me", name: "บิ๊ก" }, { id: "gf", name: "แฟน" }], expenses, ...extra,
});

describe("หารเท่ากัน", () => {
  it("ผลรวมเท่ายอดจริงพอดี", () => {
    expect(splitEqual(100, ["a", "b", "c"], "THB")).toEqual({ a: 33.34, b: 33.33, c: 33.33 });
    expect(splitEqual(1000, ["a", "b", "c"], "JPY")).toEqual({ a: 334, b: 333, c: 333 });
    expect(splitEqual(18000, ["a", "b"], "THB")).toEqual({ a: 9000, b: 9000 });
    expect(splitEqual(10, [], "THB")).toEqual({});
  });
});

describe("สรุปใครต้องโอนคืนใคร", () => {
  it("คุณจ่ายตั๋วเครื่องบินและโรงแรม หารสองกับแฟน", () => {
    const s = summarize(trip([
      exp({ title: "ตั๋วเครื่องบิน", amount: 24000 }),
      exp({ title: "โรงแรม Tokyo", amount: 18000 }),
    ]));
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ currency: "THB", total: 42000 });
    expect(s[0].rows.find((r) => r.personId === "me")).toMatchObject({ paid: 42000, share: 21000, net: 21000 });
    expect(s[0].transfers).toEqual([{ from: "gf", to: "me", amount: 21000 }]);
  });
  it("แยกสกุลเงิน ไม่ต้องตั้งอัตราแลกเปลี่ยน", () => {
    const s = summarize(trip([
      exp({ amount: 10000 }),
      exp({ amount: 3000, currency: "JPY", paidBy: "gf" }),
    ]));
    expect(s.map((x) => [x.currency, x.transfers])).toEqual([
      ["THB", [{ from: "gf", to: "me", amount: 5000 }]],
      ["JPY", [{ from: "me", to: "gf", amount: 1500 }]],
    ]);
  });
  it("ค่าที่ไม่ได้หารทุกคน (ของฝากแฟนคนเดียว)", () => {
    const s = summarize(trip([exp({ amount: 2000, splitAmong: ["gf"] })]));
    expect(s[0].transfers).toEqual([{ from: "gf", to: "me", amount: 2000 }]);
  });
  it("บันทึกว่าโอนคืนแล้ว ยอดค้างลดลง และครบแล้วไม่ต้องโอน", () => {
    const base = [exp({ amount: 10000 })];
    const part = summarize(trip(base, { settlements: [{ id: "s", from: "gf", to: "me", amount: 3000, currency: "THB", date: "" }] }));
    expect(part[0].transfers).toEqual([{ from: "gf", to: "me", amount: 2000 }]);
    const done = summarize(trip(base, { settlements: [{ id: "s", from: "gf", to: "me", amount: 5000, currency: "THB", date: "" }] }));
    expect(done[0].transfers).toEqual([]);
  });
  it("หลายคน โอนน้อยครั้งที่สุด", () => {
    const tr = transfersFor([{ personId: "a", net: 600 }, { personId: "b", net: -300 }, { personId: "c", net: -200 }, { personId: "d", net: -100 }], "THB");
    expect(tr).toEqual([{ from: "b", to: "a", amount: 300 }, { from: "c", to: "a", amount: 200 }, { from: "d", to: "a", amount: 100 }]);
  });
  it("ข้ามรายการที่ข้อมูลไม่ครบ (ไม่มีคนจ่าย/ไม่มีคนหาร/ยอด 0)", () => {
    const s = summarize(trip([exp({ amount: 100, paidBy: "ghost" }), exp({ amount: 100, splitAmong: [] }), exp({ amount: 0 })]));
    expect(s).toEqual([]);
  });
  it("ข้อความสรุปไว้ส่ง LINE", () => {
    const text = expensesText(trip([exp({ title: "โรงแรม", amount: 18000, date: "2027-01-16" })]));
    expect(text).toContain("แฟน โอนให้ บิ๊ก 9,000 THB");
    expect(text).toContain("16 ม.ค. 70 โรงแรม 18,000 THB (บิ๊ก จ่าย, หารทุกคน)");
  });
});

describe("เก็บ/นำเข้าข้อมูลหารเงิน", () => {
  it("sanitizeTrip เก็บคน ค่าใช้จ่าย และการโอนคืนไว้ครบ", () => {
    const t = sanitizeTrip(JSON.parse(JSON.stringify(trip([exp({ title: "a", amount: 5, currency: "jpy" })], { settlements: [{ id: "s", from: "gf", to: "me", amount: 1, currency: "THB", date: "2027-01-20" }] }))));
    expect(t.people).toHaveLength(2);
    expect(t.expenses![0]).toMatchObject({ title: "a", amount: 5, currency: "JPY", paidBy: "me" });
    expect(t.settlements![0]).toMatchObject({ amount: 1, date: "2027-01-20" });
  });
  it("ทริปเก่าที่ไม่มีข้อมูลหารเงินยังใช้ได้", () => {
    const t = sanitizeTrip({ name: "old", days: [] });
    expect(t.people).toBeUndefined();
    expect(summarize(t)).toEqual([]);
  });
});

describe("สกุลเงินหลัก + ต่างประเทศ", () => {
  it("ตั้งอัตราแล้ว ค่าเงินเยนแปลงเป็นบาท แล้วหารรวมกันเป็นบาทยอดเดียว", () => {
    const s = summarize(trip([
      exp({ title: "โรงแรม", amount: 18000 }),
      exp({ title: "ราเมง", amount: 2600, currency: "JPY", paidBy: "gf" }),
    ], { currency: "THB", fx: { currency: "JPY", rate: 0.23 } }));
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ currency: "THB", total: 18598 });
    // บิ๊กจ่าย 18000 ส่วนตัว 9299 → ได้คืน 8701
    expect(s[0].transfers).toEqual([{ from: "gf", to: "me", amount: 8701 }]);
  });
  it("ยังไม่ตั้งอัตรา (rate 0) แยกสรุปตามสกุลเหมือนเดิม", () => {
    const s = summarize(trip([exp({ amount: 100 }), exp({ amount: 1000, currency: "JPY" })], { currency: "THB", fx: { currency: "JPY", rate: 0 } }));
    expect(s.map((x) => x.currency)).toEqual(["JPY", "THB"]);
  });
});
