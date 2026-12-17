import { SKY_LABEL } from "../domain/weather";
import type { ItemWeather, Weather } from "../domain/types";
import { Ic } from "./Icon";

/** ไอคอนอากาศเล็กๆ ที่หัววัน: ฟ้า + อุณหภูมิ + เตือน ฝน/หิมะ/ลม/แดดแรง */
export function WeatherChip({ w, onClick }: { w: Weather; onClick?: () => void }) {
  const title = `${w.place ? w.place + " · " : ""}${SKY_LABEL[w.sky]} ${w.lo}–${w.hi}°C${w.rain >= 40 ? ` · โอกาสฝน ${w.rain}%` : ""}${w.snow ? " · หิมะ" : ""}${w.wind ? " · ลมแรง" : ""}${w.uv ? " · แดดแรง" : ""} (ค่าเฉลี่ยตามฤดูกาล)`;
  return (
    <button type="button" className={"wx sky-" + w.sky} title={title} aria-label={title} onClick={onClick}>
      <Ic n={"w_" + w.sky} size={16} />
      <span className="wx-t">{w.lo}°–{w.hi}°</span>
      {w.rain >= 40 && !w.snow && <span className="wx-f rain"><Ic n="w_drop" size={12} />{w.rain}%</span>}
      {w.snow && w.sky !== "snow" && <span className="wx-f snow"><Ic n="w_snow" size={12} /></span>}
      {w.wind && <span className="wx-f wind"><Ic n="w_wind" size={12} /></span>}
      {w.uv && w.sky !== "sun" && <span className="wx-f uv"><Ic n="w_sun" size={12} /></span>}
      {w.uv && w.sky === "sun" && <span className="wx-f uv">UV</span>}
    </button>
  );
}

/** รายละเอียดอากาศของวัน (เปิดจากไอคอน) */
export function WeatherDetail({ w, dayLabel, onClose, onRefresh }: { w: Weather; dayLabel: string; onClose: () => void; onRefresh?: () => void }) {
  const rows: [string, string, string][] = [
    ["w_" + w.sky, "ท้องฟ้า", SKY_LABEL[w.sky]],
    ["w_sun", "อุณหภูมิ", `ต่ำสุด ${w.lo}°C · สูงสุด ${w.hi}°C`],
    ["w_drop", w.snow ? "โอกาสฝน/หิมะ" : "โอกาสฝน", `${w.rain}%`],
  ];
  if (w.snow) rows.push(["w_snow", "หิมะ", "มีโอกาสหิมะตก"]);
  if (w.wind) rows.push(["w_wind", "ลม", "มักมีลมแรง"]);
  if (w.uv) rows.push(["w_sun", "แดด", "แดดแรง / UV สูง"]);
  return (
    <>
      <h3>{dayLabel}{w.place ? " · " + w.place : ""}</h3>
      <div className="wx-rows">
        {rows.map(([ic, k, v]) => (
          <div key={k} className="wx-row"><Ic n={ic} size={18} /><span>{k}</span><b>{v}</b></div>
        ))}
      </div>
      {w.note && <p className="wx-note">{w.note}</p>}
      <p className="hint" style={{ margin: "10px 0 0" }}>เป็นค่าเฉลี่ยตามฤดูกาลที่ AI ประมาณไว้ ไม่ใช่พยากรณ์จริง ก่อนเดินทาง 1–2 วันควรเช็กพยากรณ์อากาศอีกครั้ง</p>
      <div className="foot">
        {onRefresh && <button className="btn" onClick={onRefresh}>ประมาณใหม่ทั้งทริป</button>}
        <button className="btn primary" onClick={onClose}>ปิด</button>
      </div>
    </>
  );
}

const flags = (w: ItemWeather | Weather) => (
  <>
    {w.rain >= 40 && !w.snow && <span className="wx-f rain"><Ic n="w_drop" size={12} />{w.rain}%</span>}
    {w.snow && w.sky !== "snow" && <span className="wx-f snow"><Ic n="w_snow" size={12} /></span>}
    {w.wind && <span className="wx-f wind"><Ic n="w_wind" size={12} /></span>}
    {w.uv && <span className="wx-f uv">UV</span>}
  </>
);

/** ไอคอนอากาศของกิจกรรม: ฟ้า + อุณหภูมิช่วงเวลานั้น + เตือน */
export function ItemWeatherChip({ w, onClick }: { w: ItemWeather; onClick?: () => void }) {
  const title = `${SKY_LABEL[w.sky]} ${w.temp}°C${w.rain >= 40 ? ` · โอกาสฝน ${w.rain}%` : ""}${w.snow ? " · หิมะ" : ""}${w.wind ? " · ลมแรง" : ""}${w.uv ? " · แดดแรง" : ""} (ค่าเฉลี่ยตามฤดูกาล)`;
  return (
    <button type="button" className={"wx sm sky-" + w.sky} title={title} aria-label={title} onClick={onClick}>
      <Ic n={"w_" + w.sky} size={14} />
      <span className="wx-t">{w.temp}°</span>
      {flags(w)}
    </button>
  );
}

export function ItemWeatherDetail({ w, title, sub, onClose, onRefresh }: { w: ItemWeather; title: string; sub: string; onClose: () => void; onRefresh?: () => void }) {
  const rows: [string, string, string][] = [
    ["w_" + w.sky, "ท้องฟ้า", SKY_LABEL[w.sky]],
    ["w_sun", "อุณหภูมิช่วงนั้น", `ประมาณ ${w.temp}°C`],
    ["w_drop", w.snow ? "โอกาสฝน/หิมะ" : "โอกาสฝน", `${w.rain}%`],
  ];
  if (w.snow) rows.push(["w_snow", "หิมะ", "มีโอกาสหิมะตก"]);
  if (w.wind) rows.push(["w_wind", "ลม", "มักมีลมแรง"]);
  if (w.uv) rows.push(["w_sun", "แดด", "แดดแรง / UV สูง"]);
  return (
    <>
      <h3>{title}</h3>
      <p className="hint" style={{ margin: 0 }}>{sub}</p>
      <div className="wx-rows">
        {rows.map(([ic, k, v]) => <div key={k} className="wx-row"><Ic n={ic} size={18} /><span>{k}</span><b>{v}</b></div>)}
      </div>
      {w.note && <p className="wx-note">{w.note}</p>}
      <p className="hint" style={{ margin: "10px 0 0" }}>เป็นค่าเฉลี่ยตามฤดูกาลที่ AI ประมาณไว้ ไม่ใช่พยากรณ์จริง ก่อนเดินทาง 1–2 วันควรเช็กพยากรณ์อากาศอีกครั้ง</p>
      <div className="foot">
        {onRefresh && <button className="btn" onClick={onRefresh}>ประมาณใหม่ทั้งทริป</button>}
        <button className="btn primary" onClick={onClose}>ปิด</button>
      </div>
    </>
  );
}
