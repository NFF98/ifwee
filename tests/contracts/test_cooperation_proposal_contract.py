import json
import unittest
from pathlib import Path

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[2]


class CooperationProposalContract(unittest.TestCase):
    def test_closed_request_envelope(self):
        schema = json.loads((ROOT / "schemas/cooperation-proposal-command.schema.json").read_text(encoding="utf-8"))
        fixtures = json.loads((ROOT / "fixtures/alpha-proposals/commands.json").read_text(encoding="utf-8"))
        Draft202012Validator.check_schema(schema)
        validator = Draft202012Validator(schema)
        for command in fixtures["accepted"]:
            with self.subTest(command=command):
                validator.validate(command)
        for command in fixtures["rejected"]:
            with self.subTest(command=command):
                self.assertFalse(validator.is_valid(command))
