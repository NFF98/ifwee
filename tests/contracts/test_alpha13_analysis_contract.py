import json
import unittest
from pathlib import Path

from jsonschema import Draft202012Validator


ROOT = Path(__file__).resolve().parents[2]


class Alpha13AnalysisContract(unittest.TestCase):
    def test_analysis_boundary(self):
        schema = json.loads((ROOT / "schemas/cooperation-analysis-command.schema.json").read_text(encoding="utf-8"))
        Draft202012Validator.check_schema(schema)
        validator = Draft202012Validator(schema)
        group = "00000000-0000-4000-8000-000000000001"
        job = "00000000-0000-4000-8000-000000000002"
        draft = "00000000-0000-4000-8000-000000000003"
        message = "00000000-0000-4000-8000-000000000004"
        start = {
            "action": "cooperation_analysis_start", "groupId": group, "jobId": job,
            "draftId": draft, "draftVersion": 1, "consent": True, "provider": "local",
            "selection": [{"id": message, "hash": "a" * 64}],
        }
        validator.validate(start)
        validator.validate({"action": "cooperation_analysis_revoke", "groupId": group, "jobId": job})
        for candidate in [
            {**start, "consent": False}, {**start, "draftVersion": 0}, {**start, "provider": "unknown"},
            {**start, "groupId": "not-an-id"}, {**start, "selection": []}, {**start, "actor": group},
            {**start, "selection": [{"id": message, "hash": "a" * 64, "text": "unauthorized"}]},
            {**start, "selection": [{"id": message, "hash": "wrong"}]},
        ]:
            self.assertFalse(validator.is_valid(candidate))
