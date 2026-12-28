package httpapi

import (
	"os"
	"testing"
)

// TestMain drops the Gemini keys of the machine the tests run on: with one set the
// server reports a connected speech service, which changes what the tests see, the
// examples in docs/openapi.json among them.
func TestMain(m *testing.M) {
	for _, k := range []string{"OPENTODO_GEMINI_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY"} {
		os.Unsetenv(k)
	}
	os.Exit(m.Run())
}
