#!/usr/bin/env python3
"""Build snapshot/ from an offline copy of the Scout Wiki.

The app reads the Scout Wiki live. When the wiki can't be reached (it is
down, or its security check turns the app away), the app falls back to this
snapshot: only the badge and advancement pages the app shows, with pictures
shrunk to phone size.

The offline copy is made by scoutwiki_download.py (one folder up from the
repo). Usage:

    python3 tools/build_snapshot.py ../scoutwiki

Writes:
    snapshot/index.json        categories, page files, badge pictures
    snapshot/p/<n>.json        one page each: {"title", "html"}
    snapshot/img/<name>        pictures, at most 480 px wide (thumbnails 160 px)

Badge content and pictures are (c) SCOUTS South Africa.
"""

import hashlib
import json
import re
import shutil
import sys
import time
from pathlib import Path
from urllib.parse import unquote

from bs4 import BeautifulSoup
from PIL import Image

WIKI = "https://scoutwiki.scouts.org.za"
REPO = Path(__file__).resolve().parent.parent
OUT = REPO / "snapshot"
PAGE_W = 480
THUMB_W = 160

# Same rules as js/wiki.js pickImage(), so badge pictures match the live app.
NOT_BADGE = re.compile(r"copyright|safefromharm|ambox|wiki[-_ ]?logo|question|warning|stub|edit|icon|arrow|pdf|flag[-_ ]of", re.I)
IMAGE = re.compile(r"\.(png|jpe?g|gif|svg|webp)$", re.I)


def pick_image(title, files):
    words = [w for w in re.split(r"\s+", re.sub(
        r"badge|award|scout|interest|scoutcraft|cub|meerkat|rover|challenge|-", " ", title.lower())) if len(w) > 2]
    best, best_score = None, -1
    for f in files:
        if NOT_BADGE.search(f) or not IMAGE.search(f):
            continue
        name = re.sub(r"[_-]", " ", f.lower())
        score = sum(2 for w in words if w in name)
        if re.search(r"badge|award|emblem|bar|star|wolf", name):
            score += 1
        if score > best_score:
            best, best_score = f, score
    return best


def sections():
    """Categories and advancement pages the app uses, read from js/sections.js."""
    src = (REPO / "js" / "sections.js").read_text()
    cats = re.findall(r"category:\s*'([^']+)'", src)
    adv = []
    for block in re.findall(r"advancement:\s*\[(.*?)\]", src, re.S):
        adv += re.findall(r"'([^']+)'", block)
    return cats, adv


def main(wiki_dir):
    wiki_dir = Path(wiki_dir)
    files = json.loads((wiki_dir / "pages.json").read_text())  # title (and redirects) -> file
    canonical = {}  # file -> real page title
    for title, f in files.items():
        if Path(f).stem == re.sub(r"[^\w\-.()]+", "_", title.replace(" ", "_")).strip("_")[:150]:
            canonical.setdefault(f, title)
    for title, f in files.items():
        canonical.setdefault(f, title)

    if OUT.exists():
        shutil.rmtree(OUT)
    (OUT / "p").mkdir(parents=True)
    (OUT / "img").mkdir()

    def soup_of(title):
        f = files.get(title)
        if not f or not (wiki_dir / "pages" / f).exists():
            return None
        return BeautifulSoup((wiki_dir / "pages" / f).read_text(encoding="utf-8"), "html.parser")

    cats, adv = sections()
    categories = {}
    wanted = list(adv)
    for cat in cats:
        s = soup_of("Category:" + cat)
        members = []
        if s:
            for a in s.select("ul.members a[href]"):
                t = canonical.get(a["href"])
                if t and not t.startswith("Category:"):
                    members.append(t)
        categories[cat] = members
        wanted += members
        print(f"{cat}: {len(members)} pages")

    images = {}  # local image name -> snapshot path

    def shrink(name, width):
        key = (name, width)
        if key in images:
            return images[key]
        src = wiki_dir / "images" / name
        if not src.exists():
            return None
        h = hashlib.sha1(f"{name}:{width}".encode()).hexdigest()[:12]
        ext = src.suffix.lower()
        if ext in (".svg", ".gif"):
            if src.stat().st_size > 400_000:
                return None
            out = f"img/{h}{ext}"
            shutil.copyfile(src, OUT / out)
        else:
            try:
                im = Image.open(src)
                im.load()
            except Exception:
                return None
            if im.width > width:
                im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
            if im.mode in ("RGBA", "LA", "P"):
                out = f"img/{h}.png"
                im.save(OUT / out, optimize=True)
            else:
                out = f"img/{h}.jpg"
                im.convert("RGB").save(OUT / out, quality=78, optimize=True)
        images[key] = out
        return out

    pages, thumbs, redirects = {}, {}, {}
    done = {}
    for title in dict.fromkeys(wanted):
        f = files.get(title)
        if not f:
            print("  missing from offline copy:", title)
            continue
        real = canonical.get(f, title)
        if real != title:
            redirects[title] = real
        if f in done:
            continue
        s = soup_of(title)
        body = s.select_one(".mw-parser-output") if s else None
        if not body:
            print("  no content:", title)
            continue
        local_imgs = []
        for img in body.find_all("img"):
            src = img.get("src", "")
            if src.startswith("../images/"):
                name = unquote(src[len("../images/"):])
                local_imgs.append(name)
                out = shrink(name, PAGE_W)
                if out:
                    img["src"] = "snapshot/" + out
                    for attr in ("width", "height"):
                        img.attrs.pop(attr, None)
                else:
                    img.decompose()
        for a in body.find_all(["a", "area"], href=True):
            href = a["href"]
            if href.startswith("../images/"):
                a["href"] = f"{WIKI}/wiki/Special:FilePath/{href[len('../images/'):]}"
            elif href.startswith("snapshot/"):
                pass
            elif not re.match(r"^(https?:|#|mailto:)", href):
                page_file, _, frag = href.partition("#")
                t = canonical.get(page_file)
                a["href"] = ("/wiki/" + t.replace(" ", "_") if t else WIKI) + ("#" + frag if frag else "")
        n = f"p/{len(done)}.json"
        (OUT / n).write_text(json.dumps({"title": real, "html": str(body)}, ensure_ascii=False), encoding="utf-8")
        done[f] = n
        pages[real] = n
        pick = pick_image(real, local_imgs)
        if pick:
            t = shrink(pick, THUMB_W)
            if t:
                thumbs[real] = "snapshot/" + t

    index = {
        # the date of the offline copy, not of this build
        "built": time.strftime("%Y-%m-%d", time.localtime(max(p.stat().st_mtime for p in (wiki_dir / "pages").iterdir()))),
        "source": WIKI,
        "copyright": "Badge requirements and pictures (c) SCOUTS South Africa",
        "categories": categories,
        "redirects": redirects,
        "pages": pages,
        "thumbs": thumbs,
    }
    (OUT / "index.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size = sum(p.stat().st_size for p in OUT.rglob("*") if p.is_file())
    print(f"{len(pages)} pages, {len(thumbs)} badge pictures, {len(images)} images, {size / 1e6:.1f} MB")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else REPO.parent / "scoutwiki")
