// บันทึกค่าใช้จ่ายและหารเงิน: ใครจ่ายอะไร หารกับใคร ใครต้องโอนคืนใครเท่าไร (แยกตามสกุลเงิน)
import { mainCur, toMain } from "./currency";
import type { Expense, Person, Settlement, Trip } from "./types";
import { fmtDate, money, parseISO, toISO, uid } from "./util";

/** สกุลเงินที่ไม่ใช้ทศนิยม */
const NO_DECIMALS = new Set(["JPY", "KRW", "VND", "TWD", "IDR"]);
export const decimals = (cur: string) => (NO_DECIMALS.has(cur) ? 0 : 2);
export const roundCur = (n: number, cur: string) => {
  const f = 10 ** decimals(cur);
  return Math.round(n * f) / f;
};

/**
 * หารเท่ากัน โดยให้ผลรวมเท่ากับยอดจริงพอดี (เศษที่ปัดไปตกที่คนแรกๆ)
 * เช่น 100 บาท หาร 3 → 33.34, 33.33, 33.33
 */
export function splitEqual(amount: number, ids: string[], cur: string): Record<string, number> {
  const out: Record<string, number> = {};
  if (!ids.length) return out;
  const f = 10 ** decimals(cur);
  const total = Math.round(amount * f);
  const base = Math.floor(total / ids.length);
  let rem = total - base * ids.length;
  for (const id of ids) {
    out[id] = (base + (rem > 0 ? 1 : 0)) / f;
    if (rem > 0) rem--;
  }
  return out;
}

export interface PersonBalance { personId: string; paid: number; share: number; sentBack: number; receivedBack: number; net: number }
export interface Transfer { from: string; to: string; amount: number }
export interface CurrencySummary { currency: string; total: number; rows: PersonBalance[]; transfers: Transfer[] }

/** สกุลและยอดที่ใช้หารจริง: แปลงเป็นสกุลหลักได้ก็แปลง (ตั้งอัตราแลกเปลี่ยนไว้แล้ว) ไม่งั้นใช้สกุลเดิม */
export function settleAmount(t: Trip, amount: number, cur: string): [string, number] {
  const m = toMain(t, amount, cur);
  if (m == null) return [cur, amount];
  const main = mainCur(t);
  return [main, roundCur(m, main)];
}

/**
 * สรุปยอด (รวมเป็นสกุลหลักเมื่อแปลงได้ ที่แปลงไม่ได้แยกตามสกุล)
 * net > 0 = คนอื่นต้องโอนคืนให้คนนี้, net < 0 = คนนี้ต้องโอนคืนให้คนอื่น
 */
export function summarize(t: Trip): CurrencySummary[] {
  const people = t.people || [];
  const ids = new Set(people.map((p) => p.id));
  const by = new Map<string, Map<string, PersonBalance>>();
  const totals = new Map<string, number>();
  const row = (cur: string, pid: string) => {
    if (!by.has(cur)) by.set(cur, new Map(people.map((p) => [p.id, { personId: p.id, paid: 0, share: 0, sentBack: 0, receivedBack: 0, net: 0 }])));
    const m = by.get(cur)!;
    if (!m.has(pid)) m.set(pid, { personId: pid, paid: 0, share: 0, sentBack: 0, receivedBack: 0, net: 0 });
    return m.get(pid)!;
  };
  for (const e of t.expenses || []) {
    const split = e.splitAmong.filter((id) => ids.has(id));
    if (!ids.has(e.paidBy) || !split.length || !(e.amount > 0)) continue;
    const [cur, amt] = settleAmount(t, e.amount, e.currency);
    totals.set(cur, (totals.get(cur) || 0) + amt);
    row(cur, e.paidBy).paid += amt;
    const shares = splitEqual(amt, split, cur);
    for (const [pid, v] of Object.entries(shares)) row(cur, pid).share += v;
  }
  for (const s of t.settlements || []) {
    if (!ids.has(s.from) || !ids.has(s.to) || !(s.amount > 0)) continue;
    const [cur, amt] = settleAmount(t, s.amount, s.currency);
    row(cur, s.from).sentBack += amt;
    row(cur, s.to).receivedBack += amt;
  }
  const out: CurrencySummary[] = [];
  for (const [cur, m] of by) {
    const rows = [...m.values()].map((r) => ({ ...r, net: roundCur(r.paid - r.share + r.sentBack - r.receivedBack, cur) }));
    out.push({ currency: cur, total: roundCur(totals.get(cur) || 0, cur), rows, transfers: transfersFor(rows, cur) });
  }
  return out.sort((a, b) => b.total - a.total);
}

