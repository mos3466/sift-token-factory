import json
import keyword


def _sym(node):
    return str(node.get("symbol", "")).upper() if isinstance(node, dict) else ""


def _kids(node):
    return node.get("children", []) if isinstance(node, dict) else []


def _terms(node):
    if not isinstance(node, dict):
        return []
    if "lexeme" in node:
        return [node]
    return [term for child in _kids(node) for term in _terms(child)]


def _lex(node):
    return str(node.get("lexeme", "")) if isinstance(node, dict) else ""


def _name(value):
    return f"{value}_sift" if keyword.iskeyword(value) else value


def _string_literal(value):
    try:
        decoded = json.loads(value)
    except json.JSONDecodeError:
        decoded = value
    return json.dumps(decoded, ensure_ascii=False)


def _child(node, symbol):
    return next((child for child in _kids(node) if _sym(child).lower() == symbol.lower()), None)


def _statements(node):
    if not isinstance(node, dict) or _sym(node).lower() != "stmts":
        return []
    result = []
    for child in _kids(node):
        if _sym(child).lower() == "stmts":
            result.extend(_statements(child))
        elif _sym(child).lower() == "stmt":
            result.append(child)
    return result


def _render(node, table_context=None, inferred_types=None):
    inferred_types = inferred_types or {}
    if not isinstance(node, dict):
        return ""
    symbol = _sym(node)
    kids = _kids(node)

    if symbol in {"EXPR", "TERM"}:
        if len(kids) == 3 and _lex(kids[1]) in {"+", "-", "*", "/"}:
            left = _render(kids[0], table_context, inferred_types)
            right = _render(kids[2], table_context, inferred_types)
            operator = _lex(kids[1])
            if operator == "+" and inferred_types.get(id(node)) == "text":
                if inferred_types.get(id(kids[0])) != "text":
                    left = f"str({left})"
                if inferred_types.get(id(kids[2])) != "text":
                    right = f"str({right})"
            return f"({left} {operator} {right})"
        return _render(kids[0], table_context, inferred_types) if kids else ""

    if symbol == "COND":
        expressions = [child for child in kids if _sym(child).lower() == "expr"]
        operator = next((_lex(child) for child in kids if _sym(child) == "RELOP"), "==")
        if len(expressions) == 2:
            return (
                f"({_render(expressions[0], table_context, inferred_types)} {operator} "
                f"{_render(expressions[1], table_context, inferred_types)})"
            )
        return "False"

    if symbol == "FACTOR":
        direct = [child for child in kids if "lexeme" in child]
        ids = [child for child in direct if _sym(child) == "ID"]
        number = next((child for child in direct if _sym(child) == "NUMLIT"), None)
        text = next((child for child in direct if _sym(child) == "STRLIT"), None)
        if number:
            return _lex(number)
        if text:
            return _string_literal(_lex(text))
        if len(ids) >= 2:
            function = _lex(ids[0]).lower()
            table = _name(_lex(ids[1]))
            if len(ids) == 2:
                return f"len({table})"
            column = json.dumps(_lex(ids[2]))
            method = {"count": "count", "mean": "mean", "sum": "sum", "max": "max"}[function]
            return f"{table}[{column}].{method}()"
        if ids:
            name = _lex(ids[0])
            if table_context:
                return f"{_name(table_context)}[{json.dumps(name)}]"
            return _name(name)
        expression = _child(node, "expr")
        if expression:
            return f"({_render(expression, table_context, inferred_types)})"
        return _render(kids[0], table_context, inferred_types) if kids else ""

    if "lexeme" in node:
        if symbol == "STRLIT":
            return _string_literal(_lex(node))
        if symbol == "ID":
            name = _lex(node)
            if table_context:
                return f"{_name(table_context)}[{json.dumps(name)}]"
            return _name(name)
        return _lex(node)

    return _render(kids[0], table_context, inferred_types) if kids else ""


