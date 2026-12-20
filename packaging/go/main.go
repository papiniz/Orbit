package main

import (
	"bytes"
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/jchv/go-webview2"
)

//go:embed ui/*
var embeddedUI embed.FS

//go:embed catalog/*
var embeddedCatalog embed.FS

var safeIDRe = regexp.MustCompile(`^[a-zA-Z0-9][a-zA-Z0-9._-]{0,80}$`)

type SkillIndexEntry struct {
	ID                    string `json:"id"`
	Name                  string `json:"name"`
	Category              string `json:"category"`
	Subcategory           string `json:"subcategory"`
	Path                  string `json:"path"`
	Repo                  string `json:"repo"`
	SourcePath            string `json:"sourcePath"`
	License               string `json:"license"`
	SecurityRisk          string `json:"securityRisk"`
	SecurityFindingsCount int    `json:"securityFindingsCount"`
	Description           string `json:"description"`
}

type SkillIndexFile struct {
	TotalSkills int               `json:"totalSkills"`
	Skills      []SkillIndexEntry `json:"skills"`
}

type CollectionDef struct {
	ID                  string   `json:"id"`
	Name                string   `json:"name"`
	Description         string   `json:"description"`
	Category            string   `json:"category"`
	SkillIDs            []string `json:"skillIds"`
	RecommendedMcpIDs   []string `json:"recommendedMcpIds"`
	TargetRoles         []string `json:"targetRoles"`
	AvailableSkillCount int      `json:"availableSkillCount"`
}

type McpDef struct {
	ID                 string   `json:"id"`
	Name               string   `json:"name"`
	Description        string   `json:"description"`
	Category           string   `json:"category"`
	Repository         string   `json:"repository"`
	Publisher          string   `json:"publisher"`
	Version            string   `json:"version"`
	License            string   `json:"license"`
	InstallMethod      string   `json:"installMethod"`
	Transport          string   `json:"transport"`
	Command            string   `json:"command"`
	Args               []string `json:"args"`
	URL                string   `json:"url"`
	Dependencies       []string `json:"dependencies"`
	Permissions        []string `json:"permissions"`
	CompatibleAgents   []string `json:"compatibleAgents"`
	VerificationStatus string   `json:"verificationStatus"`
	Installed          bool     `json:"installed"`
}

type InstallProgress struct {
	State            string `json:"state"`
	SourceDir        string `json:"sourceDir"`
	TargetDir        string `json:"targetDir"`
	AlreadyInstalled bool   `json:"alreadyInstalled"`
	TotalFiles       int    `json:"totalFiles"`
	CopiedFiles      int    `json:"copiedFiles"`
	RemainingFiles   int    `json:"remainingFiles"`
	TotalBytes       int64  `json:"totalBytes"`
	CopiedBytes      int64  `json:"copiedBytes"`
	RemainingBytes   int64  `json:"remainingBytes"`
	Percent          int    `json:"percent"`
	EtaSeconds       int    `json:"etaSeconds"`
	CurrentFile      string `json:"currentFile"`
	Error            string `json:"error"`
}

type PluginDef struct {
	ID          string   `json:"id"`
	Name        string   `json:"name"`
	Version     string   `json:"version"`
	Author      string   `json:"author"`
	Description string   `json:"description"`
	Category    string   `json:"category"`
	Tags        []string `json:"tags"`
	Skills      []string `json:"skills"`
	Kind        string   `json:"kind"`
	Installed   bool     `json:"installed"`
}

type AppServer struct {
	orbitRoot   string
	store       *StateStore
	skills      []SkillIndexEntry
	skillsByID  map[string]SkillIndexEntry
	collections []CollectionDef
	mcpServers  []McpDef
	plugins     []PluginDef
	apps        []AppStoreItem
	blacklist   BlacklistFile
	blockedIDs  map[string]BlacklistEntry
	zipStore    mktZipStore
	instMu      sync.Mutex
	instProg    InstallProgress
}

func resolveOrbitRoot() string {
	if env := os.Getenv("ORBIT_ROOT"); env != "" && exists(filepath.Join(env, "marketplace", "skills")) {
		return env
	}
	appOrbit := filepath.Join(appDataDir(), "Orbit")
	if exists(filepath.Join(appOrbit, "marketplace", "skills", "_index.json")) {
		return appOrbit
	}
	exe, _ := os.Executable()
	exeDir := filepath.Dir(exe)
	cwd, _ := os.Getwd()
	candidates := []string{exeDir, cwd, filepath.Dir(exeDir), filepath.Join(homeDir(), "Desktop", "Orbit")}
	for _, c := range candidates {
		if exists(filepath.Join(c, "marketplace", "skills")) {
			return c
		}
	}
	return exeDir
}

func resolveMarketplaceSource() string {
	exe, _ := os.Executable()
	exeDir := filepath.Dir(exe)
	cwd, _ := os.Getwd()
	candidates := []string{
		filepath.Join(exeDir, "marketplace"),
		filepath.Join(cwd, "marketplace"),
		filepath.Join(filepath.Dir(exeDir), "marketplace"),
		filepath.Join(homeDir(), "Desktop", "Orbit", "marketplace"),
	}
	for _, c := range candidates {
		if exists(filepath.Join(c, "skills", "_index.json")) {
			return c
		}
	}
	return ""
}

func (a *AppServer) getInstallStatus() InstallProgress {
	targetRoot := a.store.dataDir
	targetMkt := filepath.Join(targetRoot, "marketplace")
	a.instMu.Lock()
	p := a.instProg
	a.instMu.Unlock()
	if p.State == "" {
		p.State = "idle"
	}
	p.TargetDir = targetMkt
	hasZip := exists(filepath.Join(targetRoot, "marketplace.zip"))
	hasDisk := exists(filepath.Join(targetMkt, "skills", "_index.json")) && a.installMarkerExists()
	p.AlreadyInstalled = (hasZip || hasDisk) && len(a.skills) > 0
	if p.SourceDir == "" {
		if hasZip {
			p.SourceDir = filepath.Join(targetRoot, "marketplace.zip")
		} else if info, ok := readSFXFooter(); ok {
			p.SourceDir = "Orbit.exe (embedded)"
			if p.TotalFiles == 0 {
				p.TotalFiles = info.TotalFiles
				p.TotalBytes = info.TotalBytes
				p.RemainingFiles = info.TotalFiles
				p.RemainingBytes = info.TotalBytes
			}
		} else if src := resolveMarketplaceSource(); src != "" {
			p.SourceDir = src
		} else if defaultMarketplaceBaseURL() != "" {
			p.SourceDir = "Cloudflare R2"
			if p.TotalFiles == 0 {
				p.TotalFiles = remoteMktFiles
				p.TotalBytes = remoteMktGzSize
				p.RemainingFiles = remoteMktFiles
				p.RemainingBytes = remoteMktGzSize
			}
		}
	}
	return p
}

func (a *AppServer) installMarkerExists() bool {
	return exists(filepath.Join(a.store.dataDir, "marketplace", ".orbit-installed"))
}

