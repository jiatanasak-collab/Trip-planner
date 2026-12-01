import { useState } from "react";
import { AttachmentStrip, pickAndUpload, useCanAttach } from "../../components/Attachments";
import { Ic } from "../../components/Icon";
import type { Trip } from "../../domain/types";
import { deleteFile, fileInUse } from "../../store/files";
import { useApp } from "../../state";

export function NotesTab({ t }: { t: Trip }) {
  const app = useApp();
  const canAttach = useCanAttach();
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const files = t.files || [];

  const remove = (id: string, name: string) =>
    app.confirm(`เอา "${name}" ออกจากทริป?`, "เอาออก", () => {
      app.updateTrip(t.id, (d) => { d.files = (d.files || []).filter((f) => f.id !== id); if (!d.files.length) delete d.files; });
      setTimeout(() => {
        const trips = Object.keys(app.trips).map((k) => app.getTrip(k)!).filter(Boolean);
        if (!fileInUse(id, trips)) deleteFile(id);
      }, 0);
    });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {(canAttach || files.length > 0) && (
        <div className="card panel">
          <div className="labrow">
            <h3 style={{ fontSize: 16 }}>เอกสารของทริป <span style={{ color: "var(--muted)", fontWeight: 400, fontSize: 14 }}>({files.length})</span></h3>
            <span className="spacer" />
            {files.length > 0 && canAttach && (
              <button className="btn sm ghost" onClick={() => setEditing(!editing)}>{editing ? "เสร็จ" : "จัดการ"}</button>
            )}
            {canAttach && (
              <button className="btn sm primary" disabled={busy} onClick={() => pickAndUpload(
                (add) => app.updateTrip(t.id, (d) => { d.files = [...(d.files || []), ...add]; }), app.toast, setBusy)}>
                {busy ? <><span className="spin" /> กำลังอัปโหลด…</> : <><Ic n="attach" /> แนบไฟล์</>}
              </button>
            )}
          </div>
          {files.length === 0
            ? <p className="hint" style={{ margin: "6px 0 0" }}>เก็บตั๋วเครื่องบิน ประกันเดินทาง วีซ่า หรือใบจองต่างๆ ไว้ที่นี่ เปิดดูได้ทันทีไม่ต้องหารูปในเครื่อง (รูปหรือ PDF)</p>
            : editing
              ? (
                <div className="doc-list">
                  {files.map((f) => (
                    <div key={f.id} className="doc-row">
                      <span>{f.name}</span>
                      <button className="iconbtn" title="เอาออก" onClick={() => remove(f.id, f.name)}><Ic n="trash" /></button>
                    </div>
                  ))}
                </div>
              )
              : <AttachmentStrip files={files} size={84} onOpen={(i) => app.viewFiles(files, i)} />}
        </div>
      )}
      <div className="card panel">
        <label className="f" style={{ marginTop: 0 }}>บันทึกของทริป เช่น เลขที่การจอง ที่อยู่โรงแรม เบอร์ติดต่อ</label>
        <textarea className="txt" rows={12} value={t.notes} placeholder="จดอะไรก็ได้ที่เกี่ยวกับทริปนี้"
          onChange={(e) => { const v = e.target.value; app.updateTrip(t.id, (d) => { d.notes = v; }); }} />
      </div>
    </div>
  );
}
