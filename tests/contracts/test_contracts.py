"""Sprint 0：機器契約與 fixture 檢查，非產品 E2E。"""
import copy
import json
import re
import unittest
from pathlib import Path
from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parents[2]
def load(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))
def validator(name):
    s = load(f"schemas/{name}.schema.json")
    Draft202012Validator.check_schema(s)
    return Draft202012Validator(s, format_checker=FormatChecker())
def depth(value):
    if isinstance(value, dict):
        return 1 + max((depth(v) for v in value.values()), default=0)
    if isinstance(value, list):
        return 1 + max((depth(v) for v in value), default=0)
    return 1
def semantic_errors(t):
    errors=[]
    if len(json.dumps(t,ensure_ascii=False).encode()) > 65536 or depth(t)>16:
        errors.append("limit")
    cfg=t["config"]
    if "metrics" in cfg:
        keys=[m["key"] for m in cfg["metrics"]]
        if len(keys)!=len(set(keys)):
            errors.append("duplicate metric")
        if any(x["type"] in {"condition_form","solution"} for x in t["ui"]):
            errors.append("unsupported UI")
    else:
        if cfg["minParticipants"] > cfg["maxParticipants"]:
            errors.append("min/max")
        if any(x["type"] in {"metric_form","ranking"} for x in t["ui"]):
            errors.append("unsupported UI")
    if any(x.get("event") not in t["program"] for x in t["ui"] if x["type"]=="button"):
        errors.append("unknown UI event")
    return errors

class Contracts(unittest.TestCase):
    def setUp(self):
        self.a=load("fixtures/templates/conditional-activity.json")
        self.b=load("fixtures/templates/sport-challenge.json")
        self.t=validator("function-template")
    def test_templates(self):
        for t in (self.a,self.b):
            self.t.validate(t)
            self.assertEqual(semantic_errors(t),[])
    def test_reject_unknown_primitive(self):
        self.b["program"]["submit_entry"]=["eval"]
        self.assertFalse(self.t.is_valid(self.b))
    def test_reject_extra_js_and_version(self):
        for field,value in [("javascript","alert(1)"),("runtimeVersion","999")]:
            t=copy.deepcopy(self.a)
            t[field]=value
            self.assertFalse(self.t.is_valid(t))
    def test_reject_unsafe_event_order(self):
        self.a["program"]["save_my_condition"]=["solve","save_condition"]
        self.assertFalse(self.t.is_valid(self.a))
    def test_reject_unknown_ui(self):
        self.b["ui"].append({"type":"iframe","label":"external"})
        self.assertFalse(self.t.is_valid(self.b))
    def test_semantics(self):
        self.a["config"]["minParticipants"]=12
        self.assertIn("min/max",semantic_errors(self.a))
        self.b["config"]["metrics"].append(copy.deepcopy(self.b["config"]["metrics"][0]))
        self.assertIn("duplicate metric",semantic_errors(self.b))
        self.b["ui"].append({"type":"button","label":"wrong","event":"confirm_revision"})
        self.assertIn("unknown UI event",semantic_errors(self.b))
    def test_command_and_result(self):
        v=validator("command")
        cmd=load("fixtures/commands/submit-entry.json")
        v.validate(cmd)
        validator("result").validate(load("fixtures/commands/result-ok.json"))
        for k,value in [("actorId","spoof"),("expectedRevision",-1),("eventType","eval")]:
            t=copy.deepcopy(cmd);t[k]=value
            self.assertFalse(v.is_valid(t))
        cmd["payload"]["value"]=-1
        self.assertFalse(v.is_valid(cmd))
    def test_no_fake_c(self):
        c=load("fixtures/requests/function-c.json")
        self.assertEqual(c["status"],"not_generated")
        self.assertFalse(self.t.is_valid(c))
    def test_a2ui_minimal_shape_only(self):
        a=load("fixtures/a2ui/minimal-v0.9.1.json")
        self.assertEqual(len(a),3)
        self.assertTrue(all(x["version"]=="v0.9.1" for x in a))
        sid=a[0]["createSurface"]["surfaceId"]
        self.assertEqual(a[1]["updateComponents"]["surfaceId"],sid)
        self.assertEqual(a[1]["updateComponents"]["components"][0]["id"],"root")
        self.assertEqual(a[2]["updateDataModel"]["surfaceId"],sid)
    def test_readme_links(self):
        for path in re.findall(r"\]\(([^)]+\.md)\)",(ROOT/"README.md").read_text(encoding="utf-8")):
            self.assertTrue((ROOT/path).is_file(),path)

if __name__=="__main__":
    unittest.main()