func (a *AppServer) startMarketplaceInstall() InstallProgress {
	a.instMu.Lock()
	if a.instProg.State == "scanning" || a.instProg.State == "copying" {
		p := a.instProg
		a.instMu.Unlock()
		return p
	}
	dst := filepath.Join(a.store.dataDir, "marketplace")
	if info, ok := readSFXFooter(); ok {
		a.instProg = InstallProgress{
			State:          "copying",
			SourceDir:      "Orbit.exe (embedded)",
			TargetDir:      dst,
			TotalFiles:     info.TotalFiles,
			RemainingFiles: info.TotalFiles,
			TotalBytes:     info.TotalBytes,
			RemainingBytes: info.TotalBytes,
		}
		a.instMu.Unlock()
		go func() {
			err := extractSFXArchive(info, dst, func(copiedFiles int, copiedBytes int64, eta int, current string) {
				pct := 100
				if info.TotalBytes > 0 {
					pct = int((copiedBytes * 100) / info.TotalBytes)
					if pct > 99 && copiedFiles < info.TotalFiles {
						pct = 99
					}
				}
				remFiles := info.TotalFiles - copiedFiles
				if remFiles < 0 {
					remFiles = 0
				}
				remBytes := info.TotalBytes - copiedBytes
				if remBytes < 0 {
					remBytes = 0
				}
				a.instMu.Lock()
				a.instProg.CopiedFiles = copiedFiles
				a.instProg.RemainingFiles = remFiles
				a.instProg.CopiedBytes = copiedBytes
				a.instProg.RemainingBytes = remBytes
				a.instProg.Percent = pct
				a.instProg.EtaSeconds = eta
				a.instProg.CurrentFile = current
				a.instMu.Unlock()
			})
			if err != nil {
				a.instMu.Lock()
				a.instProg.State = "error"
				a.instProg.Error = err.Error()
				a.instMu.Unlock()
				return
			}
			_ = os.WriteFile(filepath.Join(dst, ".orbit-installed"), []byte(time.Now().UTC().Format(time.RFC3339)+"\n"), 0o644)
			a.orbitRoot = a.store.dataDir
			a.loadCatalogs()
			a.instMu.Lock()
			a.instProg.State = "done"
			a.instProg.Percent = 100
			a.instProg.CopiedFiles = info.TotalFiles
			a.instProg.RemainingFiles = 0
			a.instProg.CopiedBytes = info.TotalBytes
			a.instProg.RemainingBytes = 0
			a.instProg.EtaSeconds = 0
			a.instProg.AlreadyInstalled = true
			a.instMu.Unlock()
		}()
		return a.getInstallStatus()
	}
	src := resolveMarketplaceSource()
	if src == "" && defaultMarketplaceBaseURL() != "" {
		a.instProg = InstallProgress{
			State:          "copying",
			SourceDir:      "Cloudflare R2",
			TargetDir:      filepath.Join(a.store.dataDir, "marketplace.zip"),
			TotalFiles:     remoteMktFiles,
			RemainingFiles: remoteMktFiles,
			TotalBytes:     remoteMktGzSize,
			RemainingBytes: remoteMktGzSize,
		}
		a.instMu.Unlock()
		go func() {
			mf, err := downloadMarketplaceZip(a.store.dataDir, func(pct, copiedFiles int, copiedBytes, totalBytes int64, eta int, current string) {
				remFiles := remoteMktFiles - copiedFiles
				if remFiles < 0 {
					remFiles = 0
				}
				remBytes := totalBytes - copiedBytes
				if remBytes < 0 {
					remBytes = 0
				}
				a.instMu.Lock()
				a.instProg.CopiedFiles = copiedFiles
				a.instProg.RemainingFiles = remFiles
				a.instProg.TotalBytes = totalBytes
				a.instProg.CopiedBytes = copiedBytes
				a.instProg.RemainingBytes = remBytes
				a.instProg.Percent = pct
				a.instProg.EtaSeconds = eta
				a.instProg.CurrentFile = current
				a.instMu.Unlock()
			})
			if err != nil {
				a.instMu.Lock()
				a.instProg.State = "error"
				a.instProg.Error = err.Error()
				a.instMu.Unlock()
				return
			}
			a.loadCatalogs()
			a.instMu.Lock()
			a.instProg.State = "done"
			a.instProg.Percent = 100
			a.instProg.TotalFiles = mf.Files
			a.instProg.CopiedFiles = mf.Files
			a.instProg.RemainingFiles = 0
			a.instProg.TotalBytes = mf.archiveSize()
			a.instProg.CopiedBytes = mf.archiveSize()
			a.instProg.RemainingBytes = 0
			a.instProg.EtaSeconds = 0
			a.instProg.AlreadyInstalled = true
			a.instMu.Unlock()
		}()
		return a.getInstallStatus()
	}
	if src != "" {
		a.orbitRoot = filepath.Dir(src)
		a.loadCatalogs()
		a.instProg = InstallProgress{
			State:            "done",
			SourceDir:        src,
			TargetDir:        src,
			Percent:          100,
			AlreadyInstalled: true,
		}
		p := a.instProg
		a.instMu.Unlock()
		return p
	}
	if src == "" {
		a.instProg = InstallProgress{State: "error", TargetDir: dst, Error: "marketplace klasoru bulunamadi"}
		p := a.instProg
		a.instMu.Unlock()
		return p
	}
	a.instProg = InstallProgress{State: "scanning", SourceDir: src, TargetDir: dst}
	a.instMu.Unlock()

	go func() {
		var files []string
		var totalBytes int64
		_ = filepath.WalkDir(src, func(p string, d fs.DirEntry, err error) error {
			if err != nil || d.IsDir() || d.Type()&os.ModeSymlink != 0 {
				return nil
			}
			info, err := d.Info()
			if err != nil {
				return nil
			}
			files = append(files, p)
			totalBytes += info.Size()
			return nil
		})

		totalFiles := len(files)
		start := time.Now()
		a.instMu.Lock()
		a.instProg.State = "copying"
		a.instProg.TotalFiles = totalFiles
		a.instProg.RemainingFiles = totalFiles
		a.instProg.TotalBytes = totalBytes
		a.instProg.RemainingBytes = totalBytes
		a.instMu.Unlock()

		var copiedFiles int
		var copiedBytes int64
		buf := make([]byte, 64*1024)

		for _, srcFile := range files {
			rel, err := filepath.Rel(src, srcFile)
			if err != nil {
				continue
			}
			dstFile := filepath.Join(dst, rel)
			samePath := strings.EqualFold(filepath.Clean(srcFile), filepath.Clean(dstFile))
			if !samePath {
				_ = os.MkdirAll(filepath.Dir(dstFile), 0o755)
				in, err := os.Open(srcFile)
				if err == nil {
					out, err2 := os.Create(dstFile)
					if err2 == nil {
						n, _ := io.CopyBuffer(out, in, buf)
						_ = out.Close()
						copiedBytes += n
					}
					_ = in.Close()
				}
			} else if info, err := os.Stat(srcFile); err == nil {
				copiedBytes += info.Size()
			}
			copiedFiles++

			if copiedFiles%25 == 0 || copiedFiles == totalFiles {
				elapsed := time.Since(start).Seconds()
				eta := 0
				if elapsed > 0.4 && copiedBytes > 0 && totalBytes > copiedBytes {
					rate := float64(copiedBytes) / elapsed
					if rate > 0 {
						eta = int(float64(totalBytes-copiedBytes) / rate)
					}
				}
				pct := 100
				if totalBytes > 0 {
					pct = int((copiedBytes * 100) / totalBytes)
					if pct > 99 && copiedFiles < totalFiles {
						pct = 99
					}
				}
				remBytes := totalBytes - copiedBytes
				if remBytes < 0 {
					remBytes = 0
				}
				a.instMu.Lock()
				a.instProg.CopiedFiles = copiedFiles
				a.instProg.RemainingFiles = totalFiles - copiedFiles
				a.instProg.CopiedBytes = copiedBytes
				a.instProg.RemainingBytes = remBytes
				a.instProg.Percent = pct
				a.instProg.EtaSeconds = eta
				a.instProg.CurrentFile = filepath.ToSlash(rel)
				a.instMu.Unlock()
			}
		}

		_ = os.WriteFile(filepath.Join(dst, ".orbit-installed"), []byte(time.Now().UTC().Format(time.RFC3339)+"\n"), 0o644)
		a.orbitRoot = a.store.dataDir
		a.loadCatalogs()
		a.instMu.Lock()
		a.instProg.State = "done"
		a.instProg.Percent = 100
		a.instProg.RemainingFiles = 0
		a.instProg.RemainingBytes = 0
		a.instProg.EtaSeconds = 0
		a.instProg.AlreadyInstalled = true
		a.instMu.Unlock()
	}()

	return a.getInstallStatus()
}

