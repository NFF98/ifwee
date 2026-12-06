import json
import unittest
from pathlib import Path
from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[2]
class GraphContract(unittest.TestCase):
    def test_graph_spec(self):
        schema = json.loads((ROOT / 'schemas/graph-template.schema.json').read_text())
        Draft202012Validator.check_schema(schema)
        validator = Draft202012Validator(schema)
        fixtures = json.loads((ROOT / 'fixtures/graph-v02/specs.json').read_text())
        for name, spec in fixtures.items():
            with self.subTest(name=name):
                validator.validate(spec)
        fixtures['mixed']['graph'][0]['op'] = 'eval'
        self.assertFalse(validator.is_valid(fixtures['mixed']))
    def test_graph_command(self):
        schema = json.loads((ROOT / 'schemas/graph-command.schema.json').read_text())
        Draft202012Validator.check_schema(schema)
        validator = Draft202012Validator(schema)
        uid = '00000000-0000-4000-8000-000000000001'
        cmd = dict(instanceId=uid, operationId=uid, expectedRevision=0, event='append_own', payload=dict(value=5))
        validator.validate(cmd)
        cmd['payload']['actor'] = uid
        self.assertFalse(validator.is_valid(cmd))
