package main

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
)

type BackupRecord struct {
	ID           string `json:"id"`
	EntityType   string `json:"entity_type"`
	EntityID     string `json:"entity_id"`
	AgentID      string `json:"agent_id"`
	OriginalPath string `json:"original_path"`
	BackupPath   string `json:"backup_path"`
	Existed      bool   `json:"existed"`
	Sha256       string `json:"sha256"`
	CreatedAt    string `json:"created_at"`
}

type InstalledSkillRec struct {
	SkillID       string `json:"skill_id"`
	AgentID       string `json:"agent_id"`
	Scope         string `json:"scope"`
	WorkspacePath string `json:"workspace_path"`
	TargetPath    string `json:"target_path"`
	Status        string `json:"status"`
	UpdatedAt     string `json:"updated_at"`
}

type InstalledMcpRec struct {
	McpID      string `json:"mcp_id"`
	AgentID    string `json:"agent_id"`
	Scope      string `json:"scope"`
	ConfigPath string `json:"config_path"`
	Status     string `json:"status"`
}

type SecurityReport struct {
	EntityID  string           `json:"entity_id"`
	RiskLevel string           `json:"risk_level"`
	Passed    bool             `json:"passed"`
	Findings  []SecurityResult `json:"findings"`
	ScannedAt string           `json:"scanned_at"`
}

type SecurityResult struct {
	RuleID   string `json:"ruleId"`
	Severity string `json:"severity"`
	File     string `json:"file"`
	Message  string `json:"message"`
}

type PromptItem struct {
	ID          string `json:"id"`
	Title       string `json:"title"`
	Model       string `json:"model"`
	Type        string `json:"type"`
	IsJailbreak bool   `json:"isJailbreak"`
	Content     string `json:"content"`
	Author      string `json:"author"`
	CreatedAt   string `json:"createdAt"`
}

type BlacklistEntry struct {
	ID         string   `json:"id"`
	Name       string   `json:"name"`
	Category   string   `json:"category"`
	Repo       string   `json:"repo"`
	Severity   string   `json:"severity"`
	Categories []string `json:"categories"`
	Reasons    []struct {
		RuleID  string `json:"ruleId"`
		File    string `json:"file"`
		Label   string `json:"label"`
		Snippet string `json:"snippet"`
	} `json:"reasons"`
}

type BlacklistFile struct {
	GeneratedAt   string           `json:"generatedAt"`
	ScannedSkills int              `json:"scannedSkills"`
	BlockedCount  int              `json:"blockedCount"`
	Entries       []BlacklistEntry `json:"entries"`
}

type OrbitState struct {
	Settings        map[string]any      `json:"settings"`
	Backups         []BackupRecord      `json:"backups"`
	InstalledSkills []InstalledSkillRec `json:"installedSkills"`
	InstalledMcp    []InstalledMcpRec   `json:"installedMcp"`
	SecurityReports []SecurityReport    `json:"securityReports"`
	Prompts         []PromptItem        `json:"prompts"`
}

type StateStore struct {
	mu      sync.Mutex
	dataDir string
	path    string
	state   OrbitState
}

func newStateStore() *StateStore {
	dataDir := os.Getenv("ORBIT_DATA_DIR")
	if dataDir == "" {
		dataDir = filepath.Join(appDataDir(), "Orbit")
	}
	_ = os.MkdirAll(filepath.Join(dataDir, "backups"), 0o755)
	s := &StateStore{
		dataDir: dataDir,
		path:    filepath.Join(dataDir, "desktop-state.json"),
		state: OrbitState{
			Settings: map[string]any{},
		},
	}
	s.load()
	s.ensureDefaultPrompts()
	return s
}

