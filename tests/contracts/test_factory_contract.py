import json, unittest
from pathlib import Path
from jsonschema import Draft202012Validator
from referencing import Registry, Resource
ROOT = Path(__file__).resolve().parents[2]
class FactoryContract(unittest.TestCase):
    def test_intent(self):
        schema=json.loads((ROOT/'schemas/batch-intent.schema.json').read_text())
        Draft202012Validator.check_schema(schema)
        v=Draft202012Validator(schema)
        d=dict(schemaVersion='0.2',metricKey='walk_distance',unit='km',required=['ranking'],forbidden=[],slots={},deadline=None,unresolved=[])
        v.validate(d)
        d['required']=['ranking','ranking']
        self.assertFalse(v.is_valid(d))
    def test_graph_candidate(self):
        schema=json.loads((ROOT/'schemas/graph-candidate.schema.json').read_text())
        Draft202012Validator.check_schema(schema)
        v=Draft202012Validator(schema)
        specs=json.loads((ROOT/'fixtures/graph-v02/specs.json').read_text())
        for spec in specs.values():v.validate(dict(metricKey='walk_distance',spec=spec))
        self.assertFalse(v.is_valid(dict(metricKey='walk_distance',spec=specs['mixed'],approve=True)))

    def test_typed_candidate(self):
        schemas = ROOT / 'schemas'
        logic_schema = json.loads((schemas / 'typed-logic.schema.json').read_text(encoding='utf-8'))
        schema = json.loads((schemas / 'typed-factory.schema.json').read_text(encoding='utf-8'))
        Draft202012Validator.check_schema(schema)
        registry = Registry().with_resource('urn:ifwee:schema:typed-logic:0.1', Resource.from_contents(logic_schema))
        validator = Draft202012Validator(schema, registry=registry)
        candidate = json.loads((ROOT / 'fixtures/typed-factory/common-choice.json').read_text(encoding='utf-8'))
        validator.validate(candidate)
        for change in (
            {'approval': {'scope': 'global'}},
            {'inputs': []},
            {'inputs': [candidate['inputs'][0]] * 2},
            {'inputs': [{'id': 'a', 'kind': 'set', 'unit': 'quantity:jpy'}]},
            {'outputs': [{'id': 'r', 'kind': 'integer', 'unit': 'count:constructor'}]},
            {'graph': [{'id': 'r', 'op': 'intersect@1', 'args': ['a']}]},
        ):
            with self.subTest(change=change):
                self.assertFalse(validator.is_valid({**candidate, **change}))
