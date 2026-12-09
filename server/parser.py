"""Sift parser (Phase 2) - SLR(1), written from scratch.

No Yacc / Bison / ANTLR / PLY / Lark.  This file contains

  1. the course grammar (35 numbered productions, augmented with S' -> program)
  2. FIRST / FOLLOW sets
  3. LR(0) item sets + GOTO  (canonical collection)
  4. the SLR(1) ACTION / GOTO table (with conflict detection)
  5. the table-driven shift-reduce driver: trace, parse tree, first syntax error

It consumes the dict returned by scanner.scan_source (Phase 1 tokens).
"""
from scanner import scan_source

EPS = "ε"
END = "$"

# --------------------------------------------------------------------------
# 1. The grammar (numbered exactly as in the course sheet, section 4.1)
# --------------------------------------------------------------------------
GRAMMAR = [
    ("S'", ["program"]),                                              # 0
    ("program", ["ANALYSIS", "ID", "stmts", "END"]),                  # 1
    ("stmts", ["stmts", "stmt"]),                                     # 2
    ("stmts", []),                                                    # 3
    ("stmt", ["LOAD", "ID", "FROM", "STRLIT", "WITH", "(", "cols", ")"]),  # 4
    ("stmt", ["LET", "ID", "ASSIGN", "expr"]),                        # 5
    ("stmt", ["ID", "ASSIGN", "expr"]),                               # 6
    ("stmt", ["KEEP", "ID", "WHERE", "cond"]),                        # 7
    ("stmt", ["SORT", "ID", "BY", "ID", "order"]),                    # 8
    ("stmt", ["SHOW", "expr"]),                                       # 9
    ("stmt", ["PLOT", "kind", "ID", "ID", "BY", "ID"]),               # 10
    ("stmt", ["IF", "cond", "THEN", "stmts", "DONE"]),                # 11
    ("stmt", ["IF", "cond", "THEN", "stmts", "OTHERWISE", "stmts", "DONE"]),  # 12
    ("cols", ["cols", ",", "col"]),                                   # 13
    ("cols", ["col"]),                                                # 14
    ("col", ["ID", "type"]),                                          # 15
    ("type", ["NUMBER_T"]),                                           # 16
    ("type", ["TEXT_T"]),                                             # 17
    ("order", ["ASC"]),                                               # 18
    ("order", ["DESC"]),                                              # 19
    ("kind", ["BAR"]),                                                # 20
    ("kind", ["LINE"]),                                               # 21
    ("cond", ["expr", "RELOP", "expr"]),                              # 22
    ("expr", ["expr", "+", "term"]),                                  # 23
    ("expr", ["expr", "-", "term"]),                                  # 24
    ("expr", ["term"]),                                               # 25
    ("term", ["term", "*", "factor"]),                                # 26
    ("term", ["term", "/", "factor"]),                                # 27
    ("term", ["factor"]),                                             # 28
    ("factor", ["NUMLIT"]),                                           # 29
    ("factor", ["STRLIT"]),                                           # 30
    ("factor", ["ID"]),                                               # 31
    ("factor", ["ID", "(", "ID", ".", "ID", ")"]),                    # 32
    ("factor", ["ID", "(", "ID", ")"]),                               # 33
    ("factor", ["(", "expr", ")"]),                                   # 34
]

NONTERMINALS = []
for _l, _ in GRAMMAR:
    if _l not in NONTERMINALS:
        NONTERMINALS.append(_l)
TERMINALS = []
for _, _r in GRAMMAR:
    for _s in _r:
        if _s not in NONTERMINALS and _s not in TERMINALS:
            TERMINALS.append(_s)


def prod_str(i: int) -> str:
    l, r = GRAMMAR[i]
    return f"{l} → {' '.join(r) if r else EPS}"


# --------------------------------------------------------------------------
# 2. FIRST / FOLLOW
# --------------------------------------------------------------------------
def compute_first():
    first = {nt: set() for nt in NONTERMINALS}
    changed = True
    while changed:
        changed = False
        for l, r in GRAMMAR:
            before = len(first[l])
            nullable_prefix = True
            for s in r:
                if s in TERMINALS:
                    first[l].add(s)
                    nullable_prefix = False
                    break
                first[l] |= first[s] - {EPS}
                if EPS not in first[s]:
                    nullable_prefix = False
                    break
            if nullable_prefix:
                first[l].add(EPS)
            if len(first[l]) != before:
                changed = True
    return first


def first_of_seq(seq, first):
    out = set()
    for s in seq:
        if s in TERMINALS:
            out.add(s)
            return out
        out |= first[s] - {EPS}
        if EPS not in first[s]:
            return out
    out.add(EPS)
    return out


