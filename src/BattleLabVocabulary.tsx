import battleLabVocabulary from "./data/battleLabVocabulary.json";

export default function BattleLabVocabulary() {
  const sendSeed = (frame: HTMLIFrameElement | null) => {
    if (!frame?.contentWindow) return;
    frame.contentWindow.postMessage({
      type: "QUESTHUBE_VOCAB_SEED",
      payload: { battleWords: battleLabVocabulary.entries }
    }, window.location.origin);
  };

  return (
    <section className="battlelab-vocab-shell">
      <iframe
        title="Battle Lab Vocabulary"
        src="/apps/lugat.html"
        onLoad={(event) => sendSeed(event.currentTarget)}
        className="battlelab-vocab-frame"
        loading="eager"
      />
    </section>
  );
}
