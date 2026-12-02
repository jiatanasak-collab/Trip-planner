// สกุลเงินของทริป: สกุลหลัก (ปกติ THB) + สกุลต่างประเทศ 1 สกุลพร้อมอัตราแลกเปลี่ยน
// ยอดรวม งบ และการหารเงิน คิดเป็นสกุลหลักทั้งหมด
import type { Trip } from "./types";
import { money } from "./util";

export const CUR_NAMES: Record<string, string> = {
  THB: "บาท", JPY: "เยน", KRW: "วอน", USD: "ดอลลาร์", EUR: "ยูโร", CNY: "หยวน", TWD: "ดอลลาร์ไต้หวัน",
  HKD: "ดอลลาร์ฮ่องกง", SGD: "ดอลลาร์สิงคโปร์", MYR: "ริงกิต", VND: "ดอง", GBP: "ปอนด์", AUD: "ดอลลาร์ออสเตรเลีย",
};
export const curName = (c: string) => CUR_NAMES[c] || c;

export const mainCur = (t: Pick<Trip, "currency">) => t.currency || "THB";
export const foreignCur = (t: Pick<Trip, "fx">) => t.fx?.currency || "";
/** สกุลเงินที่เลือกใส่ได้ในทริปนี้: สกุลหลัก (+ สกุลต่างประเทศ ถ้าตั้งไว้) */
export const tripCurs = (t: Pick<Trip, "currency" | "fx">) => [mainCur(t), foreignCur(t)].filter((c, i, a) => c && a.indexOf(c) === i);
/** สกุลเงินของค่าใช้จ่ายรายการหนึ่ง (ไม่ระบุ = สกุลหลัก) */
export const costCur = (t: Pick<Trip, "currency">, cur?: string) => cur || mainCur(t);

/** แปลงเป็นสกุลหลัก คืน null ถ้าแปลงไม่ได้ (ยังไม่ตั้งอัตรา หรือเป็นสกุลอื่น) */
export function toMain(t: Pick<Trip, "currency" | "fx">, amount: number, cur?: string): number | null {
  const c = costCur(t, cur);
  if (c === mainCur(t)) return amount;
  if (t.fx && c === t.fx.currency && t.fx.rate > 0) return amount * t.fx.rate;
  return null;
}

/** แสดงจำนวนเงิน: สกุลต่างประเทศแสดงยอดเทียบเป็นสกุลหลักด้วย เช่น "2,600 JPY (≈ 598 THB)" */
export function fmtCost(t: Pick<Trip, "currency" | "fx">, amount: number, cur?: string): string {
  const c = costCur(t, cur);
  const s = money(amount, c);
  if (c === mainCur(t)) return s;
  const m = toMain(t, amount, c);
  return m == null ? s : `${s} (≈ ${money(Math.round(m), mainCur(t))})`;
}

/** สกุลเงินล่าสุดที่ใช้ในทริปนี้ (ไว้เป็นค่าเริ่มต้นของช่องถัดไป) */
export const lastCur = (t: Pick<Trip, "currency" | "fx" | "lastCur">) =>
  t.lastCur && tripCurs(t).includes(t.lastCur) ? t.lastCur : mainCur(t);

/** แปลงยอดสกุลหลักเป็นสกุลต่างประเทศ (null ถ้ายังไม่ตั้งอัตรา) */
export function fromMain(t: Pick<Trip, "fx">, amountMain: number): number | null {
  return t.fx && t.fx.rate > 0 ? amountMain / t.fx.rate : null;
}
