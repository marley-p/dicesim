import React, { useMemo, useRef, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

const styles = {
  wrap: { width: "100%", maxWidth: 1000, margin: "0 auto", padding: 16, fontFamily: "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial" },
  card: { background: "#fff", borderRadius: 16, boxShadow: "0 6px 20px rgba(2,6,23,0.08)", padding: 16 },
  h2: { margin: 0, fontSize: 22, fontWeight: 700, color: "#0f172a" },
  row: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 12, flexWrap: "wrap" },
  col: { display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" },
  label: { fontSize: 14, color: "#475569" },
  inputNum: { width: 90, padding: "6px 8px", borderRadius: 10, border: "1px solid #e2e8f0" },
  select: { padding: "6px 8px", borderRadius: 10, border: "1px solid #e2e8f0", background: "#fff" },
  btn: { padding: "8px 14px", borderRadius: 12, border: "1px solid #e2e8f0", background: "#f8fafc", cursor: "pointer" },
  btnPrimary: { padding: "8px 14px", borderRadius: 12, border: 0, background: "#0284c7", color: "#fff", cursor: "pointer" },
  grid: { display: "grid", gridTemplateColumns: "1fr 380px", gap: 16, marginTop: 16, alignItems: "start" },
  stage: { minHeight: 220, border: "1px solid #e2e8f0", borderRadius: 12, background: "#f8fafc", padding: 16 },
  diceGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(70px, 1fr))", gap: 12 },
  die: { height: 70, borderRadius: 12, display: "grid", placeItems: "center", fontSize: 26, fontWeight: 800, color: "#0f172a", background: "#fff", border: "1px solid #e2e8f0", boxShadow: "0 6px 16px rgba(2,6,23,0.06)", userSelect: "none" },
  sumCard: { marginTop: 12, padding: 10, background: "#f8fafc", borderRadius: 10, border: "1px solid #e2e8f0", display: "flex", alignItems: "center", justifyContent: "space-between" },
  chip: { display: "inline-block", padding: "2px 8px", borderRadius: 999, background: "#eef2ff", color: "#3730a3", fontSize: 12, border: "1px solid #e4e4ff" },
  monospace: { fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace", fontSize: 13, color: "#0f172a" },
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIE_OPTIONS = [
  { label: "d4", sides: 4 },
  { label: "d6", sides: 6 },
  { label: "d8", sides: 8 },
  { label: "d10", sides: 10 },
  { label: "d12", sides: 12 },
  { label: "d20", sides: 20 },
];

export default function DiceRoller() {
  const [sides, setSides] = useState(6);
  const [count, setCount] = useState(2);
  const [rollNCount, setRollNCount] = useState(10);
  const [faces, setFaces] = useState(() => Array(2).fill(1));
  const [anim, setAnim] = useState(false);
  const [history, setHistory] = useState([]); // each entry: { faces: [], sum: number }
  const rngRef = useRef(mulberry32(987654321));

  // Ensure faces array length matches count
  React.useEffect(() => {
    setFaces((prev) => {
      const f = prev.slice(0, count);
      while (f.length < count) f.push(1);
      return f;
    });
  }, [count]);

  const sum = faces.reduce((a, b) => a + b, 0);

  const rollOnceCore = () => {
    const rfaces = Array.from({ length: count }, () => 1 + Math.floor(rngRef.current() * sides));
    return { faces: rfaces, sum: rfaces.reduce((a, b) => a + b, 0) };
  };

  const rollAnimated = () => {
    if (anim) return;
    setAnim(true);

    // spin frames for each die
    const spinMs = 800;
    const interval = 80;

    const id = setInterval(() => {
      setFaces((prev) => prev.map(() => 1 + Math.floor(rngRef.current() * sides)));
    }, interval);

    setTimeout(() => {
      clearInterval(id);
      const { faces: finalFaces, sum: finalSum } = rollOnceCore();
      setFaces(finalFaces);
      setHistory((h) => [{ faces: finalFaces, sum: finalSum }, ...h].slice(0, 200));
      setAnim(false);
    }, spinMs);
  };

  const rollBatch = () => {
    const n = Math.max(1, Math.min(10000, parseInt(rollNCount || 1)));
    const entries = new Array(n);
    for (let i = 0; i < n; i++) {
      entries[i] = rollOnceCore();
    }
    // last batch result shows on dice
    const last = entries[n - 1];
    setFaces(last.faces);
    setHistory((h) => [...entries.reverse(), ...h].slice(0, 2000)); // keep recent 2000
  };

  const reset = () => {
    setAnim(false);
    setHistory([]);
    setFaces(Array(count).fill(1));
  };

  // Histogram data: for 1 die → per face; for multiple dice → per sum
  const histData = useMemo(() => {
    if (history.length === 0) return [];
    if (count === 1) {
      const counts = Array.from({ length: sides + 1 }, () => 0);
      history.forEach(({ faces }) => counts[faces[0]]++);
      return Array.from({ length: sides }, (_, i) => ({ bin: `${i + 1}`, count: counts[i + 1] }));
    } else {
      const minSum = count * 1, maxSum = count * sides;
      const counts = Array.from({ length: maxSum - minSum + 1 }, () => 0);
      history.forEach(({ sum }) => counts[sum - minSum]++);
      return counts.map((c, i) => ({ bin: `${i + minSum}`, count: c }));
    }
  }, [history, count, sides]);

  const copyHistory = async () => {
    try {
      const lines = history
        .slice(0, 200)
        .map((h, i) => `${i + 1}. [${h.faces.join(", ")}]  sum=${h.sum}`)
        .join("\n");
      await navigator.clipboard.writeText(lines || "");
      alert("Recent history copied to clipboard.");
    } catch {
      alert("Copy failed.");
    }
  };

  const maxGridCols = 5; // limit width so dice grid doesn’t jump
  const gridTemplate = `repeat(${Math.min(maxGridCols, count)}, minmax(70px, 1fr))`;

  return (
    <div style={styles.wrap}>
      <div style={styles.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <h2 style={styles.h2}>Dice Roller</h2>
          <span style={styles.chip}>
            {count === 1 ? `d${sides}` : `${count}× d${sides}`} &nbsp;•&nbsp; Latest sum: {sum}
          </span>
        </div>

        {/* Controls */}
        <div style={{ ...styles.row, marginTop: 16 }}>
          <div style={styles.col}>
            <span style={styles.label}>Die:</span>
            <select
              value={sides}
              onChange={(e) => setSides(parseInt(e.target.value))}
              style={styles.select}
            >
              {DIE_OPTIONS.map((opt) => (
                <option key={opt.sides} value={opt.sides}>{opt.label}</option>
              ))}
            </select>

            <span style={styles.label}>Count:</span>
            <input
              type="number"
              min={1}
              max={10}
              step={1}
              value={count}
              onChange={(e) => setCount(Math.max(1, Math.min(10, parseInt(e.target.value || 1))))}
              style={styles.inputNum}
            />
          </div>

          <div style={styles.col}>
            <span style={styles.label}>Roll N:</span>
            <input
              type="number"
              min={1}
              step={1}
              value={rollNCount}
              onChange={(e) => setRollNCount(Math.max(1, parseInt(e.target.value || 1)))}
              style={styles.inputNum}
            />
            <button style={{ ...styles.btn, width: 90 }} onClick={rollBatch}>Roll N</button>
            <button
              style={{ ...styles.btnPrimary, width: 110, textAlign: "center", opacity: anim ? 0.75 : 1 }}
              onClick={rollAnimated}
              disabled={anim}
            >
              <span style={{ display: "inline-block", width: 16, textAlign: "center", marginRight: 6 }}>
                {anim ? "⏳" : "\u00A0"}
              </span>
              Roll
            </button>
            <button style={{ ...styles.btn, width: 90 }} onClick={reset}>Reset</button>
          </div>
        </div>

        {/* Stage + Sidebar */}
        <div style={styles.grid}>
          {/* Left: dice & sum */}
          <div style={styles.card}>
            <div style={{ ...styles.stage, paddingTop: 20 }}>
              <div style={{ ...styles.diceGrid, gridTemplateColumns: gridTemplate }}>
                {faces.map((v, i) => (
                  <div
                    key={i}
                    style={{
                      ...styles.die,
                      transform: anim ? "rotateX(360deg)" : "none",
                      transition: anim ? "transform 0.8s cubic-bezier(.2,.7,.2,1)" : "none",
                    }}
                  >
                    {v}
                  </div>
                ))}
              </div>

              <div style={styles.sumCard}>
                <div style={{ ...styles.label }}>Sum</div>
                <div style={{ fontSize: 20, fontWeight: 800 }}>{sum}</div>
              </div>
            </div>
          </div>

          {/* Right: histogram & history */}
          <div style={styles.card}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Distribution</h3>
              <span style={{ ...styles.label }}>
                {count === 1 ? "Counts by face" : "Counts by sum"}
              </span>
            </div>
            <div style={{ height: 240, marginTop: 8 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={histData} margin={{ top: 10, right: 10, left: 0, bottom: 10 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="bin" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div style={{ marginTop: 12 }}>
              <div style={{ ...styles.label, marginBottom: 6 }}>Recent rolls</div>
              <div style={{ ...styles.monospace, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: 10, height: 150, overflow: "auto", whiteSpace: "pre-wrap" }}>
                {history.length === 0
                  ? "—"
                  : history
                      .slice(0, 30)
                      .map((h, i) => `${i + 1}. [${h.faces.join(", ")}]  sum=${h.sum}`)
                      .join("\n")}
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <button style={styles.btn} onClick={copyHistory}>Copy recent</button>
                <button style={styles.btn} onClick={() => setHistory([])}>Clear history</button>
              </div>
            </div>
          </div>
        </div>

        {/* Notes */}
        <div style={{ marginTop: 12, color: "#475569", fontSize: 13 }}>
          <div>Choose a die (d4–d20) and how many to roll. “Roll” animates the dice; “Roll N” runs instantly and updates the distribution.</div>
        </div>
      </div>
    </div>
  );
}
