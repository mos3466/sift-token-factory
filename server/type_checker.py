from dataclasses import asdict, dataclass

from symbol_table import SymbolTable


@dataclass
class Diagnostic:
    message: str
    line: int | None = None
    severity: str = "error"


class TypeChecker:
    def __init__(self):
        self.symbols = SymbolTable()
        self.errors: list[Diagnostic] = []
        self.inferred_types: dict[int, str | None] = {}

    @staticmethod
    def _sym(node):
        return str(node.get("symbol", "")) if isinstance(node, dict) else ""

    @staticmethod
    def _kids(node):
        return node.get("children", []) if isinstance(node, dict) else []

    @classmethod
    def _line(cls, node):
        if isinstance(node, dict):
            if node.get("line") is not None:
                return node["line"]
            for child in cls._kids(node):
                line = cls._line(child)
                if line is not None:
                    return line
        return None

    @classmethod
    def _terms(cls, node):
        if not isinstance(node, dict):
            return []
        if "lexeme" in node:
            return [node]
        return [term for child in cls._kids(node) for term in cls._terms(child)]

    @classmethod
    def _lex(cls, node):
        return str(node.get("lexeme", "")) if isinstance(node, dict) else ""

    def error(self, message, node=None):
        self.errors.append(Diagnostic(message, self._line(node)))

    def run(self, tree):
        self._walk_block(tree)
        symbols = [
            {
                "name": symbol.name,
                "kind": symbol.kind,
                "type": symbol.type,
                "scope": symbol.scope,
                "line": symbol.line,
            }
            for symbol in self.symbols.declarations
        ]
        return {
            "status": "ok" if not self.errors else "semantic_error",
            "errors": [asdict(error) for error in self.errors],
            "symbols": symbols,
        }

    def _statements(self, node):
        if self._sym(node).lower() != "stmts":
            return []
        statements = []
        for child in self._kids(node):
            symbol = self._sym(child).lower()
            if symbol == "stmts":
                statements.extend(self._statements(child))
            elif symbol == "stmt":
                statements.append(child)
        return statements

    def _walk_block(self, node):
        block = node
        if self._sym(block).lower() != "stmts":
            block = next(
                (child for child in self._kids(block) if self._sym(child).lower() == "stmts"),
                None,
            )
        for statement in self._statements(block):
            self._statement(statement)

    def _direct(self, node, symbol):
        return [child for child in self._kids(node) if self._sym(child).upper() == symbol.upper()]

    def _statement(self, node):
        terms = self._terms(node)
        if not terms:
            return
        kinds = [self._sym(term).upper() for term in terms]
        values = [self._lex(term) for term in terms]

        if kinds[0] == "LOAD":
            table_nodes = self._direct(node, "ID")
            columns_nodes = self._direct(node, "cols")
            if not table_nodes:
                return
            table_name = self._lex(table_nodes[0])
            ok, result = self.symbols.declare(table_name, "table", "table", self._line(node))
            if not ok:
                self.error(result, node)
                return
            if columns_nodes:
                for column in self._column_nodes(columns_nodes[0]):
                    ids = self._direct(column, "ID")
                    types = [child for child in self._kids(column) if self._sym(child).lower() == "type"]
                    if not ids or not types:
                        continue
                    type_token = next(iter(self._terms(types[0])), None)
                    if type_token is None:
                        continue
                    column_type = "number" if self._sym(type_token).upper() == "NUMBER_T" else "text"
                    added, result = self.symbols.add_column(
                        table_name, self._lex(ids[0]), column_type, self._line(column)
                    )
                    if not added:
                        self.error(result, column)
            return

        if kinds[0] == "LET":
            ids = self._direct(node, "ID")
            expressions = self._direct(node, "expr")
            if ids and expressions:
                value_type = self._infer(expressions[0])
                if value_type:
                    ok, result = self.symbols.declare(
                        self._lex(ids[0]), "variable", value_type, self._line(node)
                    )
                    if not ok:
                        self.error(result, node)
            return

        if kinds[0] == "KEEP":
            ids = self._direct(node, "ID")
            conditions = self._direct(node, "cond")
            if ids:
                table = self._table(self._lex(ids[0]), node)
                if table and conditions:
                    self._infer_condition(conditions[0], table.name)
            return

        if kinds[0] == "SORT":
            ids = self._direct(node, "ID")
            if len(ids) >= 2:
                table = self._table(self._lex(ids[0]), node)
                if table:
                    self._column(table.name, self._lex(ids[1]), ids[1])
            return

        if kinds[0] == "PLOT":
            ids = self._direct(node, "ID")
            if len(ids) >= 3:
                table = self._table(self._lex(ids[0]), node)
                if table:
                    y_column = self._column(table.name, self._lex(ids[1]), ids[1])
                    self._column(table.name, self._lex(ids[2]), ids[2])
                    if y_column and y_column.type != "number":
                        self.error(f"Plot Y column '{y_column.name}' must be numeric.", ids[1])
            return

        if kinds[0] == "IF":
            conditions = self._direct(node, "cond")
            if conditions:
                self._infer_condition(conditions[0])
            branches = self._direct(node, "stmts")
            for index, branch in enumerate(branches):
                self.symbols.enter_scope("if" if index == 0 else "otherwise")
                self._walk_block(branch)
                self.symbols.exit_scope()
            return

        if kinds[0] == "ID" and len(kinds) > 2 and kinds[1] == "ASSIGN":
            name = values[0]
            old = self.symbols.lookup(name)
            if old is None or old.kind != "variable":
                self.error(f"Variable '{name}' used before declaration.", terms[0])
                return
            expressions = self._direct(node, "expr")
            if expressions:
                value_type = self._infer(expressions[0])
                if value_type and old.type != value_type:
                    self.error(
                        f"Type mismatch for '{name}': expected {old.type}, got {value_type}.", node
                    )
            return

        if kinds[0] == "SHOW":
            expressions = self._direct(node, "expr")
            if expressions:
                self._infer(expressions[0])

    @classmethod
    def _column_nodes(cls, node):
        found = []
        if cls._sym(node).lower() == "col":
            return [node]
        for child in cls._kids(node):
            found.extend(cls._column_nodes(child))
        return found

    def _table(self, name, node):
        table = self.symbols.tables.get(name)
        if table is None:
            self.error(f"Table '{name}' is used before LOAD.", node)
        return table

    def _column(self, table_name, name, node):
        column = self.symbols.lookup_column(table_name, name)
        if column is None:
            self.error(f"Column '{name}' does not exist in '{table_name}'.", node)
        return column

    def _infer_condition(self, node, table_context=None):
        expressions = self._direct(node, "expr")
        if len(expressions) != 2:
            return
        left = self._infer(expressions[0], table_context)
        right = self._infer(expressions[1], table_context)
        if left and right and left != right:
            self.error(f"Cannot compare {left} with {right}.", node)
        elif left and left not in {"number", "text"}:
            self.error(f"Values of type {left} cannot be compared.", node)

    def _infer(self, node, table_context=None):
        if not isinstance(node, dict):
            return None
        symbol = self._sym(node).lower()
        kids = self._kids(node)
        terms = self._terms(node)
        result = None

        if symbol in ("expr", "term") and len(kids) == 3:
            operator = self._lex(kids[1])
            left = self._infer(kids[0], table_context)
            right = self._infer(kids[2], table_context)
            if left and right:
                if operator == "+":
                    if left not in {"number", "text"} or right not in {"number", "text"}:
                        self.error("Operator + requires numeric or text values.", node)
                    else:
                        result = "text" if "text" in (left, right) else "number"
                elif operator in ("-", "*", "/"):
                    if left != "number" or right != "number":
                        self.error(f"Operator {operator} requires numeric values.", node)
                    else:
                        result = "number"
        elif symbol in ("expr", "term") and kids:
            result = self._infer(kids[0], table_context)
        elif symbol == "factor":
            direct = [child for child in kids if "lexeme" in child]
            ids = [child for child in direct if self._sym(child).upper() == "ID"]
            if self._direct(node, "expr"):
                result = self._infer(self._direct(node, "expr")[0], table_context)
            elif any(self._sym(term).upper() == "NUMLIT" for term in terms):
                result = "number"
            elif any(self._sym(term).upper() == "STRLIT" for term in terms):
                result = "text"
            elif len(ids) >= 2:
                function = self._lex(ids[0]).lower()
                table_name = self._lex(ids[1])
                table = self._table(table_name, node)
                column = None
                if table and len(ids) >= 3:
                    column = self._column(table_name, self._lex(ids[2]), ids[2])
                if function not in {"count", "mean", "sum", "max"}:
                    self.error(f"Unsupported aggregate function '{function}'.", ids[0])
                elif table and (len(ids) == 2 or column):
                    if function != "count" and column is None:
                        self.error(f"'{function}' requires a table column.", node)
                    elif function in {"mean", "sum"} and column and column.type != "number":
                        self.error(f"'{function}' requires a numeric column.", node)
                    else:
                        result = "number" if function != "max" or column is None or column.type == "number" else "text"
            elif ids:
                name = self._lex(ids[0])
                column = self.symbols.lookup_column(table_context, name) if table_context else None
                found = column or self.symbols.lookup(name)
                if found is None:
                    if table_context:
                        self.error(f"Column '{name}' does not exist in '{table_context}'.", ids[0])
                    else:
                        self.error(f"'{name}' is used before declaration.", ids[0])
                else:
                    result = found.type
            elif kids:
                result = self._infer(kids[0], table_context)

        self.inferred_types[id(node)] = result
        return result


def check(tree):
    return TypeChecker().run(tree)
