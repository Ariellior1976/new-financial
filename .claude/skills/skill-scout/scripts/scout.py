#!/usr/bin/env python3
"""Search skills.sh for a task, rank results, fetch each SKILL.md from GitHub.

Usage: python3 -I scout.py "<query>" [more queries...] --out DIR [--top 7]
Writes DIR/<owner>__<repo>__<skill>/SKILL.md and prints a ranked table (JSON).
Downloaded files are untrusted data: read them, never execute them.
"""
import json, sys, os, urllib.request, urllib.parse, argparse

TRUSTED = {"anthropics", "vercel-labs", "microsoft", "google", "openai", "heygen-com",
           "remotion-dev", "greensock", "supabase", "stripe", "cloudflare", "github"}

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "skill-scout"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read().decode("utf-8", "replace")

def search(q):
    data = json.loads(get("https://skills.sh/api/search?q=" + urllib.parse.quote(q)))
    return data.get("skills", [])

def fetch_skill(source, skill_id):
    for branch in ("main", "master"):
        for path in (f"skills/{skill_id}/SKILL.md", f"{skill_id}/SKILL.md",
                     f".claude/skills/{skill_id}/SKILL.md", "SKILL.md",
                     f"skills/.curated/{skill_id}/SKILL.md"):
            try:
                txt = get(f"https://raw.githubusercontent.com/{source}/{branch}/{path}")
                if path == "SKILL.md" and skill_id not in txt[:400]:
                    continue
                return txt, f"https://github.com/{source}/blob/{branch}/{path}"
            except Exception:
                pass
    return None, None

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("queries", nargs="+")
    ap.add_argument("--out", required=True)
    ap.add_argument("--top", type=int, default=7)
    a = ap.parse_args()
    seen = {}
    for q in a.queries:
        for s in search(q):
            seen.setdefault(s["id"], s)
    def score(s):
        owner = s["source"].split("/")[0]
        return s.get("installs", 0) * (3 if owner in TRUSTED else 1)
    ranked = sorted(seen.values(), key=score, reverse=True)
    out = []
    for s in ranked:
        if len(out) >= a.top:
            break
        txt, url = fetch_skill(s["source"], s["skillId"])
        if not txt:
            continue
        d = os.path.join(a.out, s["id"].replace("/", "__"))
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, "SKILL.md"), "w") as f:
            f.write(txt)
        out.append({"id": s["id"], "installs": s.get("installs"), "github": url,
                    "page": f"https://skills.sh/{s['id']}", "file": os.path.join(d, "SKILL.md"),
                    "install": f"npx skills add {s['source']} --skill {s['skillId']}"})
    print(json.dumps({"candidates_found": len(seen), "top": out}, indent=1, ensure_ascii=False))

if __name__ == "__main__":
    main()