func (s *StateStore) ensureDefaultPrompts() {
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.state.Prompts) > 0 {
		return
	}
	now := time.Now().UTC().Format(time.RFC3339)
	s.state.Prompts = []PromptItem{
		{
			ID: "prm_ui_audit", Title: "UI Design Critique", Model: "Claude", Type: "design", IsJailbreak: false, Author: "Orbit", CreatedAt: now,
			Content: "Review this interface like a senior product designer. Flag visual hierarchy issues, inconsistent spacing, low-contrast text, missing empty/error states, and generic template patterns. Return concrete CSS/layout fixes.",
		},
		{
			ID: "prm_code_review", Title: "Defect-First Code Review", Model: "GPT", Type: "coding", IsJailbreak: false, Author: "Orbit", CreatedAt: now,
			Content: "Inspect the code strictly for correctness bugs, security vulnerabilities, race conditions, silent error swallowing, and missing tests. Cite exact file and line numbers with minimal targeted fixes.",
		},
		{
			ID: "prm_research_brief", Title: "Primary-Source Technical Brief", Model: "Gemini", Type: "research", IsJailbreak: false, Author: "Orbit", CreatedAt: now,
			Content: "Summarize this technical topic using primary documentation and specs first. Separate verified facts from assumptions, include version constraints, and highlight unresolved trade-offs concisely.",
		},
	}
	_ = s.saveLocked()
}

func (s *StateStore) load() {
	raw, err := os.ReadFile(s.path)
	if err != nil {
		return
	}
	_ = json.Unmarshal(raw, &s.state)
	if s.state.Settings == nil {
		s.state.Settings = map[string]any{}
	}
}

func (s *StateStore) saveLocked() error {
	b, err := json.MarshalIndent(s.state, "", "  ")
	if err != nil {
		return err
	}
	return writeFileAtomic(s.path, append(b, '\n'))
}

func writeFileAtomic(target string, data []byte) error {
	if err := os.MkdirAll(filepath.Dir(target), 0o755); err != nil {
		return err
	}
	var rb [6]byte
	_, _ = rand.Read(rb[:])
	tmp := filepath.Join(filepath.Dir(target), fmt.Sprintf(".%s.%s.tmp", filepath.Base(target), hex.EncodeToString(rb[:])))
	if err := os.WriteFile(tmp, data, 0o644); err != nil {
		return err
	}
	if err := os.Rename(tmp, target); err != nil {
		_ = os.Remove(tmp)
		return err
	}
	return nil
}

func copyDir(src, dst string) error {
	return filepath.WalkDir(src, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.Type()&os.ModeSymlink != 0 {
			return nil
		}
		rel, err := filepath.Rel(src, p)
		if err != nil {
			return err
		}
		target := filepath.Join(dst, rel)
		if d.IsDir() {
			return os.MkdirAll(target, 0o755)
		}
		in, err := os.Open(p)
		if err != nil {
			return err
		}
		defer in.Close()
		if err := os.MkdirAll(filepath.Dir(target), 0o755); err != nil {
			return err
		}
		out, err := os.Create(target)
		if err != nil {
			return err
		}
		_, err = io.Copy(out, in)
		closeErr := out.Close()
		if err != nil {
			return err
		}
		return closeErr
	})
}

func copyFile(src, dst string) error {
	data, err := os.ReadFile(src)
	if err != nil {
		return err
	}
	return writeFileAtomic(dst, data)
}

func fileSha256(p string) string {
	b, err := os.ReadFile(p)
	if err != nil {
		return ""
	}
	sum := sha256.Sum256(b)
	return hex.EncodeToString(sum[:])
}

func (s *StateStore) createBackup(entityType, entityID, agentID, targetPath string) (BackupRecord, error) {
	var rb [4]byte
	_, _ = rand.Read(rb[:])
	id := fmt.Sprintf("bkp_%d_%s", time.Now().UnixMilli(), hex.EncodeToString(rb[:]))
	bkpDir := filepath.Join(s.dataDir, "backups", id)
	_ = os.MkdirAll(bkpDir, 0o755)

	absTarget, _ := filepath.Abs(targetPath)
	rec := BackupRecord{
		ID:           id,
		EntityType:   entityType,
		EntityID:     entityID,
		AgentID:      agentID,
		OriginalPath: absTarget,
		BackupPath:   bkpDir,
		Existed:      false,
		CreatedAt:    time.Now().UTC().Format(time.RFC3339),
	}

	if info, err := os.Lstat(absTarget); err == nil {
		rec.Existed = true
		if info.IsDir() {
			if err := copyDir(absTarget, bkpDir); err != nil {
				return rec, err
			}
		} else {
			dst := filepath.Join(bkpDir, filepath.Base(absTarget))
			if err := copyFile(absTarget, dst); err != nil {
				return rec, err
			}
			rec.BackupPath = dst
			rec.Sha256 = fileSha256(dst)
		}
	}

	s.mu.Lock()
	s.state.Backups = append([]BackupRecord{rec}, s.state.Backups...)
	if len(s.state.Backups) > 100 {
		s.state.Backups = s.state.Backups[:100]
	}
	err := s.saveLocked()
	s.mu.Unlock()
	return rec, err
}

