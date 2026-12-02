import { useState, type FormEvent } from "react";
import { ClampText } from "../../components/ClampText";
import { Ic } from "../../components/Icon";
import { CurrencyToggle } from "../../components/CurrencyToggle";
import { curName, fmtCost, lastCur } from "../../domain/currency";
import { expensesText, personName, summarize, todayISO } from "../../domain/expenses";
import type { Expense, Trip } from "../../domain/types";
import { fmtDate, money, uid } from "../../domain/util";
import { useApp } from "../../state";

/** แท็บหารเงิน: คนในทริป, สรุปใครต้องโอนคืนใคร, รายการค่าใช้จ่าย, ประวัติการโอนคืน */
export function MoneyTab({ t }: { t: Trip }) {
  const app = useApp();
  const people = t.people || [];
  const expenses = [...(t.expenses || [])].sort((a, b) => (b.date || "").localeCompare(a.date || "") || b.created - a.created);
  const settlements = t.settlements || [];
  const sums = summarize(t);
  const [newName, setNewName] = useState("");

  const addPerson = (e: FormEvent) => {
    e.preventDefault();
    const name = newName.trim().slice(0, 60);
    if (!name) return;
    if (people.some((p) => p.name === name)) return app.toast("มีชื่อนี้แล้ว");
    app.updateTrip(t.id, (d) => { d.people = [...(d.people || []), { id: uid(), name }]; });
    setNewName("");
  };
  const used = (id: string) => (t.expenses || []).some((e) => e.paidBy === id || e.splitAmong.includes(id)) || settlements.some((s) => s.from === id || s.to === id);
  const removePerson = (id: string) => {
    if (used(id)) return app.toast("ลบไม่ได้ เพราะมีรายการที่เกี่ยวกับคนนี้อยู่");
    app.updateTrip(t.id, (d) => { d.people = (d.people || []).filter((p) => p.id !== id); });
  };
  const renamePerson = (id: string, name: string) => {
    const v = name.trim().slice(0, 60);
    if (!v) return;
    app.updateTrip(t.id, (d) => { const p = (d.people || []).find((x) => x.id === id); if (p) p.name = v; });
  };

  const settle = (from: string, to: string, amount: number, currency: string) =>
    app.confirm(`บันทึกว่า ${personName(t, from)} โอนให้ ${personName(t, to)} ${money(amount, currency)} แล้ว?`, "บันทึก", () => {
      app.updateTrip(t.id, (d) => { d.settlements = [...(d.settlements || []), { id: uid(), from, to, amount, currency, date: todayISO() }]; });
      app.toast("บันทึกการโอนคืนแล้ว");
    });

  const copy = () => {
    const text = expensesText(t);
    try { navigator.clipboard.writeText(text).then(() => app.toast("คัดลอกสรุปแล้ว วางในแชตได้เลย"), () => app.toast("คัดลอกไม่ได้")); } catch { app.toast("คัดลอกไม่ได้"); }
  };

  return (
    <div className="money">
      <div className="card panel">
        <h3 style={{ fontSize: 16 }}>คนในทริป</h3>
        {people.length === 0 && <p className="hint" style={{ margin: "4px 0 8px" }}>ใส่ชื่อคนที่ร่วมทริปก่อน เช่น ตัวคุณกับแฟน แล้วค่อยเพิ่มค่าใช้จ่าย</p>}
        <div className="people">
          {people.map((p) => (
            <span key={p.id} className="person">
              <input aria-label="ชื่อ" defaultValue={p.name} onBlur={(e) => renamePerson(p.id, e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
              <button className="iconbtn" title="ลบ" onClick={() => removePerson(p.id)}><Ic n="trash" size={14} /></button>
            </span>
          ))}
        </div>
        <form className="addrow" onSubmit={addPerson}>
          <input className="txt" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="ชื่อ เช่น บิ๊ก, แฟน" autoComplete="off" />
          <button className="btn primary"><Ic n="plus" /> เพิ่มคน</button>
        </form>
      </div>

      {people.length > 0 && (
        <div className="card panel">
          <div className="labrow">
            <h3 style={{ fontSize: 16 }}>สรุปยอด</h3>
            {sums.length > 0 && <button className="btn sm ghost" onClick={copy}><Ic n="copy" /> คัดลอกสรุป</button>}
          </div>
          {sums.length === 0 && <p className="hint" style={{ margin: "6px 0 0" }}>ยังไม่มีค่าใช้จ่าย กด "เพิ่มค่าใช้จ่าย" ด้านล่าง</p>}
          {sums.length > 0 && t.fx && t.fx.rate > 0 && (t.expenses || []).some((e) => e.currency === t.fx!.currency) && (
            <p className="hint" style={{ margin: "4px 0 0" }}>ค่าที่จ่ายเป็น{curName(t.fx.currency)} แปลงเป็น{curName(t.currency)}ที่อัตรา 1 {t.fx.currency} = {t.fx.rate} {t.currency}</p>
          )}
          {sums.map((s) => (
            <div key={s.currency} className="cur-block">
              <div className="cur-total">รวม <b>{money(s.total, s.currency)}</b></div>
              <div className="bal-rows">
                {s.rows.map((r) => (
                  <div key={r.personId} className="bal-row">
                    <span className="bal-name">{personName(t, r.personId)}</span>
                    <span className="bal-sub">จ่ายไป {money(r.paid, "")} · ส่วนของตัวเอง {money(r.share, "")}</span>
                    <span className={"bal-net " + (r.net > 0 ? "pos" : r.net < 0 ? "neg" : "")}>
                      {r.net > 0 ? "ได้คืน " : r.net < 0 ? "ต้องจ่าย " : ""}{r.net ? money(Math.abs(r.net), s.currency) : "เคลียร์แล้ว"}
                    </span>
                  </div>
                ))}
              </div>
              {s.transfers.length > 0 ? (
                <div className="transfers">
                  {s.transfers.map((x, i) => (
                    <div key={i} className="transfer">
                      <span><b>{personName(t, x.from)}</b> โอนให้ <b>{personName(t, x.to)}</b></span>
                      <b className="amt">{money(x.amount, s.currency)}</b>
                      <button className="btn sm" onClick={() => settle(x.from, x.to, x.amount, s.currency)}>✓ โอนแล้ว</button>
                    </div>
                  ))}
                </div>
              ) : <div className="settled">✓ เคลียร์ครบแล้ว</div>}
            </div>
          ))}
        </div>
      )}

      {people.length > 0 && (
        <div className="card panel">
          <div className="labrow">
            <h3 style={{ fontSize: 16 }}>รายการค่าใช้จ่าย <span style={{ color: "var(--muted)", fontWeight: 400, fontSize: 14 }}>({expenses.length})</span></h3>
            <button className="btn sm primary" onClick={() => app.openModal(<ExpenseForm tripId={t.id} />)}><Ic n="plus" /> เพิ่มค่าใช้จ่าย</button>
          </div>
          {expenses.length === 0 && <p className="hint" style={{ margin: "6px 0 0" }}>เช่น ตั๋วเครื่องบิน ค่าโรงแรม ค่ารถเช่า ที่คุณจ่ายไปก่อน</p>}
          {expenses.map((e) => {
            const all = e.splitAmong.length === people.length;
            return (
              <div key={e.id} className="exp">
                <div className="exp-main">
                  <div className="exp-title">{e.title || "(ไม่มีชื่อ)"}</div>
                  <div className="exp-meta">
                    {e.date && <span>{fmtDate(e.date, false)}</span>}
                    <span><b>{personName(t, e.paidBy)}</b> จ่าย</span>
                    <span>{all ? `หารทุกคน (${e.splitAmong.length})` : "หาร " + e.splitAmong.map((id) => personName(t, id)).join(", ")}</span>
                  </div>
                  {e.note && <ClampText className="exp-note" text={e.note} />}
                </div>
                <div className="exp-amt">{fmtCost(t, e.amount, e.currency)}</div>
                <div className="exp-acts">
                  <button className="iconbtn" title="แก้ไข" onClick={() => app.openModal(<ExpenseForm tripId={t.id} expenseId={e.id} />)}><Ic n="edit" /></button>
                  <button className="iconbtn" title="ลบ" onClick={() => app.confirm(`ลบ "${e.title}"?`, "ลบ", () => app.updateTrip(t.id, (d) => { d.expenses = (d.expenses || []).filter((x) => x.id !== e.id); }))}><Ic n="trash" /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {settlements.length > 0 && (
        <div className="card panel">
          <h3 style={{ fontSize: 16 }}>ประวัติการโอนคืน</h3>
          {[...settlements].reverse().map((s) => (
            <div key={s.id} className="exp">
              <div className="exp-main">
                <div className="exp-title">{personName(t, s.from)} → {personName(t, s.to)}</div>
                <div className="exp-meta">{s.date && <span>{fmtDate(s.date, false)}</span>}</div>
              </div>
              <div className="exp-amt">{money(s.amount, s.currency)}</div>
              <div className="exp-acts">
                <button className="iconbtn" title="ลบ" onClick={() => app.confirm("ลบรายการโอนคืนนี้?", "ลบ", () => app.updateTrip(t.id, (d) => { d.settlements = (d.settlements || []).filter((x) => x.id !== s.id); }))}><Ic n="trash" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ExpenseForm({ tripId, expenseId }: { tripId: string; expenseId?: string }) {
  const app = useApp();
  const t = app.trips[tripId];
  const people = t?.people || [];
  const orig = expenseId ? (t?.expenses || []).find((e) => e.id === expenseId) : undefined;
  const [split, setSplit] = useState<string[]>(orig?.splitAmong || people.map((p) => p.id));
  const [cur, setCur] = useState(() => orig?.currency || (t ? lastCur(t) : "THB"));
  const [err, setErr] = useState("");
  if (!t || (expenseId && !orig)) return null;
  const last = [...(t.expenses || [])].sort((a, b) => b.created - a.created)[0];
  const e0: Partial<Expense> = orig || { title: "", amount: 0, paidBy: last?.paidBy || people[0]?.id, date: todayISO(), note: "" };

  const submit = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const data = {
      title: String(f.get("title") || "").trim().slice(0, 200),
      amount: Number(f.get("amount")) || 0,
      currency: cur,
      paidBy: String(f.get("paidBy") || ""),
      splitAmong: people.map((p) => p.id).filter((id) => split.includes(id)),
      date: String(f.get("date") || ""),
      note: String(f.get("note") || "").trim().slice(0, 1000),
    };
    if (!data.title) return setErr("ใส่ว่าเป็นค่าอะไร");
    if (!(data.amount > 0)) return setErr("ใส่จำนวนเงิน");
    if (!data.paidBy) return setErr("เลือกคนที่จ่าย");
    if (!data.splitAmong.length) return setErr("เลือกคนที่หารอย่างน้อย 1 คน");
    app.updateTrip(tripId, (d) => {
      d.expenses = d.expenses || [];
      const x = expenseId ? d.expenses.find((y) => y.id === expenseId) : undefined;
      if (x) Object.assign(x, data);
      else d.expenses.push({ id: uid(), created: Date.now(), ...data });
      d.lastCur = cur;
    });
    app.closeModal();
  };

  return (
    <>
      <h3>{expenseId ? "แก้ไขค่าใช้จ่าย" : "เพิ่มค่าใช้จ่าย"}</h3>
      <form onSubmit={submit}>
        <label className="f">ค่าอะไร</label>
        <input className="txt" name="title" defaultValue={e0.title} placeholder="เช่น ตั๋วเครื่องบิน, โรงแรม Tokyo" required autoFocus />
        <label className="f">จำนวนเงิน</label>
        <div className="cost-row">
          <input className="txt" type="number" min={0} step="any" inputMode="decimal" name="amount" defaultValue={e0.amount || ""} placeholder="0" required />
          <CurrencyToggle t={t} value={cur} onChange={setCur} extra={orig?.currency} />
        </div>
        <div className="frow">
          <div>
            <label className="f">ใครจ่าย</label>
            <select className="txt" name="paidBy" defaultValue={e0.paidBy}>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          </div>
          <div><label className="f">วันที่</label><input className="txt" type="date" name="date" defaultValue={e0.date} /></div>
        </div>
        <div className="labrow">
          <label className="f">หารกับใคร (หารเท่ากัน)</label>
          <button type="button" className="btn sm ghost" onClick={() => setSplit(split.length === people.length ? [] : people.map((p) => p.id))}>
            {split.length === people.length ? "ไม่เลือกใคร" : "เลือกทุกคน"}
          </button>
        </div>
        <div className="split-pick">
          {people.map((p) => (
            <label key={p.id} className={"pick " + (split.includes(p.id) ? "on" : "")}>
              <input type="checkbox" checked={split.includes(p.id)} onChange={(e) => setSplit((cur) => e.target.checked ? [...cur, p.id] : cur.filter((x) => x !== p.id))} />
              {p.name}
            </label>
          ))}
        </div>
        <label className="f">หมายเหตุ</label>
        <input className="txt" name="note" defaultValue={e0.note} placeholder="เช่น จ่ายผ่านบัตรเครดิต" />
        <div className="err">{err}</div>
        <div className="foot">
          <button type="button" className="btn" onClick={app.closeModal}>ยกเลิก</button>
          <button className="btn primary">{expenseId ? "บันทึก" : "เพิ่ม"}</button>
        </div>
      </form>
    </>
  );
}
