import json
import unittest
from pathlib import Path
from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[2]

class TypedLogicContract(unittest.TestCase):
    def test_envelope(self):
        schema = json.loads((ROOT / 'schemas/typed-logic.schema.json').read_text())
        Draft202012Validator.check_schema(schema)
        v = Draft202012Validator(schema)
        good = dict(version='0.1', inputs={'a': {'kind':'set','value':['x']}},
                    graph=[dict(id='n',op='count@1',args=['a'])], outputs=['n'])
        v.validate(good)
        for patch in [
            {'version':'0.2'}, {'outputs':['n','n']},
            {'inputs':{'constructor':{'kind':'boolean','value':True}}},
            {'inputs':{'a':{'kind':'integer','value':9007199254740992}}},
            {'inputs':{'a':{'kind':'set','value':['x','x']}}},
            {'graph':[dict(id='n',op='eval@1',args=['a'])]},
            {'graph':[dict(id='n',op='count@1',args=['a','a'])]},
            {'actor':'spoof'},
        ]:
            with self.subTest(patch=patch):
                self.assertFalse(v.is_valid({**good, **patch}))