def generate_python(tree, inferred_types=None):
    inferred_types = inferred_types or {}
    lines = [
        "import pandas as pd",
        "import matplotlib.pyplot as plt",
        "",
        "def show(value):",
        "    print(value)",
        "",
        "def plot(kind, df, y, x):",
        "    df.plot(kind='bar' if kind == 'BAR' else 'line', x=x, y=y)",
        "    plt.tight_layout()",
        "    plt.show()",
        "",
    ]

    def emit(statement, depth=0):
        terms = _terms(statement)
        kinds = [_sym(term) for term in terms]
        values = [_lex(term) for term in terms]
        prefix = "    " * depth
        if not terms:
            return

        if kinds[0] == "LOAD":
            ids = [value for kind, value in zip(kinds, values) if kind == "ID"]
            path = next((_lex(term) for term in terms if _sym(term) == "STRLIT"), None)
            if ids and path is not None:
                lines.append(f"{prefix}{_name(ids[0])} = pd.read_csv({_string_literal(path)})")
            return

        if kinds[0] == "LET":
            variable = next((term for term in terms if _sym(term) == "ID"), None)
            expression = _child(statement, "expr")
            if variable and expression:
                lines.append(
                    f"{prefix}{_name(_lex(variable))} = "
                    f"{_render(expression, inferred_types=inferred_types)}"
                )
            return

        if kinds[0] == "KEEP":
            ids = [term for term in terms if _sym(term) == "ID"]
            condition = _child(statement, "cond")
            if ids and condition:
                table = _name(_lex(ids[0]))
                lines.append(
                    f"{prefix}{table} = {table}["
                    f"{_render(condition, table_context=_lex(ids[0]), inferred_types=inferred_types)}]"
                )
            return

        if kinds[0] == "SORT":
            ids = [term for term in terms if _sym(term) == "ID"]
            descending = any(value.upper() == "DESC" for value in values)
            if len(ids) >= 2:
                table = _name(_lex(ids[0]))
                column = json.dumps(_lex(ids[1]))
                lines.append(
                    f"{prefix}{table} = {table}.sort_values(by={column}, "
                    f"ascending={not descending})"
                )
            return

        if kinds[0] == "PLOT":
            ids = [term for term in terms if _sym(term) == "ID"]
            kind = next((value.upper() for token, value in zip(kinds, values) if token in {"BAR", "LINE"}), "LINE")
            if len(ids) >= 3:
                lines.append(
                    f"{prefix}plot({json.dumps(kind)}, {_name(_lex(ids[0]))}, "
                    f"{json.dumps(_lex(ids[1]))}, {json.dumps(_lex(ids[2]))})"
                )
            return

        if kinds[0] == "SHOW":
            expression = _child(statement, "expr")
            if expression:
                lines.append(f"{prefix}show({_render(expression, inferred_types=inferred_types)})")
            return

        if kinds[0] == "IF":
            condition = _child(statement, "cond")
            branches = [child for child in _kids(statement) if _sym(child).lower() == "stmts"]
            if condition and branches:
                rendered = _render(condition, inferred_types=inferred_types)
                lines.append(f"{prefix}if {rendered}:")
                body = _statements(branches[0])
                if body:
                    for child in body:
                        emit(child, depth + 1)
                else:
                    lines.append(f"{prefix}    pass")
                if len(branches) > 1:
                    lines.append(f"{prefix}else:")
                    otherwise = _statements(branches[1])
                    if otherwise:
                        for child in otherwise:
                            emit(child, depth + 1)
                    else:
                        lines.append(f"{prefix}    pass")
            return

        if kinds[0] == "ID" and len(kinds) > 2 and kinds[1] == "ASSIGN":
            expression = _child(statement, "expr")
            if expression:
                lines.append(
                    f"{prefix}{_name(values[0])} = "
                    f"{_render(expression, inferred_types=inferred_types)}"
                )
            return

        raise ValueError(f"Cannot generate Python for statement beginning with {values[0]!r}.")

    for statement in _statements(_child(tree, "stmts")):
        emit(statement)
    return "\n".join(lines) + "\n"
