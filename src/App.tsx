import logo from "./assets/logo.webp";
import { Home } from "./features/home/Home";
import { TripView } from "./features/trip/TripView";
import { useApp } from "./state";

export function App() {
  const { ui, trips, loaded, store, ai } = useApp();
  const trip = ui.view === "trip" && ui.tripId ? trips[ui.tripId] : undefined;
  return (
    <div className="wrap">
      <header className="top">
        <div className="logo"><img src={logo} alt="" width={44} height={44} /></div>
        <div>
          <h1>สมุดแผนเที่ยว</h1>
          <div className="sub">จัดแผนเที่ยวรายวัน งบประมาณ และของที่ต้องเตรียม</div>
        </div>
        <div className="spacer" />
        <div className="sync" title={ai ? "AI พร้อมใช้งาน" : "ยังไม่ได้ตั้งค่า AI — ปุ่ม AI ถูกซ่อนไว้"}>
          <span className={"dot " + (loaded ? "ok" : "")} />
          <span>{loaded ? store.label : "กำลังโหลด…"}</span>
        </div>
      </header>
      <main>{!loaded ? null : trip ? <TripView trip={trip} /> : <Home />}</main>
    </div>
  );
}
