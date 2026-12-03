import {useEffect, useState} from "react";
import {Gift,Snowflake,Sparkles} from "lucide-react";

/* 2027-yil 1-yanvar, Toshkent vaqti (UTC+5) bilan 00:00 */
const NEW_YEAR = Date.UTC(2026, 11, 31, 19, 0, 0);

function remaining() {
  const ms = Math.max(0, NEW_YEAR - Date.now());
  return {
    days: Math.floor(ms / 86400000),
    hours: Math.floor(ms / 3600000) % 24,
    minutes: Math.floor(ms / 60000) % 60,
    seconds: Math.floor(ms / 1000) % 60,
  };
}

const todayKey = () => "ptg-ny-banner-hidden-" + new Date().toISOString().slice(0, 10);

export default function NewYearBanner() {
  const [left, setLeft] = useState(remaining);
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(todayKey()) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const id = setInterval(() => setLeft(remaining()), 1000);
    return () => clearInterval(id);
  }, []);

  const close = () => {
    try {
      localStorage.setItem(todayKey(), "1");
    } catch {
      /* xotira yopiq bo'lsa ham banner shu sessiyada yopiladi */
    }
    setHidden(true);
  };

  if (hidden) return null;

  const units = [
    {label: "kun", value: left.days},
    {label: "soat", value: left.hours},
    {label: "daqiqa", value: left.minutes},
    {label: "soniya", value: left.seconds},
  ];

  return (
    <section className="ny-banner" aria-label="Yangi yil 2027">
      <span className="ny-banner-glow" aria-hidden="true" />
      <button className="ny-close" onClick={close} aria-label="Banneri yopish" title="Yopish">
        ×
      </button>
      <div className="ny-banner-text">
        <small className="ny-tag">
          <Snowflake size={12} /> YANGI YIL 2027 · BAYRAM MAVSUMI
        </small>
        <h2>Yangi yil zavqi boshlandi</h2>
        <p>
          Qorli manzara, yorug‘ chiroqlar va do‘kondagi yangi o‘yin buyumlari. Bayram kunlari uchun maxsus
          nishonlar va chegirmalar sizni kutmoqda.
        </p>
        <div className="ny-count" aria-label="Yangi yilgacha qolgan vaqt">
          {units.map((u) => (
            <div key={u.label}>
              <b>{String(u.value).padStart(2, "0")}</b>
              <small>{u.label}</small>
            </div>
          ))}
        </div>
        <small className="ny-note">
          <Sparkles size={12} /> Do‘kon bo‘limida bayram buyumlarini ko‘ring
        </small>
      </div>
      <div className="ny-art" aria-hidden="true">
        <span className="ny-art-tree">🎄</span>
        <span className="ny-art-gift"><Gift size={30} /></span>
        <span className="ny-art-spark"><Sparkles size={18} /></span>
        <span className="ny-art-spark ny-art-spark-2"><Sparkles size={13} /></span>
      </div>
    </section>
  );
}
