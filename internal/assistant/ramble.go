// Online multimodal Voice Ramble -> structured Todo list via Google Gemini API.
// Supports WebM, MP4/M4A, Ogg, WAV, and MPEG audio directly from mobile & desktop
// browsers over HTTPS, as well as natural-language text paragraphs. Audio and
// transcripts exist in memory for the single request only and are never logged.
package assistant

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"
)

const (
	// DefaultGeminiRambleModel is the active high-speed multimodal Gemini model
	// used for online audio understanding and structured task extraction when
	// the owner did not type a custom Gemini model ID.
	DefaultGeminiRambleModel = "gemini-3.5-flash"
	// GeminiNativeBaseURL is Google's native multimodal REST root.
	GeminiNativeBaseURL = "https://generativelanguage.googleapis.com/v1beta"
	rambleTimeout       = 60 * time.Second
)

// ErrNoGeminiOnline means neither an operator Gemini key, a user Gemini key,
// nor GEMINI_API_KEY is configured on this server.
var ErrNoGeminiOnline = errors.New("gemini_not_configured")

// RambleSection describes a section inside a project for matching spoken tasks.
type RambleSection struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// RambleProject describes one user project and its sections.
type RambleProject struct {
	ID       string          `json:"id"`
	Name     string          `json:"name"`
	Sections []RambleSection `json:"sections,omitempty"`
}

// RambleInput is a single voice or text ramble turn to parse into tasks.
type RambleInput struct {
	AudioBase64      string          `json:"audio_base64,omitempty"`
	MimeType         string          `json:"mime_type,omitempty"`
	Text             string          `json:"text,omitempty"`
	Language         string          `json:"language,omitempty"`
	Today            string          `json:"today"`
	Weekday          string          `json:"weekday,omitempty"`
	Timezone         string          `json:"timezone,omitempty"`
	DefaultProjectID string          `json:"default_project_id,omitempty"`
	Projects         []RambleProject `json:"projects,omitempty"`
	Labels           []string        `json:"labels,omitempty"`
}

// RambleTask is one structured task extracted by Gemini.
type RambleTask struct {
	Title       string   `json:"title"`
	Description string   `json:"description,omitempty"`
	DueDate     string   `json:"due_date,omitempty"`
	DueTime     string   `json:"due_time,omitempty"`
	Priority    int      `json:"priority,omitempty"`
	ProjectID   string   `json:"project_id,omitempty"`
	SectionID   string   `json:"section_id,omitempty"`
	Labels      []string `json:"labels,omitempty"`
	Subtasks    []string `json:"subtasks,omitempty"`
}

// RambleResult holds the recognized transcript and extracted Todo items.
type RambleResult struct {
	Transcript string       `json:"transcript"`
	Tasks      []RambleTask `json:"tasks"`
	Model      string       `json:"model,omitempty"`
}

// ResolveGeminiOnline returns the active Gemini API key and model for userID:
// 1. User's own Gemini key (when AllowMemberKeys is on);
// 2. Owner's Gemini key configured in Settings -> AI -> Assistant;
// 3. GEMINI_API_KEY / GOOGLE_API_KEY from server environment.
func (s *Service) ResolveGeminiOnline(ctx context.Context, userID string) (key, model string) {
	if s == nil || s.Store == nil {
		return "", ""
	}
	set, _ := s.Store.Settings(ctx)
	if sec, err := s.Store.secrets.Load(); err == nil {
		if set.AllowMemberKeys && userID != "" && sec.Has(UserKey(userID, Gemini)) {
			m := DefaultGeminiRambleModel
			if c, _ := s.Store.MemberChoice(ctx, userID); c != nil && c.Provider == Gemini && strings.TrimSpace(c.Model) != "" {
				m = strings.TrimSpace(c.Model)
			} else if strings.TrimSpace(set.Providers[Gemini].Model) != "" {
				m = strings.TrimSpace(set.Providers[Gemini].Model)
			}
			return sec.Value(UserKey(userID, Gemini)), normalizeGeminiModel(m)
		}
		if sec.Has(OperatorKey(Gemini)) {
			m := or(strings.TrimSpace(set.Providers[Gemini].Model), DefaultGeminiRambleModel)
			return sec.Value(OperatorKey(Gemini)), normalizeGeminiModel(m)
		}
	}
	if envKey := strings.TrimSpace(or(os.Getenv("OPENTODO_GEMINI_API_KEY"), or(os.Getenv("GEMINI_API_KEY"), os.Getenv("GOOGLE_API_KEY")))); envKey != "" {
		m := or(strings.TrimSpace(os.Getenv("OPENTODO_GEMINI_MODEL")), or(strings.TrimSpace(set.Providers[Gemini].Model), DefaultGeminiRambleModel))
		return envKey, normalizeGeminiModel(m)
	}
	return "", ""
}

