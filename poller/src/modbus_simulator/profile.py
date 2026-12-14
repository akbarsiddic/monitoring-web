"""Load a device profile YAML file (config/devices/*.yaml) for the simulator."""

import yaml


class SimTag:
    def __init__(self, data):
        self.key = data["key"]
        self.name = data.get("name", self.key)
        self.register = int(data["register"], 0) if isinstance(data["register"], str) else int(data["register"])
        self.reg_type = (data.get("reg_type") or "uint16").lower()
        self.word_order = (data.get("word_order") or "high_first").lower()
        self.part = data.get("part")
        self.min = data.get("min")
        self.max = data.get("max")
        self.fallback = data.get("fallback")
        self.hidden = bool(data.get("hidden", False))

    def register_count(self):
        return 2 if self.reg_type == "uint32" else 1


class SimProfile:
    def __init__(self, path):
        with open(path, "r", encoding="utf-8") as fh:
            data = yaml.safe_load(fh)
        self.key = data["key"]
        self.name = data.get("name", self.key)
        self.driver = data.get("driver", "")
        self.tags = [SimTag(t) for t in data.get("tags", [])]
        self.unit_id = int((data.get("connection") or {}).get("unit_id", 1))

    def tags_by_key(self):
        return {t.key: t for t in self.tags}
