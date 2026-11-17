"""Makes src/atlasdata.ts: the outline of every country, for the kit's Atlas (a map with countries and borders).

Run once, by hand:  python make_atlas.py <ne_10m_admin_0_countries_ind.geojson>

The outlines are Natural Earth's 1:10m countries in the edition drawn from India's point of view (public domain,
naturalearthdata.com; file ne_10m_admin_0_countries_ind): India is shown with the whole of Jammu and Kashmir and
Ladakh, as maps published in India must. Do not swap in the default edition.

Each outline is thinned to what a video frame can show and written as an SVG path in map units: x is the longitude,
y is minus the Mercator latitude in degrees, so the Atlas only has to scale and shift it.
"""
import json
import math
import sys
from pathlib import Path

FINE = {"IND", "PAK", "LKA", "BGD", "NPL", "BTN", "IRN", "IRQ", "SAU", "ARE", "OMN", "KWT", "QAT", "YEM", "GUY", "SUR",
        "VEN", "BRA", "AGO", "RUS", "USA", "EGY", "TUR"}
FINE_STEP, COARSE_STEP = 0.04, 0.12     # degrees a point may stray from the true outline
SMALLEST = 0.25                         # islands whose box is under this many square degrees are left out
SKIP = {"ATA"}


def mercator(lat: float) -> float:
    lat = max(-80.0, min(84.0, lat))
    return math.degrees(math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)))


def thin(points: list, step: float) -> list:
    """Douglas-Peucker: the fewest points that stay within `step` of the line."""
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        a, b = stack.pop()
        if b - a < 2:
            continue
        (x1, y1), (x2, y2) = points[a], points[b]
        dx, dy = x2 - x1, y2 - y1
        length = math.hypot(dx, dy) or 1e-12
        far, at = 0.0, None
        for i in range(a + 1, b):
            x, y = points[i]
            d = abs(dy * (x - x1) - dx * (y - y1)) / length if length > 1e-9 else math.hypot(x - x1, y - y1)
            if d > far:
                far, at = d, i
        if at is not None and far > step:
            keep[at] = True
            stack += [(a, at), (at, b)]
    return [p for p, k in zip(points, keep) if k]


def main() -> None:
    features = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))["features"]
    paths, names, points = {}, {}, 0
    for feature in features:
        code = feature["properties"]["ADM0_A3"]
        if code in SKIP:
            continue
        geometry = feature["geometry"]
        polygons = [geometry["coordinates"]] if geometry["type"] == "Polygon" else geometry["coordinates"]
        step = FINE_STEP if code in FINE else COARSE_STEP
        boxes = [(max(p[0] for p in poly[0]) - min(p[0] for p in poly[0])) * (max(p[1] for p in poly[0]) - min(p[1] for p in poly[0]))
                 for poly in polygons]
        parts = []
        for poly, box in zip(polygons, boxes):
            if box < SMALLEST and box < max(boxes):
                continue
            ring = poly[0]
            half = len(ring) // 2  # a closed ring has no two ends to hold: thin its two halves
            thinned = thin(ring[:half + 1], step)[:-1] + thin(ring[half:], step)[:-1]
            if len(thinned) < 4:
                continue
            points += len(thinned)
            parts.append("M" + "L".join(f"{x:.2f},{-mercator(y):.2f}" for x, y in thinned) + "Z")
        if parts:
            paths[code] = "".join(parts)
            names[code] = feature["properties"]["NAME"]
    out = Path(__file__).parent / "src" / "atlasdata.ts"
    lines = ["// Made by make_atlas.py from Natural Earth's 1:10m countries, India's point of view (public domain). Do not edit.",
             "// Each country's outline as an SVG path: x is the longitude, y is minus the Mercator latitude in degrees.",
             "export const COUNTRIES: Record<string, string> = {"]
    lines += [f'  {code}: "{paths[code]}",' for code in sorted(paths)]
    lines += ["}", "", "export const COUNTRY_NAMES: Record<string, string> = {"]
    lines += [f"  {code}: {json.dumps(names[code], ensure_ascii=False)}," for code in sorted(names)]
    lines += ["}", ""]
    out.write_text("\n".join(lines), encoding="utf-8", newline="\n")
    print(f"{len(paths)} countries, {points} points, {out.stat().st_size // 1024} KB")


main()