func normalizeGeminiModel(m string) string {
	m = strings.TrimPrefix(strings.TrimSpace(m), "models/")
	if m == "" || strings.HasPrefix(m, "gemini-1.5") || strings.HasPrefix(m, "gemini-2.0") || strings.HasPrefix(m, "gemini-2.5") {
		return DefaultGeminiRambleModel
	}
	return m
}

func (s *Service) geminiNativeRoot() string {
	if b := strings.TrimRight(s.GeminiBaseURL, "/"); b != "" {
		if strings.HasSuffix(b, "/openai") {
			return strings.TrimSuffix(b, "/openai")
		}
		return b
	}
	return GeminiNativeBaseURL
}

// GeminiOnlineHost returns "generativelanguage.googleapis.com" when online Gemini
// audio understanding is ready for userID, or "".
func (s *Service) GeminiOnlineHost(ctx context.Context, userID string) string {
	key, _ := s.ResolveGeminiOnline(ctx, userID)
	if key == "" {
		return ""
	}
	if u, err := url.Parse(s.geminiNativeRoot()); err == nil && u.Host != "" {
		return u.Host
	}
	return "generativelanguage.googleapis.com"
}

// TranscribeGeminiOnline transcribes WebM, MP4, Ogg, or WAV audio directly with
// Google Gemini's native multimodal endpoint.
func (s *Service) TranscribeGeminiOnline(ctx context.Context, userID string, audio []byte, contentType, language string) (string, error) {
	key, model := s.ResolveGeminiOnline(ctx, userID)
	if key == "" {
		return "", ErrNoGeminiOnline
	}
	prompt := geminiPrompt
	if language != "" {
		prompt += " The language is probably " + language + "."
	}
	parts := []any{
		map[string]any{"text": prompt},
		map[string]any{"inline_data": map[string]any{
			"mime_type": normalizeAudioMime(contentType),
			"data":      base64.StdEncoding.EncodeToString(audio),
		}},
	}
	text, err := s.callGeminiGenerateContent(ctx, key, model, parts, false)
	if err != nil {
		return "", err
	}
	return strings.TrimSpace(text), nil
}

// RambleToTasks turns a spoken recording or text paragraph into a clean
// transcript and structured list of Todo items in one online Gemini request.
func (s *Service) RambleToTasks(ctx context.Context, userID string, in RambleInput) (*RambleResult, error) {
	key, model := s.ResolveGeminiOnline(ctx, userID)
	if key == "" {
		return nil, ErrNoGeminiOnline
	}
	if strings.TrimSpace(in.AudioBase64) == "" && strings.TrimSpace(in.Text) == "" {
		return nil, errors.New("empty_input")
	}
	projectsJSON, _ := json.Marshal(in.Projects)
	labelsJSON, _ := json.Marshal(in.Labels)
	today := or(strings.TrimSpace(in.Today), time.Now().Format("2006-01-02"))
	sysPrompt := fmt.Sprintf(`You are Listflow's online Voice-to-TodoList engine (Todoist Ramble style).
Current local date: %s (%s, timezone: %s).
Default project ID (use ONLY if the user does not mention another matching project and default_project_id is non-empty): %q.
User's available projects & sections JSON: %s
User's available labels JSON: %s

Instructions:
1. If audio is attached, accurately transcribe everything spoken (preserving Chinese, English, mixed technical terms like "EM Stability", "pH", "LTS", numbers, and dates) into "transcript". If text is provided, copy it into "transcript".
2. Extract EVERY distinct action item or todo task mentioned into the "tasks" array in logical order.
3. For each task:
   - "title": concise, natural actionable task title in the speaker's language (remove filler words like "帮我记一下", "顺便", "还有就是", "remind me to", and strip date/project words already captured in structured fields).
   - "description": extra details/notes mentioned for that task, or "".
   - "due_date": "YYYY-MM-DD" resolved relative to %s when a date/day is mentioned ("今天"=%s, "明天", "后天", "周五", "下周一", "12月28号", etc.), else "".
   - "due_time": "HH:MM" (24-hour) ONLY when a specific time of day is mentioned ("上午九点"="09:00", "下午三点半"="15:30", "晚上8点"="20:00"), else "".
   - "priority": 1 (urgent/important/P1/最高优先级/紧急), 2 (high/P2/重要), 3 (medium/P3), or 4 (normal default when unspecified).
   - "project_id": exact "id" from the user's projects JSON when the user mentions or clearly refers to that project (else %q if non-empty, else "").
   - "section_id": exact section "id" inside the chosen project if mentioned or clearly matching (else "").
   - "labels": array of matching label names from user's labels JSON (or new label name ONLY if user explicitly says "标签/label").
   - "subtasks": array of short subtask title strings ONLY when the speaker lists sub-steps belonging under this parent task.
4. If nothing actionable was spoken (silence or pure noise), return {"transcript": "", "tasks": []}.
5. Respond ONLY with a valid JSON object matching:
{"transcript": "string", "tasks": [{"title": "string", "description": "string", "due_date": "string", "due_time": "string", "priority": 4, "project_id": "string", "section_id": "string", "labels": [], "subtasks": []}]}`,
		today, in.Weekday, in.Timezone, in.DefaultProjectID, string(projectsJSON), string(labelsJSON), today, today, in.DefaultProjectID)

	parts := []any{map[string]any{"text": sysPrompt}}
	if strings.TrimSpace(in.AudioBase64) != "" {
		parts = append(parts, map[string]any{
			"inline_data": map[string]any{
				"mime_type": normalizeAudioMime(in.MimeType),
				"data":      strings.TrimSpace(in.AudioBase64),
			},
		})
	}
	if strings.TrimSpace(in.Text) != "" {
		parts = append(parts, map[string]any{"text": "User input:\n" + strings.TrimSpace(in.Text)})
	}

	rawText, err := s.callGeminiGenerateContent(ctx, key, model, parts, true)
	if err != nil {
		return nil, err
	}
	cleaned := stripJSONFences(rawText)
	var out RambleResult
	if err := json.Unmarshal([]byte(cleaned), &out); err != nil {
		return nil, fmt.Errorf("%w: invalid structured response", ErrTranscribeFailed)
	}
	cleanedTasks := make([]RambleTask, 0, len(out.Tasks))
	for _, tk := range out.Tasks {
		tk.Title = strings.TrimSpace(tk.Title)
		if tk.Title == "" {
			continue
		}
		if tk.Priority < 1 || tk.Priority > 4 {
			tk.Priority = 4
		}
		cleanedTasks = append(cleanedTasks, tk)
	}
	out.Tasks = cleanedTasks
	out.Model = model
	return &out, nil
}

