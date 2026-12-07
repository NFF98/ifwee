# 離線獨立 Draft202012 validator；與 Runtime 的 schema subset 實作分開。
import json, pathlib, sys
from jsonschema import Draft202012Validator
try:
    if len(sys.argv)!=2: raise ValueError("usage: validate-batch-schema.py candidate.json")
    raw=pathlib.Path(sys.argv[1]).read_bytes()
    if len(raw)>65536: raise ValueError("LIMIT_EXCEEDED")
    def unique(pairs):
        result={}
        for k,v in pairs:
            if k in result: raise ValueError("DUPLICATE_KEY")
            result[k]=v
        return result
    def bad_constant(_): raise ValueError("INVALID_CONSTANT")
    spec=json.loads(raw,object_pairs_hook=unique,parse_constant=bad_constant)
    schema_file = 'graph-candidate.schema.json' if isinstance(spec, dict) and isinstance(spec.get('spec'), dict) and spec['spec'].get('schemaVersion') == '0.2' else 'function-template.schema.json'
    schema=json.loads((pathlib.Path(__file__).resolve().parents[1]/'schemas'/schema_file).read_text())
    Draft202012Validator.check_schema(schema)
    if not Draft202012Validator(schema).is_valid(spec): raise ValueError("SCHEMA_REJECTED")
    print("PASS independent Draft202012")
except Exception as exc:
    print("rejected: "+type(exc).__name__,file=sys.stderr)
    sys.exit(1)
