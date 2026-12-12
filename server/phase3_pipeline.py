from code_generator import generate_python
from parser import parse_source
from type_checker import TypeChecker


def analyze(source):
    parsed = parse_source(source)
    if parsed.get("status") != "ok":
        return {
            "phase": "parser",
            "status": parsed.get("status", "error"),
            "parse": parsed,
            "semantic": None,
            "python": None,
        }

    checker = TypeChecker()
    semantic = checker.run(parsed.get("tree"))
    if semantic["status"] != "ok":
        return {
            "phase": "semantic",
            "status": "semantic_error",
            "parse": parsed,
            "semantic": semantic,
            "python": None,
        }

    return {
        "phase": "complete",
        "status": "ok",
        "parse": parsed,
        "semantic": semantic,
        "python": generate_python(parsed.get("tree"), checker.inferred_types),
    }
