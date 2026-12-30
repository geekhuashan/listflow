package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"
	"sync"
	"time"

	ob "github.com/OpenTodoApp/opentodo/internal/outbound"
	"github.com/OpenTodoApp/opentodo/internal/websign"
)

const latestReleaseURL = "https://api.github.com/repos/geekhuashan/listflow/releases/latest"

// One small, short-lived cache per server. No scheduled checks or account state.
type updateCheck struct {
	mu     sync.Mutex
	client *http.Client
	lookup *releaseLookup
}

// Concurrent taps across devices share the result, including a failure. A slow
// GitHub response must not queue a new eight-second timeout for every caller.
type releaseLookup struct {
	done    chan struct{}
	until   time.Time // zero during the request, protected by updateCheck.mu
	version string
	android bool
	err     error
}

func (s *Server) handleUpdateCheck(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Channel string `json:"channel"`
	}
	if err := readJSON(r, &in); err != nil {
		badBody(w, err)
		return
	}
	if in.Channel != "stable" {
		writeError(w, http.StatusBadRequest, "invalid_input", "choose the stable release channel")
		return
	}
	version, android, err := s.updates.latest(r.Context(), s.now())
	if err != nil {
		writeError(w, http.StatusBadGateway, "upstream_failed", "could not check Listflow releases on GitHub")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"version": version, "android": android, "server": s.version})
}

func (c *updateCheck) latest(ctx context.Context, now time.Time) (string, bool, error) {
	if err := ctx.Err(); err != nil {
		return "", false, err
	}
	c.mu.Lock()
	lookup := c.lookup
	if lookup == nil || (!lookup.until.IsZero() && !now.Before(lookup.until)) {
		if c.client == nil {
			c.client = ob.NewClient(&ob.Dialer{}, 8*time.Second)
		}
		lookup = &releaseLookup{done: make(chan struct{})}
		c.lookup = lookup
		// The client timeout bounds the shared call. A device closing its
		// screen cancels only its own wait, even if it started the lookup.
		go c.fetch(context.WithoutCancel(ctx), lookup, now)
	}
	c.mu.Unlock()
	select {
	case <-ctx.Done():
		return "", false, ctx.Err()
	case <-lookup.done:
		return lookup.version, lookup.android, lookup.err
	}
}

func (c *updateCheck) fetch(ctx context.Context, lookup *releaseLookup, now time.Time) {
	lookup.version, lookup.android, lookup.err = fetchStableRelease(ctx, c.client)
	c.mu.Lock()
	defer c.mu.Unlock()
	if lookup.err == nil {
		lookup.until = now.Add(time.Minute)
	} else {
		c.lookup = nil // Retry is immediate after an error.
	}
	close(lookup.done)
}

func fetchStableRelease(ctx context.Context, client *http.Client) (string, bool, error) {
	// A fixed destination and fresh headers keep cookies, tokens, referrers and the installed
	// version private. Never copy URLs, release notes or executable data from the response.
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, latestReleaseURL, nil)
	if err != nil {
		return "", false, err
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("User-Agent", "Listflow")
	resp, err := client.Do(req)
	if err != nil {
		return "", false, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return "", false, errors.New("release lookup failed")
	}
	const limit = 512 << 10
	body, err := io.ReadAll(io.LimitReader(resp.Body, limit+1))
	if err != nil || len(body) > limit {
		return "", false, errors.New("invalid release response")
	}
	var release struct {
		Tag        string    `json:"tag_name"`
		Draft      *bool     `json:"draft"`
		Prerelease *bool     `json:"prerelease"`
		Published  time.Time `json:"published_at"`
		Assets     []struct {
			Name  string `json:"name"`
			State string `json:"state"`
			Size  int64  `json:"size"`
		} `json:"assets"`
	}
	if err := json.Unmarshal(body, &release); err != nil {
		return "", false, err
	}
	version, ok := strings.CutPrefix(release.Tag, "v")
	if !ok || release.Draft == nil || *release.Draft || release.Prerelease == nil || *release.Prerelease ||
		release.Published.IsZero() ||
		len(version) > 32 || strings.ContainsAny(version, "-+") || !websign.ValidVersion(version) {
		return "", false, errors.New("expected a published stable release")
	}
	for _, asset := range release.Assets {
		if asset.Name == "Listflow-"+release.Tag+"-android-release.apk" && asset.State == "uploaded" && asset.Size > 0 {
			return version, true, nil
		}
	}
	return version, false, nil
}
