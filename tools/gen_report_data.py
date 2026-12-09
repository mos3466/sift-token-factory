"""Writes docs/*.md|csv with FIRST/FOLLOW, the expression-only LR(0) automaton and the full SLR(1) table.
Reference output computed by the team's own parser.py (use it to CHECK the hand-built versions)."""
import csv, pathlib, sys
ROOT = pathlib.Path(__file__).parent.parent
sys.path.insert(0, str(ROOT / "server"))
import parser as P

out = ROOT / "docs"; out.mkdir(exist_ok=True)
T = P.TABLES
fmt = lambda s: "{ " + ", ".join(sorted(s, key=lambda x: (x == P.EPS, x))) + " }"

# ---- FIRST / FOLLOW
L = ["| Non-terminal | FIRST | FOLLOW |", "|---|---|---|"]
for nt in P.NONTERMINALS:
    L.append(f"| {nt} | {fmt(T['first'][nt])} | {fmt(T['follow'][nt])} |")
(out / "first_follow.md").write_text("\n".join(L) + "\n")

# ---- full table CSV
terms = P.TERMINALS + [P.END]; nts = P.NONTERMINALS[1:]
with open(out / "slr_table.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(["state"] + terms + nts)
    for s in range(len(T["states"])):
        row = []
        for t in terms:
            a = P.ACTION[s].get(t); row.append("" if not a else ("acc" if a[0] == "acc" else f"{a[0]}{a[1]}"))
        w.writerow([s] + row + [P.GOTO[s].get(n, "") for n in nts])

# ---- expression-only automaton (productions 23-31 and 34, S' -> expr)
full = (P.GRAMMAR, P.NONTERMINALS, P.TERMINALS)
sub = [("S'", ["expr"])] + [P.GRAMMAR[i] for i in list(range(23, 32)) + [34]]
P.GRAMMAR = sub; P.NONTERMINALS = ["S'", "expr", "term", "factor"]
P.TERMINALS = ["+", "-", "*", "/", "NUMLIT", "STRLIT", "ID", "(", ")"]
st, tr = P.build_automaton()
def item(p, d):
    l, r = P.GRAMMAR[p]; r = list(r); r.insert(d, "•"); return f"{l} → {' '.join(r)}"
M = [f"Expression automaton: {len(st)} LR(0) states\n"]
for i, s in enumerate(st):
    M.append(f"**I{i}**\n")
    for p, d in sorted(s): M.append(f"- {item(p, d)}")
    M.append("\nGOTO: " + (", ".join(f"{sym}→I{to}" for (a, sym), to in sorted(tr.items()) if a == i) or "—") + "\n")
(out / "expression_automaton.md").write_text("\n".join(M))
P.GRAMMAR, P.NONTERMINALS, P.TERMINALS = full
print("expression states:", len(st))
