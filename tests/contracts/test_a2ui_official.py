"""以固定官方 v0.9.1 server-to-client + basic catalog 驗證實際 adapter 輸出；不連網。"""
import json
import subprocess
import unittest
from pathlib import Path
from jsonschema import Draft202012Validator
from referencing import Registry, Resource

ROOT = Path(__file__).resolve().parents[2]
SCHEMAS = ROOT / "vendor" / "a2ui-v0.9.1"

class OfficialA2UI(unittest.TestCase):
    def test_actual_adapter_output_against_official_schema(self):
        server = json.loads((SCHEMAS / "server_to_client.json").read_text())
        common = json.loads((SCHEMAS / "common_types.json").read_text())
        catalog = json.loads((SCHEMAS / "catalog.json").read_text())
        resources = {
            server["$id"]: server, common["$id"]: common, catalog["$id"]: catalog,
            "https://a2ui.org/specification/v0_9_1/catalog.json": catalog,
            "https://a2ui.org/specification/v0_9/catalog.json": catalog,
        }
        registry = Registry().with_resources((k, Resource.from_contents(v)) for k,v in resources.items())
        validator = Draft202012Validator(server, registry=registry)
        output = subprocess.check_output(["node","--experimental-strip-types","scripts/generate-a2ui-check.mjs"], cwd=ROOT, text=True)
        surfaces = json.loads(output)
        self.assertEqual(len(surfaces), 3)
        for messages in surfaces:
            self.assertEqual(len(messages), 3)
            for message in messages:
                validator.validate(message)
        fixture = json.loads((ROOT / "fixtures/a2ui/minimal-v0.9.1.json").read_text())
        for message in fixture:
            validator.validate(message)

    def test_graph_factory_actual_wire_against_official_schema(self):
        server = json.loads((SCHEMAS / 'server_to_client.json').read_text())
        common = json.loads((SCHEMAS / 'common_types.json').read_text())
        catalog = json.loads((SCHEMAS / 'catalog.json').read_text())
        resources = {server['$id']:server, common['$id']:common, catalog['$id']:catalog, 'https://a2ui.org/specification/v0_9_1/catalog.json':catalog, 'https://a2ui.org/specification/v0_9/catalog.json':catalog}
        registry = Registry().with_resources((k,Resource.from_contents(v)) for k,v in resources.items())
        validator = Draft202012Validator(server, registry=registry)
        all_surfaces = json.loads(subprocess.check_output(['node','--experimental-strip-types','scripts/generate-graph-a2ui-check.mjs'], cwd=ROOT, text=True))
        self.assertEqual(len(all_surfaces),9)
        for messages in all_surfaces:
            for message in messages: validator.validate(message)
