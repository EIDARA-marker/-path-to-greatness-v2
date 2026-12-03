import {useEffect, useState} from "react";
import {createPortal} from "react-dom";
import WinterScene from "./WinterScene";
import NewYearBanner from "./NewYearBanner";
import WinterMusic from "./WinterMusic";

/**
 * Qish qatlami — butun ilova uchun umumiy (login sahifasi ham, ichki sahifalar ham).
 * Fasl `layout season-<season>` lassidan o'qiladi; standart holat — winter.
 * Bosh sahifa kontenti paydo b'lganda Yangi yil banneri eng tepasiga qo'yiladi.
 * Speaking topshirigi i ochilganda mikrofon o'zi avtomatik yoqiladi (bir marta).
 */
export default function WinterExperience() {
  const [season, setSeason] = useState("winter");
  const [bannerSlot, setBannerSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const read = () => {
      const layout = document.querySelector(".layout");
      const match = layout?.className.match(/season-(spring|summer|autumn|winter)/);
      setSeason(match ? match[1] : "winter");
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.body, {subtree: true, attributes: true, attributeFilter: ["class"]});
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    document.body.classList.toggle("ptg-winter", season === "winter");
    return () => document.body.classList.remove("ptg-winter");
  }, [season]);

  // Bosh sahifa kontenti eng tepasiga bayram banneri uchun joy ochamiz.
  useEffect(() => {
    let slot: HTMLElement | null = null;

    const sync = () => {
      const home = document.querySelector<HTMLElement>(".content.home-clean");
      if (!home) {
        if (slot?.parentNode) slot.parentNode.removeChild(slot);
        slot = null;
        setBannerSlot(null);
        return;
      }
      if (slot && home.contains(slot)) return;
      if (slot?.parentNode) slot.parentNode.removeChild(slot);
      slot = document.createElement("div");
      slot.className = "ny-slot";
      home.insertBefore(slot, home.firstChild);
      setBannerSlot(slot);
    };

    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.body, {childList: true, subtree: true});
    return () => {
      observer.disconnect();
      if (slot?.parentNode) slot.parentNode.removeChild(slot);
    };
  }, []);

  // Speaking: topshiriq ochilganda "Yozishzni boshlash" o'zi bosiladi (bir marta).
  useEffect(() => {
    const started = new WeakSet<Element>();
    const autoStart = () => {
      document.querySelectorAll<HTMLButtonElement>(".recorder-panel .record-button").forEach((button) => {
        if (started.has(button)) return;
        started.add(button);
        button.click();
      });
    };
    const observer = new MutationObserver(autoStart);
    observer.observe(document.body, {childList: true, subtree: true});
    autoStart();
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <WinterScene season={season} />
      {bannerSlot && createPortal(<NewYearBanner />, bannerSlot)}
      <WinterMusic />
    </>
  );
}