def compute_follow(first):
    follow = {nt: set() for nt in NONTERMINALS}
    follow["S'"].add(END)
    changed = True
    while changed:
        changed = False
        for l, r in GRAMMAR:
            for i, s in enumerate(r):
                if s not in NONTERMINALS:
                    continue
                before = len(follow[s])
                f = first_of_seq(r[i + 1:], first)
                follow[s] |= f - {EPS}
                if EPS in f:
                    follow[s] |= follow[l]
                if len(follow[s]) != before:
                    changed = True
    return follow


# --------------------------------------------------------------------------
# 3. LR(0) items and GOTO
# --------------------------------------------------------------------------
def closure(items):
    items = set(items)
    work = list(items)
    while work:
        p, dot = work.pop()
        r = GRAMMAR[p][1]
        if dot < len(r) and r[dot] in NONTERMINALS:
            for q, (l, _) in enumerate(GRAMMAR):
                if l == r[dot] and (q, 0) not in items:
                    items.add((q, 0))
                    work.append((q, 0))
    return frozenset(items)


def goto(items, sym):
    moved = {(p, d + 1) for p, d in items
             if d < len(GRAMMAR[p][1]) and GRAMMAR[p][1][d] == sym}
    return closure(moved) if moved else frozenset()


def build_automaton(start_prods=None):
    """Canonical LR(0) collection. Returns (states, transitions)."""
    start = closure({(0, 0)})
    states = [start]
    index = {start: 0}
    trans = {}
    symbols = NONTERMINALS[1:] + TERMINALS
    i = 0
    while i < len(states):
        for s in symbols:
            g = goto(states[i], s)
            if not g:
                continue
            if g not in index:
                index[g] = len(states)
                states.append(g)
            trans[(i, s)] = index[g]
        i += 1
    return states, trans


# --------------------------------------------------------------------------
# 4. SLR(1) table
# --------------------------------------------------------------------------
def build_tables():
    first = compute_first()
    follow = compute_follow(first)
    states, trans = build_automaton()
    action = [dict() for _ in states]
    goto_t = [dict() for _ in states]
    conflicts = []

    def put(st, t, act):
        old = action[st].get(t)
        if old is not None and old != act:
            conflicts.append((st, t, old, act))
            return
        action[st][t] = act

    for (st, sym), to in trans.items():
        if sym in TERMINALS:
            put(st, sym, ("s", to))
        else:
            goto_t[st][sym] = to
    for st, items in enumerate(states):
        for p, dot in items:
            l, r = GRAMMAR[p]
            if dot == len(r):
                if p == 0:
                    put(st, END, ("acc",))
                else:
                    for t in follow[l]:
                        put(st, t, ("r", p))
    return {"first": first, "follow": follow, "states": states, "trans": trans,
            "action": action, "goto": goto_t, "conflicts": conflicts}


TABLES = build_tables()
ACTION = TABLES["action"]
GOTO = TABLES["goto"]


def table_stats():
    return {"productions": len(GRAMMAR), "states": len(TABLES["states"]),
            "conflicts": len(TABLES["conflicts"])}


# --------------------------------------------------------------------------
# 5. Token -> terminal mapping and friendly names
# --------------------------------------------------------------------------
RELOPS = {"==", "!=", "<", ">", "<=", ">="}


def to_terminal(tok: dict) -> str:
    t, lx = tok["type"], tok["lexeme"]
    if t == "KEYWORD":
        return {"number": "NUMBER_T", "text": "TEXT_T"}.get(lx, lx.upper())
    if t == "IDENTIFIER":
        return "ID"
    if t == "NUMBER":
        return "NUMLIT"
    if t == "TEXT":
        return "STRLIT"
    if t == "OPERATOR":
        if lx == "=":
            return "ASSIGN"
        if lx in RELOPS:
            return "RELOP"
        return lx
    return lx                       # delimiters ( ) , .


FRIENDLY = {
    "ID": "a name", "NUMLIT": "a number", "STRLIT": "a text in quotes",
    "ASSIGN": "=", "RELOP": "a comparison (== != < > <= >=)",
    "NUMBER_T": "number", "TEXT_T": "text", END: "end of input",
}


def friendly(term: str) -> str:
    if term in FRIENDLY:
        return FRIENDLY[term]
    return term.lower() if term.isalpha() else term


def join_expected(items):
    if len(items) == 1:
        return items[0]
    return ", ".join(items[:-1]) + " or " + items[-1]


