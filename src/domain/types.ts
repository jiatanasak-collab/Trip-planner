export type Cat = "sight" | "food" | "move" | "stay" | "shop" | "other";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Item {
  id: string;
  /** "HH:MM" หรือ "" */
  time: string;
  title: string;
  /** ชื่อสถานที่ หรือลิงก์ Google Maps */
  place: string;
  cat: Cat;
  cost: number;
  note: string;
  /** "ไปแล้ว" */
  done: boolean;
  /** สกุลเงินของ cost (ไม่ระบุ = สกุลหลักของทริป) */
  costCur?: string;
  /** ไอคอนที่ผู้ใช้เลือกเอง ถ้าไม่มีจะเลือกอัตโนมัติ */
  icon?: string;
  lat?: number;
  lng?: number;
  /** รูป/PDF ที่แนบ เช่น ตั๋วหรือบัตรเข้าชม */
  files?: Attachment[];
  /** สภาพอากาศช่วงเวลาของกิจกรรม (AI ประมาณตามฤดูกาล) */
  weather?: ItemWeather;
}

/** สภาพอากาศ ณ เวลาและสถานที่ของกิจกรรม (ค่าประมาณตามฤดูกาล ไม่ใช่พยากรณ์) */
export interface ItemWeather {
  /** อุณหภูมิช่วงเวลานั้น °C */
  temp: number;
  sky: "sun" | "partly" | "cloud" | "rain" | "snow";
  rain: number;
  snow?: boolean;
  wind?: boolean;
  uv?: boolean;
  note?: string;
  at?: number;
}

/** ไฟล์ที่แนบ (เก็บไฟล์จริงในพื้นที่เก็บไฟล์ของหน้า artifact, ที่นี่เก็บแค่รหัสอ้างอิง) */
export interface Attachment {
  /** รหัสไฟล์ (asset id) */
  id: string;
  name: string;
  /** เช่น image/jpeg, application/pdf */
  type: string;
  added: number;
}

export interface Day {
  id: string;
  /** "YYYY-MM-DD" หรือ "" ถ้าทริปยังไม่มีวันเริ่ม */
  date: string;
  title: string;
  items: Item[];
  /** สภาพอากาศตามฤดูกาล (AI ประมาณการ) */
  weather?: Weather;
}

/** สภาพอากาศของวัน: ค่าเฉลี่ยตามฤดูกาล ไม่ใช่พยากรณ์จริง */
export interface Weather {
  lo: number;
  hi: number;
  sky: "sun" | "partly" | "cloud" | "rain" | "snow";
  /** โอกาสฝน/หิมะ 0–100 */
  rain: number;
  snow?: boolean;
  wind?: boolean;
  /** แดดแรง / UV สูง */
  uv?: boolean;
  place?: string;
  note?: string;
  at?: number;
}

export interface Stay {
  id: string;
  name: string;
  address: string;
  /** ลิงก์ Google Maps (https://...) หรือ "" */
  map: string;
  /** index ของวันที่เช็กอิน เริ่มจาก 0 */
  startDay: number;
  nights: number;
  cost: number;
  /** สกุลเงินของ cost (ไม่ระบุ = สกุลหลักของทริป) */
  costCur?: string;
  booking: string;
  note: string;
  visited?: boolean;
  lat?: number;
  lng?: number;
  files?: Attachment[];
}

export interface CheckItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Trip {
  id: string;
  name: string;
  destination: string;
  start: string;
  end: string;
  currency: string;
  travelers: number;
  budget: number;
  days: Day[];
  stays: Stay[];
  checklist: CheckItem[];
  notes: string;
  created: number;
  updated: number;
  /** แชร์ให้คนที่เข้าหน้านี้ได้เห็นและแก้ร่วมกัน (เฉพาะหน้า artifact) */
  shared?: boolean;
  /** คนในทริป (ใช้หารเงิน) */
  people?: Person[];
  /** ค่าใช้จ่ายจริงที่มีคนออกเงินไปก่อน */
  expenses?: Expense[];
  /** การโอนเงินคืนที่บันทึกไว้แล้ว */
  settlements?: Settlement[];
  /** สกุลเงินต่างประเทศของทริป และอัตราแลกเปลี่ยน (1 หน่วย = rate ของสกุลหลัก) */
  fx?: { currency: string; rate: number };
  /** สกุลเงินที่เลือกใช้ล่าสุด (ค่าเริ่มต้นของช่องใส่เงินถัดไป) */
  lastCur?: string;
  /** เอกสารของทั้งทริป (แท็บบันทึก) เช่น ตั๋วเครื่องบิน ประกันเดินทาง */
  files?: Attachment[];
}

export interface Person { id: string; name: string }

export interface Expense {
  id: string;
  title: string;
  amount: number;
  currency: string;
  /** id ของคนที่ออกเงิน */
  paidBy: string;
  /** id ของคนที่หารค่านี้ (หารเท่ากัน) */
  splitAmong: string[];
  /** "YYYY-MM-DD" หรือ "" */
  date: string;
  note: string;
  created: number;
}

export interface Settlement {
  id: string;
  from: string;
  to: string;
  amount: number;
  currency: string;
  date: string;
}

/** ประเทศที่ผู้ใช้ติ๊กเองว่าเคยไป (key = ISO 3166-1 numeric เช่น "392") */
export interface Journal {
  countries: Record<string, true>;
}
