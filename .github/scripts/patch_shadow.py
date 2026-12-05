from pathlib import Path

pairs = []

pairs.append(("""  const start = useCallback(async () => {
    setNotice("");
    setTranscript("");""", """  const start = useCallback(async () => {
    if (recorder.current && recorder.current.state === "recording") return;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setNotice("");
    setTranscript("");"""))

pairs.append(("""  if (score >= 50) return { title: "Yarim yo‘l", note: "Seksin eshitib, bo‘g‘inlarga bo‘lib aytib ko‘ring, keyin yana takrorlang.", tone: "mid" };""", """  if (score >= 50) return { title: "Yarim yo‘l", note: "Sekin eshitib, bo‘g‘inlarga bo‘lib aytib ko‘ring, keyin yana takrorlang.", tone: "mid" };"""))

pairs.append(("""    const misses = targetWords.filter((word, position) => !ok[position]).slice(0, 2);
    misses.forEach((word) =>
      logMistake({
        source: "Soya gapirish · Talaffuz",
        level: line.level,
        question: `“${word}” so‘zini aniq talaffuz qiling`,
        answer: word,
        picked: heard.join(" ").slice(0, 60),
        explanationUz: line.tip
      })
    );""", """    if (score < 90) {
      const misses = targetWords.filter((word, position) => !ok[position]).slice(0, 2);
      misses.forEach((word) =>
        logMistake({
          source: "Soya gapirish · Talaffuz",
          level: line.level,
          question: `“${word}” so‘zini aniq talaffuz qiling`,
          answer: word,
          explanationUz: line.tip
        })
      );
    }"""))

pairs.append(("""  const switchAccent = (id: string) => {
    voice.reset();
    talkVoice.reset();
    setAccentId(id);
    setChecked(null);
  };""", """  const switchAccent = (id: string) => {
    voice.reset();
    talkVoice.reset();
    setAccentId(id);
    setChecked(null);
  };

  const changeMode = (nextMode: "shadow" | "talk") => {
    voice.reset();
    talkVoice.reset();
    setChecked(null);
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setMode(nextMode);
  };"""))

pairs.append(("""        <button className={mode === "shadow" ? "on" : ""} onClick={() => setMode("shadow")}>
          <Sparkles size={15} /> Soya gapirish
        </button>
        <button className={mode === "talk" ? "on" : ""} onClick={() => setMode("talk")}>""", """        <button className={mode === "shadow" ? "on" : ""} onClick={() => changeMode("shadow")}>
          <Sparkles size={15} /> Soya gapirish
        </button>
        <button className={mode === "talk" ? "on" : ""} onClick={() => changeMode("talk")}>"""))

pairs.append(("""        <div className="sh-tip">
          <b>{accent.flag} {accent.label} talaffuzi:</b> {accent.tip}
        </div>
      </div>""", """        <div className="sh-accent-row" style={{ marginTop: 12 }}>
          <small>TEZLIK</small>
          <div className="sh-accent-buttons">
            {[{ value: 0.7, label: "Sekin" }, { value: 0.9, label: "Oddiy" }, { value: 1.1, label: "Tez" }].map((item) => (
              <button key={item.value} className={rate === item.value ? "on" : ""} onClick={() => setRate(item.value)}>
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <div className="sh-tip">
          <b>{accent.flag} {accent.label} talaffuzi:</b> {accent.tip}
        </div>
      </div>"""))

pairs.append(("""            {voice.notice && <div className="sh-notice">{voice.notice}</div>}

            {(voice.transcript || checked) && (
              <div className="sh-heard">
                <small>ESHITILGAN MATN (kerak bo‘lsa tuzating)</small>
                <textarea
                  className="mx-input"
                  value={voice.transcript}
                  onChange={(event) => {
                    voice.setTranscript(event.target.value);
                    setChecked(null);
                  }}
                  placeholder="Masalan: I think this weather is rather wonderful…"
                />
                {!checked && (
                  <div className="sh-actions">
                    <button className="lime" onClick={check}>
                      Solishtirish
                    </button>
                  </div>
                )}
              </div>
            )}""", """            {voice.notice && <div className="sh-notice">{voice.notice}</div>}

            <div className="sh-heard">
              <small>AYTGANINGIZ (mikrofon ishlamasa, shu yerga yozing)</small>
              <textarea
                className="mx-input"
                value={voice.transcript}
                onChange={(event) => {
                  voice.setTranscript(event.target.value);
                  setChecked(null);
                }}
                placeholder="Masalan: I think this weather is rather wonderful…"
              />
              <div className="sh-actions">
                <button className="lime" onClick={check} disabled={!voice.transcript.trim()}>
                  Solishtirish
                </button>
              </div>
            </div>"""))


def apply(text: str) -> str:
    for old, new in pairs:
        count = text.count(old)
        if count != 1:
            raise SystemExit("anchor count %d for: %s" % (count, old.strip().splitlines()[0][:70]))
        text = text.replace(old, new)
    return text


if __name__ == "__main__":
    import sys

    source = Path(sys.argv[1])
    target = Path(sys.argv[2])
    target.write_text(apply(source.read_text(encoding="utf-8")), encoding="utf-8")
    print("patched", target)
