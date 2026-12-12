from dataclasses import dataclass, field


@dataclass
class Symbol:
    name: str
    kind: str
    type: str
    scope: str
    line: int | None = None
    columns: dict[str, "Symbol"] = field(default_factory=dict)


class SymbolTable:
    def __init__(self):
        self.scopes = [{"name": "global", "symbols": {}}]
        self.tables: dict[str, Symbol] = {}
        self.declarations: list[Symbol] = []

    def enter_scope(self, name="block"):
        self.scopes.append({"name": f"{name}_{len(self.scopes)}", "symbols": {}})

    def exit_scope(self):
        if len(self.scopes) > 1:
            self.scopes.pop()

    def declare(self, name, kind, type_, line=None):
        scope = self.scopes[-1]
        if name in scope["symbols"]:
            return False, f"'{name}' is already declared in this scope."
        item = Symbol(name, kind, type_, scope["name"], line)
        scope["symbols"][name] = item
        self.declarations.append(item)
        if kind == "table":
            self.tables[name] = item
        return True, item

    def lookup(self, name):
        for scope in reversed(self.scopes):
            if name in scope["symbols"]:
                return scope["symbols"][name]
        return self.tables.get(name)

    def add_column(self, table_name, column_name, type_, line=None):
        table = self.tables.get(table_name)
        if table is None:
            return False, f"Table '{table_name}' has not been loaded."
        if column_name in table.columns:
            return False, f"Duplicate column '{column_name}' in '{table_name}'."
        item = Symbol(column_name, "column", type_, f"table:{table_name}", line)
        table.columns[column_name] = item
        self.declarations.append(item)
        return True, item

    def lookup_column(self, table_name, column_name):
        table = self.tables.get(table_name)
        return table.columns.get(column_name) if table else None