func newAppServer() *AppServer {
	root := resolveOrbitRoot()
	store := newStateStore()
	app := &AppServer{
		orbitRoot:  root,
		store:      store,
		skillsByID: map[string]SkillIndexEntry{},
		blockedIDs: map[string]BlacklistEntry{},
	}
	app.loadCatalogs()
	return app
}

func (a *AppServer) readCatalogFile(diskRel, embedPath string) []byte {
	diskPath := filepath.Join(a.orbitRoot, diskRel)
	if b, err := os.ReadFile(diskPath); err == nil {
		return b
	}
	b, _ := embeddedCatalog.ReadFile(embedPath)
	return b
}

func (a *AppServer) loadCatalogs() {
	var idxEmb, idxDisk SkillIndexFile
	if b, err := embeddedCatalog.ReadFile("catalog/skills_index.json"); err == nil && len(b) > 0 {
		_ = json.Unmarshal(b, &idxEmb)
	}
	if b, err := os.ReadFile(filepath.Join(a.orbitRoot, "marketplace", "skills", "_index.json")); err == nil && len(b) > 0 {
		_ = json.Unmarshal(b, &idxDisk)
	}
	idx := idxEmb
	if len(idxDisk.Skills) > len(idxEmb.Skills) {
		idx = idxDisk
	}
	a.skills = idx.Skills
	a.skillsByID = make(map[string]SkillIndexEntry, len(a.skills))
	for _, s := range a.skills {
		a.skillsByID[s.ID] = s
	}

	var cols []CollectionDef
	if b := a.readCatalogFile(filepath.Join("marketplace", "collections", "catalog.json"), "catalog/collections_catalog.json"); len(b) > 0 {
		_ = json.Unmarshal(b, &cols)
	}
	for i := range cols {
		count := 0
		for _, id := range cols[i].SkillIDs {
			if _, ok := a.skillsByID[id]; ok {
				count++
			}
		}
		cols[i].AvailableSkillCount = count
	}
	a.collections = cols

	var mcpsEmb, mcpsDisk []McpDef
	if b, err := embeddedCatalog.ReadFile("catalog/mcp_catalog.json"); err == nil && len(b) > 0 {
		_ = json.Unmarshal(b, &mcpsEmb)
	}
	if b, err := os.ReadFile(filepath.Join(a.orbitRoot, "marketplace", "mcp", "catalog.json")); err == nil && len(b) > 0 {
		_ = json.Unmarshal(b, &mcpsDisk)
	}
	if len(mcpsDisk) > len(mcpsEmb) {
		a.mcpServers = mcpsDisk
	} else {
		a.mcpServers = mcpsEmb
	}

	var plEmb, plDisk []PluginDef
	if b, err := embeddedCatalog.ReadFile("catalog/plugins_catalog.json"); err == nil && len(b) > 0 {
		_ = json.Unmarshal(b, &plEmb)
	}
	if b, err := os.ReadFile(filepath.Join(a.orbitRoot, "marketplace", "plugins", "catalog.json")); err == nil && len(b) > 0 {
		_ = json.Unmarshal(b, &plDisk)
	}
	if len(plDisk) > len(plEmb) {
		a.plugins = plDisk
	} else {
		a.plugins = plEmb
	}
	a.loadAppStore()

	var bl BlacklistFile
	if b := a.readCatalogFile(filepath.Join("marketplace", "security", "blacklist.json"), "catalog/blacklist.json"); len(b) > 0 {
		_ = json.Unmarshal(b, &bl)
	}
	a.blacklist = bl
	for _, entry := range bl.Entries {
		a.blockedIDs[entry.ID] = entry
	}
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func readBody(r *http.Request) map[string]any {
	out := map[string]any{}
	if r.Body == nil {
		return out
	}
	defer r.Body.Close()
	_ = json.NewDecoder(http.MaxBytesReader(nil, r.Body, 1<<20)).Decode(&out)
	return out
}

func asString(m map[string]any, key string) string {
	v, ok := m[key]
	if !ok || v == nil {
		return ""
	}
	if s, ok := v.(string); ok {
		return s
	}
	return fmt.Sprintf("%v", v)
}

func asStringSlice(m map[string]any, key string) []string {
	v, ok := m[key]
	if !ok || v == nil {
		return nil
	}
	arr, ok := v.([]any)
	if !ok {
		return nil
	}
	out := make([]string, 0, len(arr))
	for _, x := range arr {
		if s, ok := x.(string); ok && s != "" {
			out = append(out, s)
		}
	}
	return out
}

func (a *AppServer) skillDiskDir(s SkillIndexEntry) string {
	return filepath.Join(a.orbitRoot, "marketplace", "skills", filepath.FromSlash(s.Path))
}

func (a *AppServer) isSkillInstalled(skillID string) bool {
	a.store.mu.Lock()
	defer a.store.mu.Unlock()
	for _, rec := range a.store.state.InstalledSkills {
		if rec.SkillID == skillID && rec.Status == "installed" {
			return true
		}
	}
	return false
}

func (a *AppServer) isMcpInstalled(mcpID string) bool {
	a.store.mu.Lock()
	defer a.store.mu.Unlock()
	for _, rec := range a.store.state.InstalledMcp {
		if rec.McpID == mcpID && rec.Status == "configured" {
			return true
		}
	}
	return false
}

func (a *AppServer) installSkillToAgent(skillID, agentID, scope, workspacePath string) map[string]any {
	if !safeIDRe.MatchString(skillID) {
		return map[string]any{"ok": false, "skillId": skillID, "agentId": agentID, "error": "gecersiz skill id"}
	}
	if _, blocked := a.blockedIDs[skillID]; blocked {
		return map[string]any{"ok": false, "skillId": skillID, "agentId": agentID, "error": "kara listede engellendi"}
	}
	entry, ok := a.skillsByID[skillID]
	if !ok {
		return map[string]any{"ok": false, "skillId": skillID, "agentId": agentID, "error": "skill katalogda bulunamadi"}
	}
	srcDir := a.skillDiskDir(entry)
	var cleanupStage string
	if !exists(filepath.Join(srcDir, "SKILL.md")) {
		zp := a.marketplaceZipPath()
		if zp == "" || !a.zipStore.hasSkill(zp, entry.Path) {
			return map[string]any{"ok": false, "skillId": skillID, "agentId": agentID, "error": "marketplace paketi bulunamadi"}
		}
		stageDir, err := os.MkdirTemp("", "orbit-skill-*")
		if err != nil {
			return map[string]any{"ok": false, "skillId": skillID, "agentId": agentID, "error": err.Error()}
		}
		cleanupStage = stageDir
		defer os.RemoveAll(cleanupStage)
		if !a.zipStore.extractSkill(zp, entry.Path, stageDir) {
			return map[string]any{"ok": false, "skillId": skillID, "agentId": agentID, "error": "skill arsivden cikarilamadi"}
		}
		srcDir = stageDir
	}
	agent, ok := findAgent(agentID)
	if !ok {
		return map[string]any{"ok": false, "skillId": skillID, "agentId": agentID, "error": "arac bulunamadi"}
	}
	var targetDir string
	if scope == "workspace" {
		if !agent.Capabilities.WorkspaceSkills || workspacePath == "" {
			return map[string]any{"ok": false, "skillId": skillID, "agentId": agentID, "error": "proje klasoru gerekli veya desteklenmiyor"}
		}
		targetDir = filepath.Join(workspacePath, filepath.FromSlash(agent.Paths.WorkspaceSkillsRel), skillID)
	} else {
		scope = "global"
		if !agent.Capabilities.GlobalSkills || agent.Paths.GlobalSkillsDir == "" {
			return map[string]any{"ok": false, "skillId": skillID, "agentId": agentID, "error": "global kurulum desteklenmiyor"}
		}
		targetDir = filepath.Join(agent.Paths.GlobalSkillsDir, skillID)
	}

	report := scanSkillDir(srcDir, skillID)
	if !report.Passed {
		return map[string]any{"ok": false, "skillId": skillID, "agentId": agentID, "error": "guvenlik taramasi kurulumu durdurdu (" + report.RiskLevel + ")"}
	}

	bkp, err := a.store.createBackup("skill", skillID, agentID, targetDir)
	if err != nil {
		return map[string]any{"ok": false, "skillId": skillID, "agentId": agentID, "error": err.Error()}
	}
	_ = os.RemoveAll(targetDir)
	if err := copyDir(srcDir, targetDir); err != nil || !exists(filepath.Join(targetDir, "SKILL.md")) {
		_, _ = a.store.restoreBackup(bkp.ID)
		msg := "kurulum hatasi"
		if err != nil {
			msg = err.Error()
		}
		return map[string]any{"ok": false, "skillId": skillID, "agentId": agentID, "error": msg}
	}

	now := time.Now().UTC().Format(time.RFC3339)
	a.store.mu.Lock()
	updated := false
	for i := range a.store.state.InstalledSkills {
		r := &a.store.state.InstalledSkills[i]
		if r.SkillID == skillID && r.AgentID == agentID && r.Scope == scope && r.WorkspacePath == workspacePath {
			r.Status = "installed"
			r.TargetPath = targetDir
			r.UpdatedAt = now
			updated = true
			break
		}
	}
	if !updated {
		a.store.state.InstalledSkills = append(a.store.state.InstalledSkills, InstalledSkillRec{
			SkillID: skillID, AgentID: agentID, Scope: scope, WorkspacePath: workspacePath,
			TargetPath: targetDir, Status: "installed", UpdatedAt: now,
		})
	}
	_ = a.store.saveLocked()
	a.store.mu.Unlock()

	return map[string]any{"ok": true, "skillId": skillID, "agentId": agentID, "scope": scope, "targetPath": targetDir, "backupId": bkp.ID}
}

func (a *AppServer) removeSkillFromAgent(skillID, agentID, scope, workspacePath string) (map[string]any, error) {
	if !safeIDRe.MatchString(skillID) {
		return nil, errors.New("gecersiz skill id")
	}
	agent, ok := findAgent(agentID)
	if !ok {
		return nil, errors.New("arac bulunamadi")
	}
	var targetDir string
	if scope == "workspace" {
		targetDir = filepath.Join(workspacePath, filepath.FromSlash(agent.Paths.WorkspaceSkillsRel), skillID)
	} else {
		targetDir = filepath.Join(agent.Paths.GlobalSkillsDir, skillID)
	}
	bkpID := ""
	if exists(targetDir) {
		bkp, err := a.store.createBackup("skill", skillID, agentID, targetDir)
		if err != nil {
			return nil, err
		}
		bkpID = bkp.ID
		_ = os.RemoveAll(targetDir)
	}
	a.store.mu.Lock()
	for i := range a.store.state.InstalledSkills {
		r := &a.store.state.InstalledSkills[i]
		if r.SkillID == skillID && r.AgentID == agentID && r.Scope == scope {
			r.Status = "removed"
		}
	}
	_ = a.store.saveLocked()
	a.store.mu.Unlock()
	return map[string]any{"ok": true, "skillId": skillID, "agentId": agentID, "backupId": bkpID}, nil
}

func (a *AppServer) configureMcp(mcpID, agentID, scope, workspacePath string) (map[string]any, error) {
	var server *McpDef
	for i := range a.mcpServers {
		if a.mcpServers[i].ID == mcpID {
			server = &a.mcpServers[i]
			break
		}
	}
	if server == nil {
		return nil, errors.New("baglanti bulunamadi")
	}
	agent, ok := findAgent(agentID)
	if !ok || !agent.Capabilities.Mcp {
		return nil, errors.New("bu arac otomatik baglanti ayarini desteklemiyor")
	}
	cfgPath := agent.Paths.GlobalMcpConfigPath
	if scope == "workspace" && agent.Paths.WorkspaceMcpConfigPath != "" {
		cfgPath = filepath.Join(workspacePath, filepath.FromSlash(agent.Paths.WorkspaceMcpConfigPath))
	}
	if cfgPath == "" {
		return nil, errors.New("arac icin ayar dosyasi yolu tanimli degil")
	}
	bkp, err := a.store.createBackup("mcp-config", mcpID, agentID, cfgPath)
	if err != nil {
		return nil, err
	}
	cur, err := readJSONMap(cfgPath)
	if err != nil {
		return nil, err
	}
	args := server.Args
	if server.ID == "orbit-core" {
		args = []string{filepath.Join(a.orbitRoot, "adapters", "mcp", "server.mjs")}
	}
	if agent.McpContainer == "opencode" {
		if _, ok := cur["$schema"]; !ok {
			cur["$schema"] = "https://opencode.ai/config.json"
		}
		mcpMap, _ := cur["mcp"].(map[string]any)
		if mcpMap == nil {
			mcpMap = map[string]any{}
		}
		srvMap, _ := mcpMap["servers"].(map[string]any)
		if srvMap == nil {
			srvMap = map[string]any{}
		}
		if server.URL != "" {
			srvMap[mcpID] = map[string]any{"type": "remote", "url": server.URL}
		} else {
			cmdArr := append([]string{server.Command}, args...)
			srvMap[mcpID] = map[string]any{"type": "local", "command": cmdArr}
		}
		mcpMap["servers"] = srvMap
		cur["mcp"] = mcpMap
	} else {
		key := agent.McpContainer
		if key == "" {
			key = "mcpServers"
		}
		srvMap, _ := cur[key].(map[string]any)
		if srvMap == nil {
			srvMap = map[string]any{}
		}
		if server.URL != "" {
			srvMap[mcpID] = map[string]any{"url": server.URL}
		} else {
			srvMap[mcpID] = map[string]any{"command": server.Command, "args": args}
		}
		cur[key] = srvMap
	}
	encoded, _ := json.MarshalIndent(cur, "", "  ")
	if err := writeFileAtomic(cfgPath, append(encoded, '\n')); err != nil {
		_, _ = a.store.restoreBackup(bkp.ID)
		return nil, err
	}
	a.store.mu.Lock()
	a.store.state.InstalledMcp = append(a.store.state.InstalledMcp, InstalledMcpRec{
		McpID: mcpID, AgentID: agentID, Scope: scope, ConfigPath: cfgPath, Status: "configured",
	})
	_ = a.store.saveLocked()
	a.store.mu.Unlock()
	return map[string]any{"ok": true, "mcpId": mcpID, "agentId": agentID, "configPath": cfgPath, "backupId": bkp.ID}, nil
}

func (a *AppServer) handler() http.Handler {
	uiFS, _ := fs.Sub(embeddedUI, "ui")
	fileServer := http.FileServer(http.FS(uiFS))

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		p := r.URL.Path
		if !strings.HasPrefix(p, "/api/") {
			if p == "/" {
				raw, _ := fs.ReadFile(uiFS, "index.html")
				w.Header().Set("Content-Type", "text/html; charset=utf-8")
				_, _ = w.Write(raw)
				return
			}
			fileServer.ServeHTTP(w, r)
			return
		}

		switch {
		case r.Method == "GET" && p == "/api/overview":
			agents := detectAllAgents()
			detCount := 0
			for _, ag := range agents {
				if ag.Detected {
					detCount++
				}
			}
			instSkills := 0
			for _, s := range a.skills {
				if a.isSkillInstalled(s.ID) {
					instSkills++
				}
			}
			instMcp := 0
			for _, m := range a.mcpServers {
				if a.isMcpInstalled(m.ID) {
					instMcp++
				}
			}
			writeJSON(w, 200, map[string]any{
				"agents": map[string]any{"total": len(agents), "detected": detCount, "list": agents},
				"skills": map[string]any{"total": len(a.skills), "installed": instSkills},
				"mcp":    map[string]any{"total": len(a.mcpServers), "configured": instMcp},
			})

		case r.Method == "GET" && p == "/api/agents":
			writeJSON(w, 200, map[string]any{"agents": detectAllAgents()})

		case r.Method == "POST" && strings.HasPrefix(p, "/api/agents/") && strings.HasSuffix(p, "/check"):
			id := strings.TrimSuffix(strings.TrimPrefix(p, "/api/agents/"), "/check")
			ag, ok := findAgent(id)
			if !ok {
				writeJSON(w, 404, map[string]any{"error": "arac bulunamadi"})
				return
			}
			checks := []map[string]any{
				{"name": "agent-detected", "ok": ag.Detected, "detail": firstNonEmpty(ag.InstallPath, "kurulu degil")},
			}
			if ag.Paths.GlobalSkillsDir != "" {
				checks = append(checks, map[string]any{"name": "global-skills-dir", "ok": exists(ag.Paths.GlobalSkillsDir), "detail": ag.Paths.GlobalSkillsDir})
			}
			if ag.Paths.GlobalMcpConfigPath != "" && strings.HasSuffix(ag.Paths.GlobalMcpConfigPath, ".json") && exists(ag.Paths.GlobalMcpConfigPath) {
				_, err := readJSONMap(ag.Paths.GlobalMcpConfigPath)
				checks = append(checks, map[string]any{"name": "global-mcp-json-valid", "ok": err == nil, "detail": ag.Paths.GlobalMcpConfigPath})
			}
			writeJSON(w, 200, map[string]any{"agentId": ag.ID, "name": ag.Name, "detected": ag.Detected, "health": map[string]any{"checks": checks}})

		case r.Method == "GET" && p == "/api/skills":
			q := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("q")))
			cat := r.URL.Query().Get("category")
			repo := strings.ToLower(r.URL.Query().Get("repo"))
			risk := r.URL.Query().Get("risk")

			catCounts := map[string]int{}
			repoCounts := map[string]int{}
			var filtered []map[string]any
			for _, s := range a.skills {
				catCounts[s.Category]++
				if s.Repo != "" {
					repoCounts[s.Repo]++
				}
				if cat != "" && s.Category != cat {
					continue
				}
				if repo != "" && !strings.Contains(strings.ToLower(s.Repo), repo) {
					continue
				}
				if risk != "" && s.SecurityRisk != risk {
					continue
				}
				if q != "" && !strings.Contains(strings.ToLower(s.ID+" "+s.Name+" "+s.Description+" "+s.Subcategory), q) {
					continue
				}
				filtered = append(filtered, map[string]any{
					"id": s.ID, "name": s.Name, "category": s.Category, "subcategory": s.Subcategory,
					"description": s.Description, "sourceRepository": "https://github.com/" + s.Repo,
					"license": s.License, "securityStatus": s.SecurityRisk,
					"installed": a.isSkillInstalled(s.ID),
				})
			}
			if filtered == nil {
				filtered = []map[string]any{}
			}
			cats := sortCounts(catCounts)
			repos := sortCounts(repoCounts)
			writeJSON(w, 200, map[string]any{
				"skills": filtered,
				"facets": map[string]any{"total": len(a.skills), "categories": cats, "repositories": repos},
			})

		case r.Method == "GET" && strings.HasPrefix(p, "/api/skills/"):
			id := strings.TrimPrefix(p, "/api/skills/")
			entry, ok := a.skillsByID[id]
			if !ok {
				writeJSON(w, 404, map[string]any{"error": "yetenek bulunamadi"})
				return
			}
			diskDir := a.skillDiskDir(entry)
			skillMd := ""
			if b, err := os.ReadFile(filepath.Join(diskDir, "SKILL.md")); err == nil {
				skillMd = string(b)
			} else if zp := a.marketplaceZipPath(); zp != "" {
				if zb, ok := a.zipStore.readSkillFile(zp, entry.Path, "SKILL.md"); ok {
					skillMd = string(zb)
				} else {
					skillMd = entry.Description
				}
			} else {
				skillMd = entry.Description
			}
			manifest := map[string]any{"source_path": entry.SourcePath}
			commit := ""
			if b, err := os.ReadFile(filepath.Join(diskDir, "manifest.json")); err == nil {
				_ = json.Unmarshal(b, &manifest)
				if c, ok := manifest["source_commit"].(string); ok {
					commit = c
				}
			} else if zp := a.marketplaceZipPath(); zp != "" {
				if zb, ok := a.zipStore.readSkillFile(zp, entry.Path, "manifest.json"); ok {
					_ = json.Unmarshal(zb, &manifest)
					if c, ok := manifest["source_commit"].(string); ok {
						commit = c
					}
				}
			}
			var insts []InstalledSkillRec
			a.store.mu.Lock()
			for _, rec := range a.store.state.InstalledSkills {
				if rec.SkillID == id {
					insts = append(insts, rec)
				}
			}
			a.store.mu.Unlock()
			writeJSON(w, 200, map[string]any{
				"id": entry.ID, "name": entry.Name, "category": entry.Category, "subcategory": entry.Subcategory,
				"description": entry.Description, "sourceRepository": "https://github.com/" + entry.Repo,
				"sourceCommit": commit, "license": entry.License, "securityStatus": entry.SecurityRisk,
				"manifest": manifest, "skillMd": skillMd, "installations": insts,
			})

		case r.Method == "POST" && p == "/api/skills/install":
			body := readBody(r)
			skillID := asString(body, "skillId")
			agentIDs := asStringSlice(body, "agentIds")
			if len(agentIDs) == 0 && asString(body, "agentId") != "" {
				agentIDs = []string{asString(body, "agentId")}
			}
			scope := firstNonEmpty(asString(body, "scope"), "global")
			ws := asString(body, "workspacePath")
			results := make([]map[string]any, 0, len(agentIDs))
			for _, agID := range agentIDs {
				results = append(results, a.installSkillToAgent(skillID, agID, scope, ws))
			}
			writeJSON(w, 200, map[string]any{"results": results})

		case r.Method == "POST" && p == "/api/skills/remove":
			body := readBody(r)
			res, err := a.removeSkillFromAgent(asString(body, "skillId"), asString(body, "agentId"), firstNonEmpty(asString(body, "scope"), "global"), asString(body, "workspacePath"))
			if err != nil {
				writeJSON(w, 400, map[string]any{"error": err.Error()})
				return
			}
			writeJSON(w, 200, res)

		case r.Method == "GET" && p == "/api/collections":
			writeJSON(w, 200, map[string]any{"collections": a.collections})

		case r.Method == "POST" && p == "/api/collections/install":
			body := readBody(r)
			colID := asString(body, "collectionId")
			agentIDs := asStringSlice(body, "agentIds")
			scope := firstNonEmpty(asString(body, "scope"), "global")
			ws := asString(body, "workspacePath")
			var col *CollectionDef
			for i := range a.collections {
				if a.collections[i].ID == colID {
					col = &a.collections[i]
					break
				}
			}
			if col == nil {
				writeJSON(w, 404, map[string]any{"error": "paket bulunamadi"})
				return
			}
			out := make([]map[string]any, 0, len(col.SkillIDs))
			for _, sid := range col.SkillIDs {
				rs := make([]map[string]any, 0, len(agentIDs))
				for _, agID := range agentIDs {
					rs = append(rs, a.installSkillToAgent(sid, agID, scope, ws))
				}
				out = append(out, map[string]any{"skillId": sid, "results": rs})
			}
			writeJSON(w, 200, map[string]any{"collectionId": col.ID, "results": out})

		case r.Method == "GET" && p == "/api/appstore":
			q := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("q")))
			cat := strings.TrimSpace(r.URL.Query().Get("category"))
			offset := 0
			limit := 60
			_, _ = fmt.Sscanf(r.URL.Query().Get("offset"), "%d", &offset)
			_, _ = fmt.Sscanf(r.URL.Query().Get("limit"), "%d", &limit)
			if offset < 0 {
				offset = 0
			}
			if limit <= 0 || limit > 200 {
				limit = 60
			}
			cats := map[string]int{}
			filtered := make([]AppStoreItem, 0, 160)
			for _, it := range a.apps {
				cats[it.Category]++
				if cat != "" && it.Category != cat {
					continue
				}
				if q != "" && !strings.Contains(strings.ToLower(it.ID+" "+it.Name+" "+it.Description+" "+it.Publisher+" "+it.Requirements), q) {
					continue
				}
				filtered = append(filtered, it)
			}
			matched := len(filtered)
			if offset > matched {
				offset = matched
			}
			end := offset + limit
			if end > matched {
				end = matched
			}
			page := filtered[offset:end]
			writeJSON(w, 200, map[string]any{"apps": page, "total": len(a.apps), "matched": matched, "offset": offset, "hasMore": end < matched, "categories": sortCounts(cats)})

		case r.Method == "POST" && p == "/api/appstore/open":
			body := readBody(r)
			if err := openURLInBrowser(asString(body, "url")); err != nil {
				writeJSON(w, 400, map[string]any{"error": err.Error()})
				return
			}
			writeJSON(w, 200, map[string]any{"ok": true})

		case r.Method == "POST" && p == "/api/appstore/winget":
			body := readBody(r)
			if err := launchWingetInstall(asString(body, "wingetId")); err != nil {
				writeJSON(w, 400, map[string]any{"error": err.Error()})
				return
			}
			writeJSON(w, 200, map[string]any{"ok": true})

		case r.Method == "GET" && strings.HasPrefix(p, "/api/plugins/"):
			id := strings.TrimPrefix(p, "/api/plugins/")
			prev, ok := a.readPluginPreview(id)
			if !ok {
				writeJSON(w, 404, map[string]any{"error": "plugin bulunamadi"})
				return
			}
			writeJSON(w, 200, prev)

		case r.Method == "GET" && p == "/api/doctor":
			writeJSON(w, 200, a.runDoctor())

		case r.Method == "GET" && p == "/api/profile/export":
			writeJSON(w, 200, a.exportProfile())

		case r.Method == "POST" && p == "/api/profile/import":
			body := readBody(r)
			if stMap, ok := body["settings"].(map[string]any); ok {
				a.store.mu.Lock()
				for k, v := range stMap {
					a.store.state.Settings[k] = v
				}
				_ = a.store.saveLocked()
				a.store.mu.Unlock()
			}
			installedPls := 0
			if rawPls, ok := body["installedPlugins"].([]any); ok {
				plRoot := filepath.Join(homeDir(), ".gemini", "config", "plugins")
				for _, x := range rawPls {
					id, ok := x.(string)
					if !ok || !safeIDRe.MatchString(id) {
						continue
					}
					dst := filepath.Join(plRoot, id)
					srcDisk := filepath.Join(a.orbitRoot, "marketplace", "plugins", id)
					if exists(filepath.Join(srcDisk, "plugin.json")) {
						_ = copyDir(srcDisk, dst)
						installedPls++
					} else if zp := a.marketplaceZipPath(); zp != "" && a.zipStore.extractPlugin(zp, id, dst) {
						installedPls++
					}
				}
			}
			writeJSON(w, 200, map[string]any{"ok": true, "installedPlugins": installedPls})

		case r.Method == "GET" && p == "/api/search":
			writeJSON(w, 200, a.globalSearch(r.URL.Query().Get("q")))

		case r.Method == "POST" && strings.HasPrefix(p, "/api/prompts/") && strings.HasSuffix(p, "/like"):
			id := strings.TrimSuffix(strings.TrimPrefix(p, "/api/prompts/"), "/like")
			a.store.mu.Lock()
			remoteURL := resolvePromptsAPIURL(a.store.state.Settings)
			a.store.mu.Unlock()
			if remoteURL == "" {
				writeJSON(w, 400, map[string]any{"error": "remote prompts API unavailable"})
				return
			}
			client := &http.Client{Timeout: 8 * time.Second}
			resp, err := client.Post(remoteURL+"/prompts/"+url.PathEscape(id)+"/like", "application/json", nil)
			if err != nil {
				writeJSON(w, 502, map[string]any{"error": err.Error()})
				return
			}
			defer resp.Body.Close()
			raw, _ := io.ReadAll(resp.Body)
			w.Header().Set("Content-Type", "application/json; charset=utf-8")
			w.WriteHeader(resp.StatusCode)
			_, _ = w.Write(raw)

		case r.Method == "GET" && p == "/api/plugins":
			q := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("q")))
			cat := strings.TrimSpace(r.URL.Query().Get("category"))
			plRoot := filepath.Join(homeDir(), ".gemini", "config", "plugins")
			out := make([]PluginDef, 0, len(a.plugins))
			cats := map[string]int{}
			for _, pl := range a.plugins {
				cats[pl.Category]++
				if cat != "" && pl.Category != cat {
					continue
				}
				if q != "" && !strings.Contains(strings.ToLower(pl.ID+" "+pl.Name+" "+pl.Description+" "+strings.Join(pl.Tags, " ")), q) {
					continue
				}
				cp := pl
				cp.Installed = exists(filepath.Join(plRoot, pl.ID, "plugin.json"))
				out = append(out, cp)
			}
			writeJSON(w, 200, map[string]any{"plugins": out, "total": len(a.plugins), "categories": sortCounts(cats), "installDir": plRoot})

		case r.Method == "POST" && p == "/api/plugins/install":
			body := readBody(r)
			id := asString(body, "pluginId")
			if !safeIDRe.MatchString(id) {
				writeJSON(w, 400, map[string]any{"error": "gecersiz plugin id"})
				return
			}
			plRoot := filepath.Join(homeDir(), ".gemini", "config", "plugins")
			dst := filepath.Join(plRoot, id)
			srcDisk := filepath.Join(a.orbitRoot, "marketplace", "plugins", id)
			if exists(filepath.Join(srcDisk, "plugin.json")) {
				_ = os.RemoveAll(dst)
				if err := copyDir(srcDisk, dst); err != nil {
					writeJSON(w, 500, map[string]any{"error": err.Error()})
					return
				}
				writeJSON(w, 200, map[string]any{"ok": true, "pluginId": id, "targetDir": dst})
				return
			}
			if zp := a.marketplaceZipPath(); zp != "" && a.zipStore.extractPlugin(zp, id, dst) {
				writeJSON(w, 200, map[string]any{"ok": true, "pluginId": id, "targetDir": dst})
				return
			}
			writeJSON(w, 404, map[string]any{"error": "plugin paketi bulunamadi"})

		case r.Method == "POST" && p == "/api/plugins/remove":
			body := readBody(r)
			id := asString(body, "pluginId")
			if !safeIDRe.MatchString(id) {
				writeJSON(w, 400, map[string]any{"error": "gecersiz plugin id"})
				return
			}
			dst := filepath.Join(homeDir(), ".gemini", "config", "plugins", id)
			if exists(dst) {
				if err := os.RemoveAll(dst); err != nil {
					writeJSON(w, 500, map[string]any{"error": err.Error()})
					return
				}
			}
			writeJSON(w, 200, map[string]any{"ok": true, "pluginId": id})

		case r.Method == "GET" && p == "/api/mcp":
			q := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("q")))
			out := make([]McpDef, 0, len(a.mcpServers))
			for _, m := range a.mcpServers {
				if q != "" && !strings.Contains(strings.ToLower(m.ID+" "+m.Name+" "+m.Description), q) {
					continue
				}
				cp := m
				cp.Installed = a.isMcpInstalled(m.ID)
				out = append(out, cp)
			}
			writeJSON(w, 200, map[string]any{"servers": out})

		case r.Method == "POST" && p == "/api/mcp/install":
			body := readBody(r)
			res, err := a.configureMcp(asString(body, "mcpId"), asString(body, "agentId"), firstNonEmpty(asString(body, "scope"), "global"), asString(body, "workspacePath"))
			if err != nil {
				writeJSON(w, 400, map[string]any{"error": err.Error()})
				return
			}
			writeJSON(w, 200, res)

		case r.Method == "POST" && strings.HasPrefix(p, "/api/mcp/") && strings.HasSuffix(p, "/health"):
			id := strings.TrimSuffix(strings.TrimPrefix(p, "/api/mcp/"), "/health")
			var srv *McpDef
			for i := range a.mcpServers {
				if a.mcpServers[i].ID == id {
					srv = &a.mcpServers[i]
					break
				}
			}
			if srv == nil {
				writeJSON(w, 404, map[string]any{"error": "baglanti bulunamadi"})
				return
			}
			checks := []map[string]any{}
			if srv.URL != "" {
				checks = append(checks, map[string]any{"name": "url", "ok": true, "detail": srv.URL})
			} else if srv.Command != "" {
				found, err := exec.LookPath(srv.Command)
				checks = append(checks, map[string]any{"name": "command", "ok": err == nil, "detail": firstNonEmpty(found, "bulunamadi: "+srv.Command)})
			}
			writeJSON(w, 200, map[string]any{"mcpId": id, "checks": checks})

		case r.Method == "GET" && p == "/api/update/check":
			writeJSON(w, 200, a.checkUpdates())

		case r.Method == "POST" && p == "/api/update/apply":
			writeJSON(w, 200, a.startRemoteUpdate())

		case r.Method == "POST" && p == "/api/update/app":
			res, err := a.startAppSelfUpdate()
			if err != nil {
				writeJSON(w, 400, map[string]any{"error": err.Error()})
				return
			}
			writeJSON(w, 200, res)

		case r.Method == "GET" && p == "/api/install/status":
			writeJSON(w, 200, a.getInstallStatus())

		case r.Method == "POST" && p == "/api/install/marketplace":
			writeJSON(w, 200, a.startMarketplaceInstall())

		case r.Method == "GET" && p == "/api/security/blacklist":
			writeJSON(w, 200, a.blacklist)

		case r.Method == "GET" && p == "/api/prompts":
			a.store.mu.Lock()
			remoteURL := resolvePromptsAPIURL(a.store.state.Settings)
			a.store.mu.Unlock()
			if remoteURL != "" {
				client := &http.Client{Timeout: 8 * time.Second}
				target := remoteURL + "/prompts"
				if r.URL.RawQuery != "" {
					target += "?" + r.URL.RawQuery
				}
				resp, err := client.Get(target)
				if err != nil {
					writeJSON(w, 502, map[string]any{"error": "Cloudflare API ulasilamadi: " + err.Error()})
					return
				}
				defer resp.Body.Close()
				raw, _ := io.ReadAll(resp.Body)
				w.Header().Set("Content-Type", "application/json; charset=utf-8")
				w.WriteHeader(resp.StatusCode)
				_, _ = w.Write(raw)
				return
			}
			q := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("q")))
			model := strings.ToLower(r.URL.Query().Get("model"))
			ptype := strings.ToLower(r.URL.Query().Get("type"))
			jb := r.URL.Query().Get("jailbreak")
			a.store.mu.Lock()
			all := append([]PromptItem{}, a.store.state.Prompts...)
			a.store.mu.Unlock()
			out := make([]PromptItem, 0, len(all))
			for _, prm := range all {
				if model != "" && strings.ToLower(prm.Model) != model {
					continue
				}
				if ptype != "" && strings.ToLower(prm.Type) != ptype {
					continue
				}
				if jb == "1" && !prm.IsJailbreak {
					continue
				}
				if jb == "0" && prm.IsJailbreak {
					continue
				}
				if q != "" && !strings.Contains(strings.ToLower(prm.Title+" "+prm.Content+" "+prm.Model+" "+prm.Type+" "+prm.Author), q) {
					continue
				}
				out = append(out, prm)
			}
			writeJSON(w, 200, map[string]any{"prompts": out, "total": len(all), "mode": "local"})

		case r.Method == "POST" && p == "/api/prompts":
			body := readBody(r)
			title := strings.TrimSpace(asString(body, "title"))
			content := strings.TrimSpace(asString(body, "content"))
			if title == "" || content == "" {
				writeJSON(w, 400, map[string]any{"error": "baslik ve icerik gerekli"})
				return
			}
			jbVal, _ := body["isJailbreak"].(bool)
			a.store.mu.Lock()
			remoteURL := resolvePromptsAPIURL(a.store.state.Settings)
			a.store.mu.Unlock()
			if remoteURL != "" {
				payload, _ := json.Marshal(map[string]any{
					"title": title, "model": firstNonEmpty(asString(body, "model"), "Other"),
					"type": firstNonEmpty(asString(body, "type"), "other"), "isJailbreak": jbVal,
					"author": firstNonEmpty(strings.TrimSpace(asString(body, "author")), "Papiniz"), "content": content,
				})
				client := &http.Client{Timeout: 8 * time.Second}
				resp, err := client.Post(remoteURL+"/prompts", "application/json", bytes.NewReader(payload))
				if err != nil {
					writeJSON(w, 502, map[string]any{"error": "Cloudflare API yazma hatasi: " + err.Error()})
					return
				}
				defer resp.Body.Close()
				raw, _ := io.ReadAll(resp.Body)
				w.Header().Set("Content-Type", "application/json; charset=utf-8")
				w.WriteHeader(resp.StatusCode)
				_, _ = w.Write(raw)
				return
			}
			item := PromptItem{
				ID:          fmt.Sprintf("prm_%d", time.Now().UnixMilli()),
				Title:       title,
				Model:       firstNonEmpty(asString(body, "model"), "Other"),
				Type:        firstNonEmpty(asString(body, "type"), "other"),
				IsJailbreak: jbVal,
				Content:     content,
				Author:      firstNonEmpty(strings.TrimSpace(asString(body, "author")), "Papiniz"),
				CreatedAt:   time.Now().UTC().Format(time.RFC3339),
			}
			a.store.mu.Lock()
			a.store.state.Prompts = append([]PromptItem{item}, a.store.state.Prompts...)
			_ = a.store.saveLocked()
			a.store.mu.Unlock()
			writeJSON(w, 200, map[string]any{"ok": true, "prompt": item})

		case r.Method == "DELETE" && strings.HasPrefix(p, "/api/prompts/"):
			id := strings.TrimPrefix(p, "/api/prompts/")
			a.store.mu.Lock()
			remoteURL := resolvePromptsAPIURL(a.store.state.Settings)
			a.store.mu.Unlock()
			if remoteURL != "" {
				reqOut, _ := http.NewRequest("DELETE", remoteURL+"/prompts/"+url.PathEscape(id), nil)
				client := &http.Client{Timeout: 8 * time.Second}
				resp, err := client.Do(reqOut)
				if err != nil {
					writeJSON(w, 502, map[string]any{"error": "Cloudflare API silme hatasi: " + err.Error()})
					return
				}
				defer resp.Body.Close()
				raw, _ := io.ReadAll(resp.Body)
				w.Header().Set("Content-Type", "application/json; charset=utf-8")
				w.WriteHeader(resp.StatusCode)
				_, _ = w.Write(raw)
				return
			}
			a.store.mu.Lock()
			next := make([]PromptItem, 0, len(a.store.state.Prompts))
			for _, prm := range a.store.state.Prompts {
				if prm.ID != id {
					next = append(next, prm)
				}
			}
			a.store.state.Prompts = next
			_ = a.store.saveLocked()
			a.store.mu.Unlock()
			writeJSON(w, 200, map[string]any{"ok": true})

		case r.Method == "GET" && p == "/api/security":
			a.store.mu.Lock()
			bkps := a.store.state.Backups
			reps := a.store.state.SecurityReports
			if bkps == nil {
				bkps = []BackupRecord{}
			}
			if reps == nil {
				reps = []SecurityReport{}
			}
			a.store.mu.Unlock()
			writeJSON(w, 200, map[string]any{"backups": bkps, "reports": reps})

		case r.Method == "POST" && p == "/api/security/scan":
			body := readBody(r)
			target := asString(body, "targetPath")
			if target == "" {
				target = filepath.Join(a.orbitRoot, "marketplace", "skills")
			}
			rep := scanSkillDir(target, filepath.Base(target))
			a.store.mu.Lock()
			a.store.state.SecurityReports = append([]SecurityReport{rep}, a.store.state.SecurityReports...)
			if len(a.store.state.SecurityReports) > 50 {
				a.store.state.SecurityReports = a.store.state.SecurityReports[:50]
			}
			_ = a.store.saveLocked()
			a.store.mu.Unlock()
			writeJSON(w, 200, map[string]any{"riskLevel": rep.RiskLevel, "passed": rep.Passed, "findings": rep.Findings})

		case r.Method == "POST" && p == "/api/backups/restore":
			body := readBody(r)
			rec, err := a.store.restoreBackup(asString(body, "backupId"))
			if err != nil {
				writeJSON(w, 400, map[string]any{"error": err.Error()})
				return
			}
			writeJSON(w, 200, map[string]any{"ok": true, "id": rec.ID, "restoredTo": rec.OriginalPath})

		case r.Method == "GET" && p == "/api/settings":
			a.store.mu.Lock()
			st := a.store.state.Settings
			a.store.mu.Unlock()
			writeJSON(w, 200, map[string]any{"settings": st, "dataDir": a.store.dataDir})

		case r.Method == "POST" && p == "/api/settings":
			body := readBody(r)
			incoming, _ := body["settings"].(map[string]any)
			a.store.mu.Lock()
			for k, v := range incoming {
				a.store.state.Settings[k] = v
			}
			_ = a.store.saveLocked()
			st := a.store.state.Settings
			a.store.mu.Unlock()
			writeJSON(w, 200, map[string]any{"ok": true, "settings": st})

		case r.Method == "POST" && p == "/api/uninstall":
			body := readBody(r)
			removeData, _ := body["removeData"].(bool)
			removed := performUninstall(a.store.dataDir, removeData)
			writeJSON(w, 200, map[string]any{"ok": true, "removed": removed, "removeData": removeData})

		default:
			writeJSON(w, 404, map[string]any{"error": "route not found"})
		}
	})
}

