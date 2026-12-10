import copy
import hashlib
import json
import unittest
from pathlib import Path

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[2]
SCHEMA = ROOT / 'schemas' / 'alpha-discovery-policy.schema.json'
CANDIDATE = ROOT / 'batches' / 'alpha12-resource-discovery-candidate.raw.json'


class AlphaDiscoveryContract(unittest.TestCase):
    def test_candidate_and_invalid_policy(self):
        schema = json.loads(SCHEMA.read_text(encoding='utf-8'))
        Draft202012Validator.check_schema(schema)
        validator = Draft202012Validator(schema)
        data = CANDIDATE.read_bytes()
        candidate = json.loads(data)
        validator.validate(candidate)

        for field, value in [
            ('semanticVersion', 'unreviewed'), ('maxQuestions', 13), ('maxQuestions', True),
            ('minRemainingMinutes', -1), ('questionCost', 0), ('openOptions', 4),
            ('prompt', '任意文字'), ('publish', True),
        ]:
            invalid = copy.deepcopy(candidate)
            invalid['spec'][field] = value
            self.assertFalse(validator.is_valid(invalid), field)
        self.assertEqual(len(hashlib.sha256(data).hexdigest()), 64)
