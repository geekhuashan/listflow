package httpapi

import (
	"context"
	"errors"
	"io"
	"net/http"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

type updateTransport func(*http.Request) (*http.Response, error)

func (f updateTransport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

const publishedRelease = `{"tag_name":"v1.26.13","published_at":"2026-12-28T00:00:00Z","draft":false,"prerelease":false,"assets":[{"name":"Listflow-v1.26.13-android-release.apk","state":"uploaded","size":42,"browser_download_url":"https://example.invalid/file"}]}`

func TestUpdateCheck(t *testing.T) {
	e := newEnv(t, false)
	e.now.Freeze(e.server.now())
	requests := 0
	e.server.updates.client = &http.Client{Transport: updateTransport(func(r *http.Request) (*http.Response, error) {
		requests++
		if r.Method != http.MethodGet || r.URL.String() != latestReleaseURL || r.Body != nil ||
			r.UserAgent() != "Listflow" || len(r.Header) != 2 || r.Header.Get("Accept") != "application/vnd.github+json" {
			t.Errorf("unexpected outbound request: %v", r)
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(publishedRelease))}, nil
	})}
	const path = "/api/v1/updates/check"
	body := map[string]string{"channel": "stable"}
	resp, out := e.do("POST", path, body)
	e.mustStatus(resp, http.StatusUnauthorized, out)
	e.register("owner@example.com")
	for _, bad := range []map[string]string{{}, {"channel": "beta"}, {"channel": "stable", "url": "https://example.invalid"}} {
		resp, out = e.do("POST", path, bad)
		e.mustStatus(resp, http.StatusBadRequest, out)
	}
	if requests != 0 {
		t.Fatal("a request was made before a valid, explicit check")
	}
	for i := 0; i < 3; i++ {
		if i == 2 {
			e.now.Advance(time.Minute)
		}
		resp, out = e.do("POST", path, body, "Referer", "https://private.invalid/", "X-Forwarded-For", "192.0.2.123")
		e.mustStatus(resp, http.StatusOK, out)
		if len(out) != 3 || out["android"] != true || out["version"] != "1.26.13" || out["server"] != e.server.version {
			t.Fatalf("unexpected response: %v", out)
		}
		if requests != 1+i/2 {
			t.Fatalf("check %d made %d upstream calls", i, requests)
		}
	}
}

func TestUpdateCheckRejectsBadReleasesAndRetries(t *testing.T) {
	e := newEnv(t, false)
	e.register("owner@example.com")
	e.now.Freeze(e.server.now())
	const path = "/api/v1/updates/check"
	replace := func(a, b string) string { return strings.Replace(publishedRelease, a, b, 1) }
	check := func(status int, raw string, want int) map[string]any {
		t.Helper()
		e.server.updates.client = &http.Client{Transport: updateTransport(func(r *http.Request) (*http.Response, error) {
			return &http.Response{StatusCode: status, Body: io.NopCloser(strings.NewReader(raw))}, nil
		})}
		resp, out := e.do("POST", path, map[string]string{"channel": "stable"})
		e.mustStatus(resp, want, out)
		return out
	}
	for _, status := range []int{302, 403, 429, 500} {
		check(status, publishedRelease, http.StatusBadGateway)
	}
	for _, raw := range []string{
		"<html>", "{}", publishedRelease + strings.Repeat(" ", 512<<10),
		replace("v1.26.13", "v01.26.13"), replace("v1.26.13", "v1.26.13-rc.1"),
		replace("v1.26.13", "v1.26.13/../x"), replace("v1.26.13", "v1.26.13+build"),
		replace(`"draft":false,`, ""), replace(`"prerelease":false,`, ""),
		replace(`"draft":false`, `"draft":true`), replace(`"prerelease":false`, `"prerelease":true`),
		replace(`"2026-12-28T00:00:00Z"`, "null"),
	} {
		check(http.StatusOK, raw, http.StatusBadGateway)
	}
	for _, raw := range []string{replace(".apk", ".aab"), replace("uploaded", "new"), replace("42", "0"), replace("Listflow-v1.26.13", "Listflow-v1.26.12")} {
		e.now.Advance(2 * time.Minute)
		if out := check(200, raw, 200); out["android"] != false {
			t.Fatalf("unexpected APK: %v", out)
		}
	}
}

// Closing the first About page cancels its own wait, without abandoning
// the shared lookup or starting a duplicate request for another device.
func TestUpdateCheckWhileAnotherDeviceIsWaiting(t *testing.T) {
	start, finish := make(chan struct{}), make(chan struct{})
	var calls atomic.Int32
	cache := updateCheck{client: &http.Client{Transport: updateTransport(func(r *http.Request) (*http.Response, error) {
		if calls.Add(1) == 1 {
			close(start)
		}
		select {
		case <-finish:
			return &http.Response{StatusCode: http.StatusOK, Body: io.NopCloser(strings.NewReader(publishedRelease))}, nil
		case <-r.Context().Done():
			return nil, r.Context().Err()
		}
	})}}
	now := time.Unix(1, 0)
	first, cancel := context.WithCancel(t.Context())
	defer cancel()
	result := make(chan error, 1)
	go func() {
		_, _, err := cache.latest(first, now)
		result <- err
	}()
	<-start
	cancel()
	select {
	case err := <-result:
		if !errors.Is(err, context.Canceled) {
			t.Errorf("first request: %v", err)
		}
	case <-time.After(2 * time.Second):
		t.Error("closing About blocked on the shared request")
	}
	close(finish)
	version, android, err := cache.latest(t.Context(), now)
	if err != nil || !android || version != "1.26.13" || calls.Load() != 1 {
		t.Fatalf("shared check: %q %t %v, requests: %d", version, android, err, calls.Load())
	}
}