/** จับคู่คนที่ต้องจ่ายกับคนที่ต้องได้คืน ให้จำนวนครั้งที่โอนน้อย (คนค้างมากสุดโอนให้คนรอรับมากสุดก่อน) */
export function transfersFor(rows: { personId: string; net: number }[], cur: string): Transfer[] {
  const eps = 0.5 / 10 ** decimals(cur);
  const debt = rows.filter((r) => r.net < -eps).map((r) => ({ id: r.personId, v: -r.net })).sort((a, b) => b.v - a.v);
  const cred = rows.filter((r) => r.net > eps).map((r) => ({ id: r.personId, v: r.net })).sort((a, b) => b.v - a.v);
  const out: Transfer[] = [];
  let i = 0, j = 0;
  while (i < debt.length && j < cred.length) {
    const x = roundCur(Math.min(debt[i].v, cred[j].v), cur);
    if (x > eps) out.push({ from: debt[i].id, to: cred[j].id, amount: x });
    debt[i].v -= x; cred[j].v -= x;
    if (debt[i].v <= eps) i++;
    if (cred[j].v <= eps) j++;
  }
  return out;
}

export const personName = (t: Trip, id: string) => (t.people || []).find((p) => p.id === id)?.name || "ไม่ทราบชื่อ";

/** ข้อความสรุปไว้ส่งให้เพื่อนร่วมทริป (เช่นทาง LINE) */
export function expensesText(t: Trip): string {
  const L: string[] = [`💰 หารเงิน: ${t.name}`];
  const sums = summarize(t);
  if (!sums.length) return L[0] + "\nยังไม่มีค่าใช้จ่าย";
  for (const s of sums) {
    L.push("", `รวม ${money(s.total, s.currency)}`);
    for (const r of s.rows) L.push(`• ${personName(t, r.personId)} จ่ายไป ${money(r.paid, s.currency)} · ส่วนที่ต้องออก ${money(r.share, s.currency)}`);
    if (s.transfers.length) {
      L.push("ต้องโอนคืน:");
      for (const x of s.transfers) L.push(`→ ${personName(t, x.from)} โอนให้ ${personName(t, x.to)} ${money(x.amount, s.currency)}`);
    } else L.push("✓ เคลียร์ครบแล้ว");
  }
  L.push("", "รายการ:");
  for (const e of [...(t.expenses || [])].sort((a, b) => (a.date || "9").localeCompare(b.date || "9") || a.created - b.created)) {
    const who = e.splitAmong.length === (t.people || []).length ? "หารทุกคน" : "หาร " + e.splitAmong.map((id) => personName(t, id)).join(", ");
    L.push(`- ${e.date ? fmtDate(e.date, false) + " " : ""}${e.title} ${money(e.amount, e.currency)} (${personName(t, e.paidBy)} จ่าย, ${who})`);
  }
  return L.join("\n");
}

const str = (v: unknown, max: number) => String(v ?? "").slice(0, max);

/** ตรวจข้อมูลหารเงินจากไฟล์/ที่เก็บ (ใช้ใน sanitizeTrip) */
export function sanitizeMoney(raw: any): Pick<Trip, "people" | "expenses" | "settlements"> {
  const out: Pick<Trip, "people" | "expenses" | "settlements"> = {};
  if (Array.isArray(raw?.people)) {
    out.people = raw.people
      .map((p: any): Person => ({ id: typeof p?.id === "string" ? p.id : uid(), name: str(p?.name, 60).trim() }))
      .filter((p: Person) => p.name);
  }
  if (Array.isArray(raw?.expenses)) {
    out.expenses = raw.expenses.map((e: any): Expense => ({
      id: typeof e?.id === "string" ? e.id : uid(),
      title: str(e?.title, 200),
      amount: Math.max(0, Number(e?.amount) || 0),
      currency: typeof e?.currency === "string" && e.currency.trim() ? e.currency.toUpperCase().slice(0, 5) : "THB",
      paidBy: str(e?.paidBy, 40),
      splitAmong: Array.isArray(e?.splitAmong) ? e.splitAmong.map((x: unknown) => String(x)) : [],
      date: typeof e?.date === "string" && parseISO(e.date) ? e.date : "",
      note: str(e?.note, 1000),
      created: Number(e?.created) || Date.now(),
    }));
  }
  if (Array.isArray(raw?.settlements)) {
    out.settlements = raw.settlements.map((s: any): Settlement => ({
      id: typeof s?.id === "string" ? s.id : uid(),
      from: str(s?.from, 40), to: str(s?.to, 40),
      amount: Math.max(0, Number(s?.amount) || 0),
      currency: typeof s?.currency === "string" && s.currency.trim() ? s.currency.toUpperCase().slice(0, 5) : "THB",
      date: typeof s?.date === "string" && parseISO(s.date) ? s.date : "",
    }));
  }
  return out;
}

export const todayISO = () => toISO(new Date());
