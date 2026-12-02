import {useEffect, useState} from "react";
import WinterScene from "./WinterScene";
import NewYearMusic from "./NewYearMusic";

/**
 * Qish qatlami — butun ilova uchun umumiy (login sahifasi ham, ichki sahifalar ham).
 * Fasl `layout season-<season>` klassidan o'qiladi; standart holat — winter.
 * Speaking topshirig'i ochilganda mikrofon o'zi avtomatik yoqiladi.
 */
export default function WinterExperience() {
  const [season, setSeason] = useState("winter");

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

  // Speaking: topshiriq ochilganda "Yozishni boshlash" o'zi bosiladi (bir marta).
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
      <NewYearMusic />
    </>
  );
}
