"""Downloads the Poly Haven assets the workspace scene uses. Plain Python 3, no packages.

    python scripts/fetch_polyhaven_assets.py

Everything on Poly Haven is CC0. Files land in blender/polyhaven_cache with a manifest. A
file already there with the right checksum is not downloaded again.
blender_assemble_scene.py makes the site's small copy of the HDRI from here.
"""

import hashlib
import json
import sys
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "blender" / "polyhaven_cache"
MANIFEST = CACHE / "manifest.json"

API = "https://api.polyhaven.com"
HOSTS = {"api.polyhaven.com", "dl.polyhaven.org"}
# Poly Haven asks every client to say what it is.
USER_AGENT = "workspace-scene-fetcher/1.0 (Blender scene build script; cached, a few files per run)"
RESOLUTION = "1k"

# Pinned, so every run builds the same scene. `find` lists alternatives if one disappears.
WANTED = {
    "hdri": {
        "id": "monochrome_studio_02", "type": "hdris", "find": ("studio", "dark ceiling"),
        "why": "Neutral softboxes under a dark ceiling: clean highlights on metal, no colour cast",
    },
    "wood": {
        "id": "smoked_walnut_veneer", "type": "textures", "find": ("wood", "walnut"),
        "why": "Straight, fine walnut grain for the desk tops",
    },
    "plaster": {
        "id": "plastered_wall_04", "type": "textures", "find": ("plaster", "indoor"),
        "why": "Even and matte, in a 3.2 m tile so repeats do not show on walls and floor",
    },
    "fabric": {
        "id": "poly_wool_herringbone", "type": "textures", "find": ("fabric", "wool"),
        "why": "Neutral felt-like weave for the desk mat",
    },
    "lamp": {
        "id": "desk_lamp_arm_01", "type": "models", "find": ("lamp", "desk"),
        "why": "The only modern desk lamp in the library",
    },
    "books": {
        "id": "book_encyclopedia_set_01", "type": "models", "find": ("books",),
        "why": "Plain hardcovers as separate volumes, so the shelf can use four of the twenty",
    },
    "box": {
        "id": "CheeseBox_01", "type": "models", "find": ("containers", "wood"),
        "why": "Small lidded wooden box under 1,000 triangles, for loose components",
    },
    "plant": {
        "id": "potted_plant_04", "type": "models", "find": ("potted plants",),
        "why": "The only compact succulent, 27 cm tall and without dense foliage",
    },
}
# No usable mug or modern wide desk exists there, so blender_assemble_scene.py builds both.
MAPS = {"diffuse": "Diffuse", "roughness": "Rough", "normal": "nor_gl"}


def fetch(url):
    if urllib.parse.urlsplit(url).hostname not in HOSTS or not url.startswith("https://"):
        raise SystemExit(f"Refusing to download from an unexpected address: {url}")
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read()


def query(path):
    return json.loads(fetch(f"{API}/{path}"))


def alternatives(want):
    found = []
    for name, info in query(f"assets?t={want['type']}").items():
        words = {*info.get("tags", []), *info.get("categories", [])}
        if all(any(term in word for word in words) for term in want["find"]):
            found.append((info.get("download_count", 0), name))
    return [name for _, name in sorted(found, reverse=True)[:8]]


def checksum(path):
    return hashlib.md5(path.read_bytes()).hexdigest()


def files_for(want):
    """Relative cache path to the API's description of each file."""
    asset = want["id"]
    try:
        listing = query(f"files/{asset}")
    except urllib.error.HTTPError as error:
        if error.code != 404:
            raise
        raise SystemExit(f"{asset} is gone from Poly Haven. Try one of: {', '.join(alternatives(want))}")
    folder = Path(asset)
    if want["type"] == "hdris":
        return {folder / f"{asset}_{RESOLUTION}.hdr": listing["hdri"][RESOLUTION]["hdr"]}
    if want["type"] == "textures":
        return {folder / f"{asset}_{name}_{RESOLUTION}.jpg": listing[key][RESOLUTION]["jpg"] for name, key in MAPS.items()}
    model = listing["gltf"][RESOLUTION]["gltf"]
    files = {folder / f"{asset}_{RESOLUTION}.gltf": model}
    for relative, info in model.get("include", {}).items():
        path = folder / relative
        if CACHE.resolve() not in (CACHE / path).resolve().parents:
            raise SystemExit(f"{asset} lists a file outside its folder: {relative}")
        files[path] = info
    return files


def store(item):
    relative, info = item
    path = CACHE / relative
    if path.exists() and checksum(path) == info["md5"]:
        return False
    data = fetch(info["url"])
    if hashlib.md5(data).hexdigest() != info["md5"]:
        raise SystemExit(f"{relative} arrived damaged. Run the script again.")
    path.parent.mkdir(parents=True, exist_ok=True)
    partial = path.with_name(f"{path.name}.part")
    partial.write_bytes(data)
    partial.replace(path)
    return True


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    manifest = {"source": "https://polyhaven.com", "license": "CC0 1.0", "resolution": RESOLUTION, "assets": {}}
    for role, want in WANTED.items():
        files = files_for(want)
        with ThreadPoolExecutor(4) as pool:
            new = sum(pool.map(store, files.items()))
        info = query(f"info/{want['id']}")
        manifest["assets"][role] = {
            "id": want["id"],
            "name": info["name"],
            "authors": sorted(info.get("authors", {})),
            "page": f"https://polyhaven.com/a/{want['id']}",
            "license": "CC0 1.0",
            "why": want["why"],
            "dimensions_mm": info.get("dimensions"),
            "files": {
                path.as_posix(): {"url": entry["url"], "bytes": entry["size"], "md5": entry["md5"]}
                for path, entry in files.items()
            },
        }
        size = sum(entry["size"] for entry in files.values()) / 1024
        print(f"{role:<8} {want['id']:<24} {len(files)} files, {size:,.0f} KB, {new} downloaded")

    text = json.dumps(manifest, indent=2, ensure_ascii=False) + "\n"
    if not MANIFEST.exists() or MANIFEST.read_text(encoding="utf-8") != text:
        MANIFEST.write_text(text, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    try:
        main()
    except urllib.error.URLError as error:
        sys.exit(f"Could not reach Poly Haven: {error.reason}")
