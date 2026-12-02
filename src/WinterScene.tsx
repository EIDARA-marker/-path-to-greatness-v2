import {useMemo} from "react";
import type {CSSProperties} from "react";
import "./winter-scene.css";

const BULB_COLORS = ["#ffd479", "#ffe9b0", "#ff8f6b", "#8fe3c4", "#9ad0ff"];
const BAUBLE_COLORS = ["#e2463f", "#f0b429", "#4aa3df"];

const curveY = (t: number) => 2 * t * (1 - t) * 180;

function Garland({count = 22, height = 44}: {count?: number; height?: number}) {
  const bulbs = useMemo(
    () =>
      Array.from({length: count}, (_, i) => {
        const t = i / (count - 1);
        return {
          key: i,
          x: t * 100,
          y: (curveY(t) / 180) * 100,
          color: BULB_COLORS[i % BULB_COLORS.length],
          delay: (i % 7) * 0.35,
        };
      }),
    [count]
  );

  const baubles = BAUBLE_COLORS.map((color, i) => {
    const t = 0.12 + i * 0.14;
    return {
      key: "b" + i,
      color,
      left: t * 100,
      top: (curveY(t) / 180) * 100 + 16,
      delay: i * 0.8,
    };
  });

  return (
    <div className="ws-garland" style={{height}}>
      <svg className="ws-wire" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0,0 Q50,180 100,0" />
      </svg>
      {bulbs.map((b) => (
        <span
          key={b.key}
          className="ws-bulb"
          style={{left: `${b.x}%`, top: `${b.y}%`, color: b.color, animationDelay: `${b.delay}s`}}
        />
      ))}
      {baubles.map((b) => (
        <span
          key={b.key}
          className="ws-bauble"
          style={
            {
              left: `${b.left}%`,
              top: `${b.top}%`,
              "--c": b.color,
              animationDelay: `${b.delay}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

function Lamp({side}: {side: "left" | "right"}) {
  return (
    <div className={`ws-lamp ws-lamp-${side}`}>
      <span className="ws-lamp-glow" />
      <span className="ws-base" />
      <span className="ws-post" />
      <span className="ws-head">
        <span className="ws-glass" />
      </span>
      <span className="ws-cap" />
    </div>
  );
}

function Snowman() {
  return (
    <div className="ws-snowman">
      <span className="ws-sm-body" />
      <span className="ws-sm-mid" />
      <span className="ws-sm-head" />
      <span className="ws-sm-hat" />
    </div>
  );
}

const ORNAMENTS = [
  {left: 26, top: 22, color: "#e2463f"},
  {left: 66, top: 34, color: "#f0b429"},
  {left: 44, top: 48, color: "#4aa3df"},
  {left: 74, top: 58, color: "#f27fbf"},
  {left: 30, top: 66, color: "#8fd66a"},
  {left: 56, top: 74, color: "#ffd479"},
  {left: 18, top: 82, color: "#4aa3df"},
  {left: 80, top: 86, color: "#e2463f"},
];

function Pine() {
  return (
    <div className="ws-pine">
      <span className="ws-trunk" />
      <span className="ws-tier ws-tier-3" />
      <span className="ws-tier ws-tier-2" />
      <span className="ws-tier ws-tier-1" />
      <span className="ws-star">★</span>
      {ORNAMENTS.map((o, i) => (
        <i
          key={i}
          className="ws-orn"
          style={{left: `${o.left}%`, top: `${o.top}%`, color: o.color, animationDelay: `${(i % 5) * 0.4}s`}}
        />
      ))}
    </div>
  );
}

function Gifts() {
  return (
    <div className="ws-gifts">
      <span className="ws-gift ws-gift-1" />
      <span className="ws-gift ws-gift-2" />
      <span className="ws-gift ws-gift-3" />
    </div>
  );
}

export default function WinterScene({season = "winter"}: {season?: string}) {
  if (season !== "winter") return null;

  return (
    <div className="winter-scene" aria-hidden="true">
      <Garland />
      <Gifts />
      <Snowman />
      <Lamp side="left" />
      <Lamp side="right" />
      <Pine />
    </div>
  );
}
