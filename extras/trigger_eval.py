"""Windows-friendly stand-in for skill-creator's run_eval.py (which needs select() on pipes).

Same method: put the description in a temporary command file, run `claude -p <query>`, and see whether the
first tool the model reaches for is that skill. Usage:
  python trigger_eval.py <eval-set.json> <SKILL.md> <project-root> <out.json> [runs] [workers] [model]
"""
import json, os, re, subprocess, sys, threading, uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

eval_path, skill_md, root, out = sys.argv[1:5]
RUNS = int(sys.argv[5]) if len(sys.argv) > 5 else 2
WORKERS = int(sys.argv[6]) if len(sys.argv) > 6 else 4
MODEL = sys.argv[7] if len(sys.argv) > 7 else None
TIMEOUT = 120

text = Path(skill_md).read_text(encoding="utf-8")
front = text.split("---", 2)[1]
NAME = re.search(r"^name:\s*(.+)$", front, re.M).group(1).strip()
DESC = re.search(r"^description:\s*(.+)$", front, re.M).group(1).strip()
commands = Path(root) / ".claude" / "commands"
commands.mkdir(parents=True, exist_ok=True)
import shutil
CLAUDE = shutil.which("claude") or "claude"


def once(query: str) -> bool | None:
    clean = f"{NAME}-skill-{uuid.uuid4().hex[:8]}"
    f = commands / f"{clean}.md"
    f.write_text(f"---\ndescription: |\n  {DESC}\n---\n\n# {NAME}\n\nThis skill handles: {DESC}\n", encoding="utf-8")
    cmd = [CLAUDE, "-p", query, "--output-format", "stream-json", "--verbose", "--setting-sources", "project", "--strict-mcp-config"]
    if MODEL:
        cmd += ["--model", MODEL]
    env = {k: v for k, v in os.environ.items() if k != "CLAUDECODE"}
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, cwd=root, env=env, encoding="utf-8", errors="replace")
    timer = threading.Timer(TIMEOUT, p.kill)
    timer.start()
    verdict = None  # None: no answer (timeout or error)
    try:
        for line in p.stdout:
            try:
                ev = json.loads(line)
            except json.JSONDecodeError:
                continue
            if ev.get("type") == "assistant":
                for item in ev.get("message", {}).get("content", []):
                    if item.get("type") != "tool_use":
                        continue
                    blob = json.dumps(item.get("input", {}))
                    # Parallel runs see each other's temp command files (same description), so match the prefix.
                    verdict = f"{NAME}-skill-" in blob and item.get("name") in ("Skill", "Read")
                    return verdict
            elif ev.get("type") == "result":
                verdict = False
                return verdict
    finally:
        timer.cancel()
        if p.poll() is None:
            p.kill()
        f.unlink(missing_ok=True)
    return verdict


items = json.loads(Path(eval_path).read_text(encoding="utf-8"))
jobs = [(i, q) for i, q in enumerate(items) for _ in range(RUNS)]
with ThreadPoolExecutor(WORKERS) as ex:
    answers = list(ex.map(lambda j: (j[0], once(j[1]["query"])), jobs))

rows, ok = [], 0
for i, q in enumerate(items):
    got = [a for k, a in answers if k == i]
    valid = [a for a in got if a is not None]
    rate = sum(valid) / len(valid) if valid else None
    passed = rate is not None and (rate >= 0.5) == q["should_trigger"]
    ok += passed
    rows.append({"query": q["query"], "should_trigger": q["should_trigger"], "trigger_rate": rate, "runs": len(got), "no_answer": len(got) - len(valid), "pass": passed})
    print(("PASS" if passed else "FAIL"), "want" if q["should_trigger"] else "skip", rate, q["query"][:70])
Path(out).write_text(json.dumps({"description": DESC, "passed": ok, "total": len(items), "results": rows}, indent=1), encoding="utf-8")
print(f"{ok}/{len(items)}")
