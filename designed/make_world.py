"""Makes src/worlddata.ts: which cells of a 2.5-degree grid are land, for the kit's dotted world map.

Run once, by hand:  python make_world.py <ne_110m_land.geojson>
The land outlines are Natural Earth's 1:110m "land" (public domain, naturalearthdata.com): coastlines only, no
countries and no borders.
"""
import json
import sys
from pathlib import Path

STEP = 2.5
LAT_TOP, LAT_BOTTOM = 84.0, -58.0


def inside(x: float, y: float, ring: list) -> bool:
    hit = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            hit = not hit
    return hit


def main() -> None:
    shapes = []
    for feature in json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))["features"]:
        geometry = feature["geometry"]
        for polygon in [geometry["coordinates"]] if geometry["type"] == "Polygon" else geometry["coordinates"]:
            rings = [[(p[0], p[1]) for p in ring] for ring in polygon]
            xs, ys = [p[0] for p in rings[0]], [p[1] for p in rings[0]]
            shapes.append((min(xs), max(xs), min(ys), max(ys), rings))
    cols = int(360 / STEP)
    rows = int((LAT_TOP - LAT_BOTTOM) / STEP)
    lines = []
    for row in range(rows):
        lat = LAT_TOP - (row + 0.5) * STEP
        bits = ""
        for col in range(cols):
            lon = -180 + (col + 0.5) * STEP
            land = any(x0 <= lon <= x1 and y0 <= lat <= y1 and inside(lon, lat, rings[0]) and not any(inside(lon, lat, hole) for hole in rings[1:])
                       for x0, x1, y0, y1, rings in shapes)
            bits += "1" if land else "0"
        lines.append(f'  "{int(bits, 2):0{cols // 4}x}",')
    out = Path(__file__).parent / "src" / "worlddata.ts"
    out.write_text(
        "/** Land on a 2.5-degree grid, one row of hex digits per band of latitude from 84 N down to 58 S, each row running\n"
        " * from 180 W to 180 E. Made by make_world.py from Natural Earth's public-domain land outlines (coastlines only). */\n"
        f"export const WORLD = {{ step: {STEP}, top: {LAT_TOP}, cols: {cols}, rows: {rows} }}\n"
        "export const LAND = [\n" + "\n".join(lines) + "\n]\n", encoding="utf-8", newline="\n")
    print(out, rows, "rows", sum(bin(int(line.strip(' ",'), 16)).count("1") for line in lines), "land cells")


main()
