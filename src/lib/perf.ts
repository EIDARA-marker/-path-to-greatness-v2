/**
 * Qurilma imkoniyatiga qarab "yengil rejim"ni yoqadi.
 * Sekin telefonlarda bezak animatsiyalari to'xtatiladi — sahifa qotmaydi.
 */
export function applyDeviceProfile() {
  try {
    const nav = navigator as Navigator & {deviceMemory?: number};
    const lowMemory = typeof nav.deviceMemory === "number" && nav.deviceMemory <= 4;
    const lowCpu = typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency <= 4;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (lowMemory || lowCpu || reduceMotion) {
      document.documentElement.classList.add("ptg-lite");
    }
  } catch {
    /* Imkoniyat aniqlanmasa — oddiy rejim. */
  }
}
