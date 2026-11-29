import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";

/** ข้อความที่ยาวเกิน `lines` บรรทัดจะถูกย่อ พร้อมปุ่ม "ดูเพิ่ม" / "ย่อ" (สั้นกว่านั้นแสดงตามปกติ ไม่มีปุ่ม) */
export function ClampText({ text, className, lines = 3, style }: { text: string; className?: string; lines?: number; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [overflow, setOverflow] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => {
      if (open) return; // ตอนขยายอยู่ วัดไม่ได้ ใช้ผลเดิม
      setOverflow(el.scrollHeight > el.clientHeight + 1);
    };
    check();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(check) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [text, open, lines]);

  return (
    <div className={className} style={style}>
      <div ref={ref} className={open ? "" : "clamp"} style={open ? undefined : { WebkitLineClamp: lines }}>{text}</div>
      {(overflow || open) && (
        <button type="button" className="more-btn" onClick={(e) => { e.stopPropagation(); setOpen(!open); }}>
          {open ? "ย่อ" : "ดูเพิ่ม"}
        </button>
      )}
    </div>
  );
}
