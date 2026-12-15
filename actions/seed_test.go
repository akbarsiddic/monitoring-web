package actions

import (
	"os"
	"path/filepath"
	"testing"

	"go.yaml.in/yaml/v3"
)

func TestDeviceYAMLFilesParse(t *testing.T) {
	files, err := filepath.Glob(filepath.Join("..", "config", "devices", "*.yaml"))
	if err != nil {
		t.Fatal(err)
	}
	if len(files) == 0 {
		t.Skip("no device YAML files present")
	}

	for _, path := range files {
		data, err := os.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}

		var file deviceFile
		if err := yaml.Unmarshal(data, &file); err != nil {
			t.Fatalf("parse %s: %v", path, err)
		}
		if file.Key == "" {
			t.Fatalf("%s has no key", path)
		}
		if len(file.Tags) == 0 {
			t.Fatalf("%s has no tags", path)
		}
	}
}