func (s *Service) callGeminiGenerateContent(ctx context.Context, key, model string, parts []any, jsonMode bool) (string, error) {
	ctx, cancel := context.WithTimeout(ctx, rambleTimeout)
	defer cancel()

	genCfg := map[string]any{"temperature": 0.1}
	if jsonMode {
		genCfg["responseMimeType"] = "application/json"
	}
	payload := map[string]any{
		"contents":         []any{map[string]any{"role": "user", "parts": parts}},
		"generationConfig": genCfg,
	}
	body, err := json.Marshal(payload)
	if err != nil {
		return "", err
	}
	endpoint := fmt.Sprintf("%s/models/%s:generateContent", s.geminiNativeRoot(), url.PathEscape(model))
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(body))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-goog-api-key", key)

	resp, err := s.fixed().Do(req)
	if err != nil {
		return "", fmt.Errorf("%w: online Gemini request failed", ErrTranscribeFailed)
	}
	defer resp.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
	if err != nil || resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("%w: Gemini answered HTTP %d", ErrTranscribeFailed, resp.StatusCode)
	}
	var parsed struct {
		Candidates []struct {
			Content struct {
				Parts []struct {
					Text string `json:"text"`
				} `json:"parts"`
			} `json:"content"`
		} `json:"candidates"`
	}
	if json.Unmarshal(raw, &parsed) != nil || len(parsed.Candidates) == 0 || len(parsed.Candidates[0].Content.Parts) == 0 {
		return "", fmt.Errorf("%w: Gemini returned an empty candidate", ErrTranscribeFailed)
	}
	var sb strings.Builder
	for _, p := range parsed.Candidates[0].Content.Parts {
		sb.WriteString(p.Text)
	}
	return sb.String(), nil
}

func normalizeAudioMime(mt string) string {
	base := strings.TrimSpace(strings.Split(mt, ";")[0])
	switch base {
	case "audio/webm", "audio/ogg", "audio/mp4", "audio/wav", "audio/mpeg", "audio/mp3", "audio/aac", "audio/flac":
		return base
	case "audio/x-wav":
		return "audio/wav"
	case "audio/x-m4a", "audio/m4a":
		return "audio/mp4"
	default:
		return "audio/webm"
	}
}

func stripJSONFences(s string) string {
	s = strings.TrimSpace(s)
	if strings.HasPrefix(s, "```") {
		if idx := strings.Index(s, "\n"); idx >= 0 {
			s = s[idx+1:]
		}
		s = strings.TrimSuffix(strings.TrimSpace(s), "```")
	}
	return strings.TrimSpace(s)
}
