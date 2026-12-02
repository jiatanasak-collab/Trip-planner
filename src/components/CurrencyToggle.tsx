import { curName, mainCur, tripCurs } from "../domain/currency";
import type { Trip } from "../domain/types";

/**
 * ปุ่มสลับสกุลเงินข้างช่องใส่เงิน: [บาท | เยน] ตามที่ตั้งไว้ในทริป
 * ทริปที่ไม่มีสกุลต่างประเทศ แสดงแค่ชื่อสกุลหลัก
 */
export function CurrencyToggle({ t, value, onChange, extra }: { t: Trip; value: string; onChange: (c: string) => void; extra?: string }) {
  const list = tripCurs(t);
  if (extra && !list.includes(extra)) list.push(extra); // สกุลเดิมของรายการเก่า
  if (list.length < 2) return <span className="cur-only">{curName(mainCur(t))}</span>;
  return (
    <div className="seg cur-seg" role="group" aria-label="สกุลเงิน">
      {list.map((c) => (
        <button key={c} type="button" className={value === c ? "on" : ""} onClick={() => onChange(c)} title={c}>{curName(c)}</button>
      ))}
    </div>
  );
}
