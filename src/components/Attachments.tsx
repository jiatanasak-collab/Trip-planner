import { useEffect, useRef, useState } from "react";
import type { Attachment } from "../domain/types";
import { ACCEPT, fileUrl, getAssets, isImage, uploadFile } from "../store/files";
import { Ic } from "./Icon";

/** แนบไฟล์ได้ไหมในหน้านี้ (หน้า artifact + สิทธิ์ Editor) */
export function useCanAttach(): boolean {
  const [ok, setOk] = useState(false);
  useEffect(() => { getAssets().then((a) => setOk(!!a)); }, []);
  return ok;
}

/** เปิดหน้าต่างเลือกไฟล์ แล้วอัปโหลดทีละไฟล์ */
export function pickAndUpload(onDone: (files: Attachment[]) => void, onError: (msg: string) => void, onBusy?: (b: boolean) => void) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ACCEPT;
  input.multiple = true;
  input.onchange = async () => {
    const list = Array.from(input.files || []);
    if (!list.length) return;
    onBusy?.(true);
    const done: Attachment[] = [];
    for (const f of list) {
      try { done.push(await uploadFile(f)); } catch (e: any) { onError(e?.message || "อัปโหลดไม่สำเร็จ"); }
    }
    onBusy?.(false);
    if (done.length) onDone(done);
  };
  input.click();
}

/** รูปย่อของไฟล์แนบ แตะเพื่อดูเต็มจอ */
export function AttachmentStrip({ files, onOpen, size = 52 }: { files: Attachment[]; onOpen: (i: number) => void; size?: number }) {
  if (!files.length) return null;
  return (
    <div className="att-strip">
      {files.map((f, i) => (
        <button key={f.id} type="button" className="att-thumb" style={{ width: size, height: size }} title={f.name} onClick={(e) => { e.stopPropagation(); onOpen(i); }}>
          <Thumb f={f} />
        </button>
      ))}
    </div>
  );
}

function Thumb({ f }: { f: Attachment }) {
  const [broken, setBroken] = useState(false);
  if (isImage(f) && !broken) return <img src={fileUrl(f.id)} alt={f.name} loading="lazy" onError={() => setBroken(true)} />;
  return (
    <span className="att-file">
      <b>{broken ? "หาย" : f.type === "application/pdf" ? "PDF" : "ไฟล์"}</b>
      <small>{f.name.replace(/\.[a-z0-9]+$/i, "").slice(0, 12)}</small>
    </span>
  );
}

/** ใช้ในฟอร์ม: แสดงไฟล์ที่แนบ ลบออกได้ และปุ่มแนบเพิ่ม */
export function AttachEditor({ files, onChange, onError }: { files: Attachment[]; onChange: (f: Attachment[]) => void; onError: (m: string) => void }) {
  const can = useCanAttach();
  const [busy, setBusy] = useState(false);
  const cur = useRef(files);
  cur.current = files;
  if (!can && !files.length) return null;
  return (
    <div className="att-editor">
      {files.length > 0 && (
        <div className="att-strip">
          {files.map((f) => (
            <div key={f.id} className="att-thumb" style={{ width: 64, height: 64 }}>
              <Thumb f={f} />
              {can && <button type="button" className="att-x" title="เอาออก" onClick={() => onChange(cur.current.filter((x) => x.id !== f.id))}>×</button>}
            </div>
          ))}
        </div>
      )}
      {can && (
        <button type="button" className="btn sm" disabled={busy} onClick={() => pickAndUpload((add) => onChange([...cur.current, ...add]), onError, setBusy)}>
          {busy ? <><span className="spin" /> กำลังอัปโหลด…</> : <><Ic n="attach" /> แนบรูปหรือ PDF</>}
        </button>
      )}
    </div>
  );
}

/** ดูไฟล์แนบเต็มจอ: เลื่อนซ้ายขวา, แตะรูปเพื่อขยายเท่าขนาดจริง (อ่าน QR / ตัวเล็ก) */
export function FileViewer({ files, index, onClose }: { files: Attachment[]; index: number; onClose: () => void }) {
  const [i, setI] = useState(index);
  const [zoom, setZoom] = useState(false);
  const f = files[i];
  const go = (d: number) => { setZoom(false); setI((x) => (x + d + files.length) % files.length); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });
  const touch = useRef<number | null>(null);
  if (!f) return null;
  const abs = new URL(fileUrl(f.id), location.href).href;
  return (
    <div className="viewer" role="dialog" aria-label="ดูไฟล์แนบ"
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touch.current == null || zoom) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        touch.current = null;
        if (Math.abs(dx) > 60 && files.length > 1) go(dx < 0 ? 1 : -1);
      }}>
      <div className="viewer-bar">
        <span className="viewer-name">{f.name}</span>
        {files.length > 1 && <span className="viewer-count">{i + 1}/{files.length}</span>}
        <a className="btn sm" href={abs} target="_blank" rel="noopener">เปิดแท็บใหม่</a>
        <button className="btn sm" onClick={onClose}>ปิด</button>
      </div>
      <div className={"viewer-body " + (zoom ? "zoom" : "")} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        {isImage(f)
          ? <img src={fileUrl(f.id)} alt={f.name} onClick={() => setZoom(!zoom)} title={zoom ? "แตะเพื่อย่อ" : "แตะเพื่อขยาย"} />
          : (
            <div className="viewer-doc">
              <div className="att-file big"><b>PDF</b></div>
              <p>{f.name}</p>
              <a className="btn primary" href={abs} target="_blank" rel="noopener">เปิดไฟล์ PDF</a>
            </div>
          )}
      </div>
      {files.length > 1 && (
        <>
          <button className="viewer-nav prev" aria-label="ก่อนหน้า" onClick={() => go(-1)}><Ic n="back" /></button>
          <button className="viewer-nav next" aria-label="ถัดไป" onClick={() => go(1)}><Ic n="back" style={{ transform: "rotate(180deg)" }} /></button>
        </>
      )}
    </div>
  );
}

/**
 * ไฟล์แนบในฟอร์ม: ถ้ากดยกเลิก/ปิดฟอร์มโดยไม่บันทึก จะลบไฟล์ที่เพิ่งอัปโหลดทิ้ง
 * ถ้าบันทึก จะลบไฟล์ที่เอาออกจากรายการ (เมื่อไม่มีทริปไหนอ้างถึงแล้ว)
 */
export function useDraftFiles(initial: Attachment[] | undefined, allTrips: () => import("../domain/types").Trip[]) {
  const [files, setFiles] = useState<Attachment[]>(initial || []);
  const state = useRef({ initial: (initial || []).map((f) => f.id), files: files.map((f) => f.id), saved: false });
  state.current.files = files.map((f) => f.id);
  useEffect(() => () => {
    const { initial: init, files: now, saved } = state.current;
    import("../store/files").then(({ deleteFile, fileInUse }) => {
      const trips = allTrips();
      const drop = saved ? init.filter((id) => !now.includes(id)) : now.filter((id) => !init.includes(id));
      drop.forEach((id) => { if (!fileInUse(id, trips)) deleteFile(id); });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { files, setFiles, markSaved: () => { state.current.saved = true; } };
}