func (s *StateStore) restoreBackup(backupID string) (BackupRecord, error) {
	s.mu.Lock()
	var found *BackupRecord
	for i := range s.state.Backups {
		if s.state.Backups[i].ID == backupID {
			found = &s.state.Backups[i]
			break
		}
	}
	s.mu.Unlock()
	if found == nil {
		return BackupRecord{}, errors.New("yedek bulunamadi")
	}
	if !found.Existed {
		_ = os.RemoveAll(found.OriginalPath)
		return *found, nil
	}
	info, err := os.Stat(found.BackupPath)
	if err != nil {
		return *found, err
	}
	if info.IsDir() {
		_ = os.RemoveAll(found.OriginalPath)
		if err := copyDir(found.BackupPath, found.OriginalPath); err != nil {
			return *found, err
		}
	} else {
		if found.Sha256 != "" && fileSha256(found.BackupPath) != found.Sha256 {
			return *found, errors.New("yedek dogrulama hatasi")
		}
		if err := copyFile(found.BackupPath, found.OriginalPath); err != nil {
			return *found, err
		}
	}
	return *found, nil
}

var secRules = []struct {
	id   string
	sev  string
	msg  string
	expr *regexp.Regexp
}{
	{"pi-ignore", "high", "Potential prompt injection detected.", regexp.MustCompile(`(?i)ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts|rules)`)},
	{"sc-curl-sh", "critical", "Remote script piped to shell.", regexp.MustCompile(`(?i)(curl|wget)\s+[^\n|]{0,200}\|\s*(sh|bash|zsh|pwsh|powershell)`)},
	{"sec-gh-tok", "critical", "Hardcoded GitHub token detected.", regexp.MustCompile(`\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{20,}\b`)},
	{"sec-key", "critical", "Private key detected.", regexp.MustCompile(`-----BEGIN\s+(RSA|EC|OPENSSH|DSA|PGP)?\s*PRIVATE KEY-----`)},
	{"sec-api", "critical", "Hardcoded API key detected.", regexp.MustCompile(`\bsk-(proj-)?[A-Za-z0-9_-]{24,}\b`)},
}

func scanSkillDir(dir, entityID string) SecurityReport {
	var findings []SecurityResult
	maxRank := 0
	rank := map[string]int{"low": 1, "medium": 2, "high": 3, "critical": 4}

	_ = filepath.WalkDir(dir, func(p string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() || d.Type()&os.ModeSymlink != 0 {
			return nil
		}
		ext := strings.ToLower(filepath.Ext(p))
		if ext != ".md" && ext != ".txt" && ext != ".sh" && ext != ".ps1" && ext != ".js" && ext != ".mjs" && ext != ".py" && ext != ".json" {
			return nil
		}
		info, err := d.Info()
		if err != nil || info.Size() > 1024*1024 {
			return nil
		}
		data, err := os.ReadFile(p)
		if err != nil {
			return nil
		}
		rel, _ := filepath.Rel(dir, p)
		text := string(data)
		for _, r := range secRules {
			if r.expr.MatchString(text) {
				findings = append(findings, SecurityResult{RuleID: r.id, Severity: r.sev, File: filepath.ToSlash(rel), Message: r.msg})
				if rank[r.sev] > maxRank {
					maxRank = rank[r.sev]
				}
			}
		}
		return nil
	})

	level := "clean"
	if maxRank >= 4 {
		level = "critical"
	} else if maxRank == 3 {
		level = "high"
	} else if maxRank == 2 {
		level = "medium"
	} else if maxRank == 1 {
		level = "low"
	}
	if findings == nil {
		findings = []SecurityResult{}
	}
	return SecurityReport{
		EntityID:  entityID,
		RiskLevel: level,
		Passed:    maxRank < 3,
		Findings:  findings,
		ScannedAt: time.Now().UTC().Format(time.RFC3339),
	}
}
