import copy
import json
import subprocess
import unittest
from pathlib import Path

from jsonschema import Draft202012Validator
from referencing import Registry, Resource


ROOT = Path(__file__).resolve().parents[2]


class CooperationContract(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        schema = json.loads((ROOT / "schemas/cooperation-domain.schema.json").read_text(encoding="utf-8"))
        Draft202012Validator.check_schema(schema)
        cls.validator = Draft202012Validator(schema)
        output = subprocess.check_output([
            "node", "--input-type=module", "-e",
            "import {cooperationCases} from './tests/support/cooperation-cases.mjs';"
            "console.log(JSON.stringify(cooperationCases.map(row => row.model)));",
        ], cwd=ROOT, encoding="utf-8")
        cls.models = json.loads(output)

    def test_all_frozen_models_conform(self):
        self.assertEqual(len(self.models), 12)
        for model in self.models:
            self.validator.validate(model)

    def test_alpha_roster_extension_preserves_frozen_maths(self):
        base_uri = "https://ifwee.invalid/schemas/cooperation-domain.schema.json"
        registry = Registry().with_resource(base_uri, Resource.from_contents(self.validator.schema))
        schema = json.loads((ROOT / "schemas/alpha-cooperation-domain.schema.json").read_text(encoding="utf-8"))
        Draft202012Validator.check_schema(schema)
        validator = Draft202012Validator(schema, registry=registry)
        for model in self.models:
            larger = {**model, "members": model["members"] + [
                f"alpha-{i}" for i in range(200 - len(model["members"]))
            ]}
            validator.validate(larger)
            self.assertFalse(self.validator.is_valid(larger))
            self.assertFalse(validator.is_valid({**larger, "members": larger["members"] + ["overflow"]}))

    def test_closed_contract_rejects_unknown_and_oversized_inputs(self):
        base = self.models[0]
        for change in (
            {"version": "2"},
            {"members": ["one"]},
            {"members": [f"id{i}" for i in range(13)]},
            {"depth": 13},
            {"assets": [{"id": "room", "owner": "any", "available": [[1]]}]},
            {"goal": [{"id": "target", "amount": 1.2}]},
            {"facts": [{"id": "hi", "owner": "one", "value": True}]},
            {"script": "noop"},
        ):
            self.assertFalse(self.validator.is_valid({**base, **change}), change)
        for field, value in (("kind", "external"), ("script", "noop"), ("repairCost", -1), ("recipe", "unreviewed")):
            case = copy.deepcopy(base)
            case["offers"][0][field] = value
            self.assertFalse(self.validator.is_valid(case), field)
