"""Phase 2 test runner: 3 correct + 2 syntax-error programs.

  python tests/parser/run_tests.py            # calls the parser directly
  python tests/parser/run_tests.py --api      # also calls POST http://127.0.0.1:8000/api/parse
"""
import json, pathlib, sys, urllib.request

HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE.parent.parent / "server"))
from parser import parse_source, table_stats  # noqa: E402

EXPECTED = {
    "t1_grades_ok.sift": ("ok", "Parsing successful"),
    "t2_maths_ok.sift": ("ok", "Parsing successful"),
    "t3_nested_ok.sift": ("ok", "Parsing successful"),
    "t4_missing_where_error.sift": ("syntax_error", "Line 3: I expected where, but found price."),
    "t5_missing_then_error.sift": ("syntax_error", "Line 4: I expected then, but found show."),
}


def via_api(src):
    req = urllib.request.Request("http://127.0.0.1:8000/api/parse", json.dumps({"source": src}).encode(),
                                 {"Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(req))


def main():
    use_api = "--api" in sys.argv
    print("table:", table_stats())
    assert table_stats() == {"productions": 35, "states": 83, "conflicts": 0}
    bad = 0
    for name, (status, msg) in EXPECTED.items():
        src = (HERE / name).read_text()
        outs = [("direct", parse_source(src))] + ([("api", via_api(src))] if use_api else [])
        for how, r in outs:
            ok = r["status"] == status and r["message"] == msg
            if status == "ok":
                ok = ok and r["tree"]["symbol"] == "program" and r["trace"][-1]["action"] == "Accept"
            else:   # parsing must STOP at the first error: the last trace row is the error
                ok = ok and r["trace"][-1]["action"] == "Error" and r["tree"] is None
            bad += not ok
            print(f"{'PASS' if ok else 'FAIL'}  {name:32} [{how}] {r['status']:13} steps={len(r['trace']):3}  {r['message']}")
    print("ALL PASSED" if not bad else f"{bad} FAILED")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
