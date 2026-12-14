"""Offline candidate gate. Existing independent schema; never approves or publishes."""
import copy, hashlib, json, pathlib, sys
from jsonschema import Draft202012Validator

def read(path):
    raw = pathlib.Path(path).read_bytes()
    if len(raw) > 65536:
        raise ValueError('LIMIT_EXCEEDED')
    def unique(pairs):
        result = {}
        for k, v in pairs:
            if k in result:
                raise ValueError('DUPLICATE_KEY')
            result[k] = v
        return result
    def bad_constant(_):
        raise ValueError('INVALID_CONSTANT')
    return raw, json.loads(raw, object_pairs_hook=unique, parse_constant=bad_constant)

def digest(raw):
    return hashlib.sha256(raw).hexdigest()

def main():
    if len(sys.argv) < 3:
        raise SystemExit('usage: verify.py schema.json candidate.json [candidate.json ...]')
    schema_raw, schema = read(sys.argv[1])
    Draft202012Validator.check_schema(schema)
    validator = Draft202012Validator(schema)
    candidates = []
    for path in sys.argv[2:]:
        raw, candidate = read(path)
        validator.validate(candidate)
        if candidate['goalKind'] != 'resource':
            raise ValueError('RESOURCE_REVIEW_SCOPE_ONLY')
        rejected = []
        mutations = [('maxQuestions', -1), ('maxQuestions', '4'), ('maxQuestions', True),
                     ('maxQuestions', 13), ('questionCost', 0), ('openOptions', 4),
                     ('minRemainingMinutes', -1), ('semanticVersion', 'unreviewed'),
                     ('publish', True), ('bundle', {})]
        for field, value in mutations:
            invalid = copy.deepcopy(candidate)
            invalid['spec'][field] = value
            if validator.is_valid(invalid):
                raise ValueError('NEGATIVE_ACCEPTED:' + field)
            rejected.append({'field': field, 'value': value})
        candidates.append({'file': pathlib.Path(path).name, 'sourceSha256': digest(raw),
                           'version': candidate['version'], 'schema': 'PASS',
                           'negativeRejected': len(rejected), 'negativeCases': rejected})
    if len({c['version'] for c in candidates}) != len(candidates):
        raise ValueError('DUPLICATE_VERSION')
    print(json.dumps({'status':'needs_review','schemaSha256':digest(schema_raw),
                      'candidates':candidates,'mathematicalBehavior':'NOT RUN',
                      'humanApproval':False,'publication':False,'formalAcceptance':False},
                     ensure_ascii=False, indent=2))

if __name__ == '__main__':
    main()
