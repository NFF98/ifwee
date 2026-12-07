import json, unittest
from pathlib import Path
from jsonschema import Draft202012Validator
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
