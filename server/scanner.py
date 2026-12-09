"""Sift scanner (Phase 1) - written from scratch with Python's `re` module.

No Lex / Flex / ANTLR / PLY.  One regular expression per token class; at every
position all classes are tried and the LONGEST match wins (ties go to the class
listed first).  Identifiers are matched first and checked against the 22
reserved words afterwards.

Return shape (the contract used by the React "Token Factory"):
  {
    "totalTokens": int,
    "tokens":      [{"type", "line", "lexeme", "col"}],
    "symbolTable": [{"name", "firstLine"}],
    "errors":      [{"kind", "line", "lexeme", "message", "col"}]
  }
type  in KEYWORD, IDENTIFIER, NUMBER, TEXT, OPERATOR, DELIMITER
kind  in UNKNOWN_SYMBOL, UNCLOSED_STRING, MALFORMED_NUMBER, LONG_IDENTIFIER
"""
import re

KEYWORDS = {
    "analysis", "end", "load", "from", "with", "let", "keep", "where", "sort",
    "by", "asc", "desc", "show", "plot", "bar", "line", "if", "then",
    "otherwise", "done", "number", "text",
}

MAX_IDENT = 16

# ---- one regular expression per token class -------------------------------
RE_COMMENT = re.compile(r"#[^\n]*")
RE_TEXT = re.compile(r'"[^"\n]*"')
RE_NUMBER = re.compile(r"[0-9]{1,10}(?:\.[0-9]+)?")
RE_IDENT = re.compile(r"[A-Za-z][A-Za-z0-9_]*")
RE_OPERATOR = re.compile(r"==|!=|<=|>=|=|\+|-|\*|/|<|>")
RE_DELIM = re.compile(r"[(),.]")
# error recognisers
RE_BAD_STRING = re.compile(r'"[^"\n]*')                 # opening quote, no closing quote
RE_BAD_NUMBER = re.compile(r"[0-9][A-Za-z0-9_.]*")      # 3.4.5  12abc  12345678901 ...

# order = tie-break priority when two classes match the same length
CLASSES = [
    ("COMMENT", RE_COMMENT),
    ("TEXT", RE_TEXT),
    ("NUMBER", RE_NUMBER),
    ("IDENTIFIER", RE_IDENT),
    ("OPERATOR", RE_OPERATOR),
    ("DELIMITER", RE_DELIM),
]


def scan_source(source: str) -> dict:
    tokens: list = []
    errors: list = []
    symbols: dict = {}

    def add_error(kind, line, col, lexeme, message):
        errors.append({"kind": kind, "line": line, "col": col, "lexeme": lexeme,
                       "message": f"Line {line}: {message}"})

    for line_no, text in enumerate(source.splitlines(), start=1):
        i = 0
        n = len(text)
        while i < n:
            ch = text[i]
            if ch in " \t\r\f\v":
                i += 1
                continue

            # longest match over all token classes
            best_name, best_m = None, None
            for name, rx in CLASSES:
                m = rx.match(text, i)
                if m and (best_m is None or m.end() > best_m.end()):
                    best_name, best_m = name, m

            if best_name == "COMMENT":
                break                                    # skip to end of line

            if best_name == "TEXT":
                tokens.append({"type": "TEXT", "line": line_no, "col": i, "lexeme": best_m.group()})
                i = best_m.end()
                continue

            if best_name == "NUMBER":
                bad = RE_BAD_NUMBER.match(text, i)       # 3.4.5 / 12abc: number glued to more characters
                if bad and bad.end() > best_m.end():
                    add_error("MALFORMED_NUMBER", line_no, i, bad.group(),
                              f'malformed number "{bad.group()}"')
                    i = bad.end()
                    continue
                tokens.append({"type": "NUMBER", "line": line_no, "col": i, "lexeme": best_m.group()})
                i = best_m.end()
                continue

            if best_name == "IDENTIFIER":
                word = best_m.group()
                if len(word) > MAX_IDENT:
                    add_error("LONG_IDENTIFIER", line_no, i, word,
                              f'name "{word}" is {len(word)} characters (max {MAX_IDENT})')
                    i = best_m.end()
                    continue
                low = word.lower()                       # stored in lowercase
                if low in KEYWORDS:                      # keyword check AFTER the identifier match
                    tokens.append({"type": "KEYWORD", "line": line_no, "col": i, "lexeme": low})
                else:
                    tokens.append({"type": "IDENTIFIER", "line": line_no, "col": i, "lexeme": low})
                    symbols.setdefault(low, line_no)
                i = best_m.end()
                continue

            if best_name in ("OPERATOR", "DELIMITER"):
                tokens.append({"type": best_name, "line": line_no, "col": i, "lexeme": best_m.group()})
                i = best_m.end()
                continue

            # ---- nothing matched: lexical error ----
            if ch == '"':
                m = RE_BAD_STRING.match(text, i)
                add_error("UNCLOSED_STRING", line_no, i, m.group(), "text has no closing quote")
                i = m.end()
                continue
            add_error("UNKNOWN_SYMBOL", line_no, i, ch, f'unknown symbol "{ch}"')
            i += 1

    return {
        "totalTokens": len(tokens),
        "tokens": tokens,
        "symbolTable": [{"name": k, "firstLine": v} for k, v in symbols.items()],
        "errors": errors,
    }
