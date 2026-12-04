import {useEffect, useState} from "react";
import {createPortal} from "react-dom";
import WinterScene from "./WinterScene";
import NewYearBanner from "./NewYearBanner";
import WinterMusic from "./WinterMusic";

/**
 * Qish qatlami — butun ilova uchun umumiy (login sahifasi ham, ichki sahifalar ham).
 * Fasl `layout season-<season>` lassidan o'qiladi; standart holat — winter.
 * Bosh sahifa kontenti paydo bo'lganda Yangi yil banneri eng tepasiga qo'yiladi.
 * Speaking topshirig'i ochilganda mikrofon o'zi avtomatik yoqiladi (bir marta).
 *
 * Muhim: avval bu yerda uchta MutationObserver butun document.body'ni kuzatardi —
 * har bir kichik o'zgarishda querySelectorAll ishlab, interfeysni sekinlashtirardi.
 * Endi hammasi bitta yengil 500 ms tekshiruvda bajariladi.
 */
export default function WinterExperience() {
  const [season, setSeason] = useState("winter");
  const [bannerSlot, setBannerSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    let slot: HTMLElement | null = null;
    let timer = 0;
    const started = new WeakSet<Element>();

    const sync = () => {
      // 1) Mavsum
      const layout = document.querySelector(".layout");
      const match = layout?.className.match(/season-(spring|summer|autumn|winter)/);
      const nextSeason = match ? match[1] : "winter";
      setSeason((prev) => (prev === nextSeason ? prev : nextSeason));

      // 2) Bosh sahifadagi bayram banneri uchun joy
      const home = document.querySelector<HTMLElement>(".content.home-clean");
      if (!home) {
        if (slot?.parentNode) slot.parentNode.removeChild(slot);
        if (slot) {
          slot = null;
          setBannerSlot(null);
        }
      } else if (!slot || !home.contains(slot)) {
        if (slot?.parentNode) slot.parentNode.removeChild(slot);
        slot = document.createElement("div");
        slot.className = "ny-slot";
        home.insertBefore(slot, home.firstChild);
        setBannerSlot(slot);
      }

      // 3) Speaking: topshiriq ochilganda "Yozishni boshlash" o'zi bosiladi (bir marta)
      const record = document.querySelector<HTMLButtonElement>(".recorder-panel .record-button");
      if (record && !started.has(record)) {
        started.add(record);
        record.click();
      }
    };

    const tick = () => {
      sync();
      timer = window.setTimeout(tick, 500);
    };

    sync();
    timer = window.setTimeout(tick, 500);

    return () => {
      window.clearTimeout(timer);
      if (slot?.parentNode) slot.parentNode.removeChild(slot);
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle("ptg-winter", season === "winter");
    return () => document.body.classList.remove("ptg-winter");
  }, [season]);

  return (
    <>
      <WinterScene season={season} />
      {bannerSlot && createPortal(<NewYearBanner />, bannerSlot)}
      <WinterMusic />
    </>
  );
}