func sortCounts(m map[string]int) []map[string]any {
	type pair struct {
		id string
		n  int
	}
	arr := make([]pair, 0, len(m))
	for k, v := range m {
		arr = append(arr, pair{k, v})
	}
	sort.Slice(arr, func(i, j int) bool {
		if arr[i].n != arr[j].n {
			return arr[i].n > arr[j].n
		}
		return arr[i].id < arr[j].id
	})
	out := make([]map[string]any, 0, len(arr))
	for _, p := range arr {
		out = append(out, map[string]any{"id": p.id, "count": p.n})
	}
	return out
}

func performUninstall(dataDir string, removeData bool) []string {
	var removed []string
	targets := []string{
		filepath.Join(appDataDir(), "Microsoft", "Windows", "Start Menu", "Programs", "Orbit.lnk"),
		filepath.Join(homeDir(), "Desktop", "Orbit.lnk"),
	}
	for _, t := range targets {
		if exists(t) {
			if err := os.Remove(t); err == nil {
				removed = append(removed, t)
			}
		}
	}
	if removeData && dataDir != "" && exists(dataDir) {
		if err := os.RemoveAll(dataDir); err == nil {
			removed = append(removed, dataDir)
		}
	}
	if removed == nil {
		removed = []string{}
	}
	return removed
}