# --------------------------------------------------------------------------
# 6. The shift-reduce driver
# --------------------------------------------------------------------------
def _tree_lines(node, depth=0, out=None):
    out = [] if out is None else out
    label = node["symbol"]
    if "lexeme" in node:
        label += f": {node['lexeme']}"
    out.append("  " * depth + label)
    for c in node.get("children", []):
        _tree_lines(c, depth + 1, out)
    return out


def viable_terminals(states: list) -> list:
    """Terminals that can really come next at an error point.

    An SLR row also lists every FOLLOW terminal of a reduction, so the raw row
    can name tokens that would fail a few reductions later. For each candidate
    we replay only the reductions on a copy of the state stack: it is viable if
    that replay reaches a shift (or accept). Uses the same ACTION/GOTO tables.
    """
    ok = []
    for t in TERMINALS + [END]:
        if t not in ACTION[states[-1]]:
            continue
        st = list(states)
        while True:
            act = ACTION[st[-1]].get(t)
            if act is None:
                break
            if act[0] in ("s", "acc"):
                ok.append(t)
                break
            lhs, rhs = GRAMMAR[act[1]]
            if rhs:
                del st[len(st) - len(rhs):]
            st.append(GOTO[st[-1]][lhs])
    return ok


def parse_tokens(tokens: list) -> dict:
    """Parse a list of scanner tokens. Stops at the FIRST syntax error."""
    seq = [{"term": to_terminal(t), "lexeme": t["lexeme"], "line": t["line"]} for t in tokens]
    last_line = tokens[-1]["line"] if tokens else 1
    seq.append({"term": END, "lexeme": "end of input", "line": last_line})

    stack = [(0, None, None)]                 # (state, symbol, tree node)
    pos = 0
    trace = []
    step = 0

    def stack_str():
        return " ".join([str(stack[0][0])] + [f"{s} {st}" for st, s, _ in stack[1:]])

    def input_str():
        return " ".join(x["term"] for x in seq[pos:])

    while True:
        step += 1
        state = stack[-1][0]
        la = seq[pos]
        act = ACTION[state].get(la["term"])
        row = {"step": step, "stack": stack_str(), "input": input_str()}

        if act is None:                       # ---- syntax error: report and STOP ----
            exp = viable_terminals([x[0] for x in stack])
            exp_names = []
            for t in exp:
                n = friendly(t)
                if n not in exp_names:
                    exp_names.append(n)
            found = la["lexeme"]
            msg = f"Line {la['line']}: I expected {join_expected(exp_names)}, but found {found}."
            row["action"] = "Error"
            trace.append(row)
            return {"status": "syntax_error", "message": msg, "trace": trace, "tree": None,
                    "treeText": "",
                    "error": {"line": la["line"], "found": found, "foundTerminal": la["term"],
                              "expected": exp_names, "message": msg}}

        if act[0] == "s":
            row["action"] = f"Shift {act[1]}"
            trace.append(row)
            node = {"symbol": la["term"]}
            if la["term"] != END:
                node["lexeme"] = la["lexeme"]
                node["line"] = la["line"]
            stack.append((act[1], la["term"], node))
            pos += 1
        elif act[0] == "r":
            p = act[1]
            lhs, rhs = GRAMMAR[p]
            n = len(rhs)
            kids = [x[2] for x in stack[len(stack) - n:]] if n else [{"symbol": EPS}]
            if n:
                del stack[len(stack) - n:]
            to = GOTO[stack[-1][0]][lhs]
            row["action"] = f"Reduce {p}: {prod_str(p)}"
            trace.append(row)
            stack.append((to, lhs, {"symbol": lhs, "children": kids}))
        else:                                  # accept
            row["action"] = "Accept"
            trace.append(row)
            tree = stack[-1][2]                # the `program` node
            return {"status": "ok", "message": "Parsing successful", "trace": trace,
                    "tree": tree, "treeText": "\n".join(_tree_lines(tree)), "error": None}


def parse_source(source: str) -> dict:
    """Scanner -> parser. A program with lexical errors is not parsed."""
    sc = scan_source(source)
    summary = {"totalTokens": sc["totalTokens"], "errors": sc["errors"]}
    if sc["errors"]:
        first = sorted(sc["errors"], key=lambda e: (e["line"], e.get("col", 0)))[0]
        return {"status": "lexical_error",
                "message": "Fix the lexical errors first (see the Scan tab). " + first["message"],
                "trace": [], "tree": None, "treeText": "", "error": None, "scan": summary,
                "stats": table_stats()}
    res = parse_tokens(sc["tokens"])
    res["scan"] = summary
    res["stats"] = table_stats()
    return res
