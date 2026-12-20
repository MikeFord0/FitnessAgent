// A small line chart of estimated 1RM over time, drawn as SVG.
// Tap or drag across it to read a point; the latest point is shown by default.

const CHART = { width: 340, height: 150, left: 40, right: 12, top: 12, bottom: 24 };

// points: [{ date, kg, label, isSetup }] sorted oldest first
function progressChart(points, unit) {
  const { width, height, left, right, top, bottom } = CHART;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;

  const values = points.map((p) => fromKg(p.kg, unit));
  const times = points.map((p) => new Date(p.date).getTime());
  const { min, max, step } = niceRange(values);
  const first = times[0];
  const last = times[times.length - 1];

  // Data -> SVG coordinates
  const x = (t) => (last === first ? left + plotWidth / 2 : left + ((t - first) / (last - first)) * plotWidth);
  const y = (v) => top + ((max - v) / (max - min)) * plotHeight;

  // Horizontal grid lines with weight labels
  let grid = "";
  for (let v = min; v <= max; v += step) {
    grid += `<line class="chart-grid" x1="${left}" x2="${width - right}" y1="${y(v)}" y2="${y(v)}"/>
             <text class="chart-axis-label" x="${left - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  }

  // First and last date under the plot
  const shortDate = (t) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  let dates = `<text class="chart-axis-label" x="${x(first)}" y="${height - 6}" text-anchor="${last === first ? "middle" : "start"}">${shortDate(first)}</text>`;
  if (last !== first) {
    dates += `<text class="chart-axis-label" x="${x(last)}" y="${height - 6}" text-anchor="end">${shortDate(last)}</text>`;
  }

  // Solid line through real sessions; a dashed link from the setup estimate,
  // since that came from a near-max set rather than a training session
  const coords = points.map((p, i) => `${x(times[i])},${y(values[i])}`);
  const hasSetup = points[0].isSetup && points.length > 1;
  const linePath = "M" + coords.slice(hasSetup ? 1 : 0).join(" L");
  const setupLink = hasSetup ? `<path class="chart-line setup-link" d="M${coords[0]} L${coords[1]}"/>` : "";
  // The setup estimate is drawn hollow, so it reads differently from real sessions
  const dots = points.map((p, i) =>
    `<circle class="chart-point${p.isSetup ? " setup" : ""}" cx="${x(times[i])}" cy="${y(values[i])}" r="4"/>`).join("");

  const wrapper = document.createElement("div");
  wrapper.className = "card chart";
  wrapper.innerHTML = `
    <div class="chart-readout">
      <div><span class="chart-value"></span> <span class="chart-unit">est. 1RM</span></div>
      <div class="chart-detail"></div>
    </div>
    <svg viewBox="0 0 ${width} ${height}" role="img"
         aria-label="Estimated 1RM over time, ${points.length} points">
      ${grid}${dates}
      <line class="chart-crosshair" y1="${top}" y2="${top + plotHeight}"/>
      ${setupLink}
      <path class="chart-line" d="${linePath}"/>
      ${dots}
    </svg>`;

  const svg = wrapper.querySelector("svg");
  const crosshair = wrapper.querySelector(".chart-crosshair");
  const circles = wrapper.querySelectorAll(".chart-point");

  function select(index) {
    const px = x(times[index]);
    crosshair.setAttribute("x1", px);
    crosshair.setAttribute("x2", px);
    circles.forEach((c, i) => c.setAttribute("r", i === index ? 6 : 4));
    wrapper.querySelector(".chart-value").textContent = `${Math.round(values[index])} ${unit}`;
    wrapper.querySelector(".chart-detail").textContent = points[index].label;
  }

  // Pick the point closest to the finger horizontally
  function onPointer(event) {
    const rect = svg.getBoundingClientRect();
    const svgX = ((event.clientX - rect.left) / rect.width) * width;
    let nearest = 0;
    times.forEach((t, i) => {
      if (Math.abs(x(t) - svgX) < Math.abs(x(times[nearest]) - svgX)) nearest = i;
    });
    select(nearest);
  }

  svg.addEventListener("pointerdown", onPointer);
  svg.addEventListener("pointermove", onPointer);

  select(points.length - 1);
  return wrapper;
}

// Round the y-axis to friendly numbers, e.g. 287–321 -> 275–325 in steps of 25
function niceRange(values) {
  let low = Math.min(...values);
  let high = Math.max(...values);
  if (high - low < 10) {
    low -= 5;
    high += 5;
  }
  const step = [5, 10, 20, 25, 50, 100, 200].find((s) => (high - low) / s <= 3) || 500;
  return {
    min: Math.max(0, Math.floor(low / step) * step),
    max: Math.ceil(high / step) * step,
    step,
  };
}