func main() {
	if len(os.Args) > 1 && os.Args[1] == "--uninstall" {
		dataDir := os.Getenv("ORBIT_DATA_DIR")
		if dataDir == "" {
			dataDir = filepath.Join(appDataDir(), "Orbit")
		}
		removeData := len(os.Args) > 2 && os.Args[2] == "--remove-data"
		performUninstall(dataDir, removeData)
		os.Exit(0)
	}

	app := newAppServer()
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		os.Exit(1)
	}
	addr := "http://" + ln.Addr().String()
	srv := &http.Server{Handler: app.handler()}
	go func() {
		_ = srv.Serve(ln)
	}()

	if len(os.Args) > 1 && os.Args[1] == "--print-url" {
		fmt.Println(addr)
		select {}
	}

	w := webview2.NewWithOptions(webview2.WebViewOptions{
		AutoFocus: true,
		WindowOptions: webview2.WindowOptions{
			Title:  "Orbit",
			Width:  1260,
			Height: 800,
			Center: true,
		},
	})
	if w == nil {
		_ = srv.Close()
		os.Exit(1)
	}
	defer w.Destroy()

	hwnd := uintptr(w.Window())
	makeFrameless(hwnd)
	applyNativeIcon(hwnd, true)

	_ = w.Bind("orbitWinDrag", func() {
		w.Dispatch(func() { winDrag(hwnd) })
	})
	_ = w.Bind("orbitWinMin", func() {
		w.Dispatch(func() { winMinimize(hwnd) })
	})
	_ = w.Bind("orbitWinMax", func() {
		w.Dispatch(func() { winToggleMaximize(hwnd) })
	})
	_ = w.Bind("orbitWinClose", func() {
		w.Dispatch(func() { winClose(hwnd) })
	})
	_ = w.Bind("orbitWinTheme", func(dark bool) {
		w.Dispatch(func() { applyNativeIcon(hwnd, dark) })
	})
	_ = w.Bind("orbitSystemLang", func() string {
		return detectSystemLang()
	})

	w.SetSize(1260, 800, webview2.HintNone)
	w.SetSize(880, 600, webview2.HintMin)
	w.Navigate(addr)
	w.Run()
	_ = srv.Close()
}
