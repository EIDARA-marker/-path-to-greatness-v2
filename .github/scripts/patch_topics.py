from pathlib import Path

path = Path("src/Shadowing.tsx")
text = path.read_text(encoding="utf-8")


def sub(old, new):
    global text
    count = text.count(old)
    if count != 1:
        raise SystemExit("anchor %d: %s" % (count, old[:70]))
    text = text.replace(old, new)


sub(
    'import { logMistake } from "./lib/mistakes";\nimport "./shadowing.css";',
    'import { logMistake } from "./lib/mistakes";\nimport { LINES, TOPICS, type Topic } from "./data/shadowing";\nimport "./shadowing.css";',
)

start = text.index("type Line = { text:")
end = text.index("type TalkTurn")
text = text[:start] + text[end:]

sub(
    '  const [index, setIndex] = useState(0);\n  const [checked,',
    '  const [index, setIndex] = useState(0);\n  const [topic, setTopic] = useState<Topic | "Barchasi">("Barchasi");\n  const [checked,',
)

sub(
    "  const line = LINES[index];\n  const targetWords = useMemo(() => tokenize(line.text), [line]);",
    '  const lines = useMemo(\n    () => (topic === "Barchasi" ? LINES : LINES.filter((item) => item.topic === topic)),\n    [topic]\n  );\n  const line = lines[index % lines.length];\n  const targetWords = useMemo(() => tokenize(line.text), [line]);',
)

sub(
    """  const next = () => {
    voice.reset();
    setChecked(null);
    setIndex((value) => (value + 1) % LINES.length);
  };""",
    """  const next = () => {
    voice.reset();
    setChecked(null);
    setIndex((value) => (value + 1) % lines.length);
  };

  const changeTopic = (nextTopic: Topic | "Barchasi") => {
    voice.reset();
    setChecked(null);
    setIndex(0);
    setTopic(nextTopic);
  };""",
)

sub(
    """      <div className="sh-card">
        <div className="sh-accent-row">
          <small>AKSENT</small>""",
    """      <div className="sh-topics">
        {(["Barchasi"] as Array<Topic | "Barchasi">).concat(TOPICS).map((item) => (
          <button key={item} className={topic === item ? "on" : ""} onClick={() => changeTopic(item)}>
            {item}
            <small>
              {item === "Barchasi" ? LINES.length : LINES.filter((lineItem) => lineItem.topic === item).length}
            </small>
          </button>
        ))}
      </div>

      <div className="sh-card">
        <div className="sh-accent-row">
          <small>AKSENT</small>""",
)

sub(
    """              <small>
                {line.level} · {line.focus}
              </small>
              <span className="sh-counter">
                {index + 1}/{LINES.length}
              </span>""",
    """              <small>
                {line.level} · {line.topic} · {line.focus}
              </small>
              <span className="sh-counter">
                {index + 1}/{lines.length}
              </span>""",
)

path.write_text(text, encoding="utf-8")
print("patched")
