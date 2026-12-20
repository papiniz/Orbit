package main

import (
	"archive/zip"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

var safeWingetRe = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9._-]{1,100}$`)

type AppStoreItem struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	Category     string `json:"category"`
	Publisher    string `json:"publisher"`
	URL          string `json:"url"`
	WingetID     string `json:"wingetId"`
	License      string `json:"license"`
	Requirements string `json:"requirements"`
	Description  string `json:"description"`
	IconDomain   string `json:"iconDomain"`
	GithubOwner  string `json:"githubOwner"`
	Verified     bool   `json:"verified"`
}

func (a *AppServer) loadAppStore() {
	var emb, disk []AppStoreItem
	if b, err := embeddedCatalog.ReadFile("catalog/appstore_catalog.json"); err == nil && len(b) > 0 {
		_ = json.Unmarshal(b, &emb)
	}
	if b, err := os.ReadFile(filepath.Join(a.orbitRoot, "marketplace", "appstore", "catalog.json")); err == nil && len(b) > 0 {
		_ = json.Unmarshal(b, &disk)
	}
	if len(disk) > len(emb) {
		a.apps = disk
	} else {
		a.apps = emb
	}
}

func (a *AppServer) runDoctor() map[string]any {
	tools := []struct {
		name string
		bin  string
		arg  string
		role string
	}{
		{"Node.js", "node", "--version", "MCP stdio & CLI"},
		{"npm", "npm", "--version", "npx MCP packages"},
		{"Python", "python", "--version", "Scripts & RE tooling"},
		{"uv", "uv", "--version", "Fast Python MCPs (uvx)"},
		{"Git", "git", "--version", "Repo sync & updates"},
		{"Go", "go", "version", "Building Orbit"},
		{"Docker", "docker", "--version", "Container MCPs"},
		{"winget", "winget", "--version", "App Store 1-click install"},
		{"Java", "java", "-version", "Ghidra / JADX"},
		{".NET SDK", "dotnet", "--version", "dnSpyEx / ILSpy / C#"},
		{"Rust / Cargo", "cargo", "--version", "Rust tooling"},
		{"CMake", "cmake", "--version", "Native C/C++ builds"},
	}
	results := make([]map[string]any, 0, len(tools))
	okCount := 0
	for _, t := range tools {
		pathFound, err := exec.LookPath(t.bin)
		ok := err == nil
		ver := ""
		if ok {
			okCount++
			out, oErr := exec.Command(t.bin, t.arg).CombinedOutput()
			if oErr == nil {
				line := strings.TrimSpace(strings.Split(strings.TrimSpace(string(out)), "\n")[0])
				if len(line) > 48 {
					line = line[:48]
				}
				ver = line
			}
		}
		results = append(results, map[string]any{
			"name":    t.name,
			"bin":     t.bin,
			"role":    t.role,
			"ok":      ok,
			"version": ver,
			"path":    pathFound,
		})
	}
	wv2 := exists(`C:\Program Files (x86)\Microsoft\EdgeWebView\Application`) || exists(`C:\Program Files\Microsoft\EdgeWebView\Application`)
	results = append(results, map[string]any{
		"name":    "Edge WebView2",
		"bin":     "webview2",
		"role":    "Desktop UI runtime",
		"ok":      wv2,
		"version": map[bool]string{true: "installed", false: "missing"}[wv2],
		"path":    "",
	})
	if wv2 {
		okCount++
	}
	agents := detectAllAgents()
	detAgents := 0
	for _, ag := range agents {
		if ag.Detected {
			detAgents++
		}
	}
	return map[string]any{
		"tools":          results,
		"okCount":        okCount,
		"totalTools":     len(results),
		"detectedAgents": detAgents,
		"totalAgents":    len(agents),
		"dataDir":        a.store.dataDir,
		"checkedAt":      time.Now().UTC().Format(time.RFC3339),
	}
}

func (a *AppServer) readPluginPreview(pluginID string) (map[string]any, bool) {
	if !safeIDRe.MatchString(pluginID) {
		return nil, false
	}
	var meta PluginDef
	foundMeta := false
	for _, p := range a.plugins {
		if p.ID == pluginID {
			meta = p
			foundMeta = true
			break
		}
	}
	if !foundMeta {
		return nil, false
	}
	pj := ""
	md := ""
	diskDir := filepath.Join(a.orbitRoot, "marketplace", "plugins", pluginID)
	if b, err := os.ReadFile(filepath.Join(diskDir, "plugin.json")); err == nil {
		pj = string(b)
	}
	if b, err := os.ReadFile(filepath.Join(diskDir, "README.md")); err == nil {
		md = string(b)
	} else if len(meta.Skills) > 0 {
		if b, err := os.ReadFile(filepath.Join(diskDir, "skills", meta.Skills[0], "SKILL.md")); err == nil {
			md = string(b)
		}
	}
	if (pj == "" || md == "") && a.marketplaceZipPath() != "" {
		zp := a.marketplaceZipPath()
		if a.zipStore.ensureOpen(zp) {
			a.zipStore.mu.Lock()
			rc := a.zipStore.rc
			a.zipStore.mu.Unlock()
			if rc != nil {
				pref := "plugins/" + pluginID + "/"
				readZip := func(f *zip.File) string {
					r, err := f.Open()
					if err != nil {
						return ""
					}
					defer r.Close()
					b, _ := io.ReadAll(io.LimitReader(r, 256<<10))
					return string(b)
				}
				for _, f := range rc.File {
					nm := strings.ReplaceAll(f.Name, "\\", "/")
					if pj == "" && nm == pref+"plugin.json" {
						pj = readZip(f)
					}
					if md == "" && (nm == pref+"README.md" || (len(meta.Skills) > 0 && nm == pref+"skills/"+meta.Skills[0]+"/SKILL.md")) {
						md = readZip(f)
					}
				}
			}
		}
	}
	meta.Installed = exists(filepath.Join(homeDir(), ".gemini", "config", "plugins", pluginID, "plugin.json"))
	return map[string]any{
		"plugin":     meta,
		"pluginJson": pj,
		"previewMd":  md,
	}, true
}

func (a *AppServer) exportProfile() map[string]any {
	plRoot := filepath.Join(homeDir(), ".gemini", "config", "plugins")
	var instPlugins []string
	if ents, err := os.ReadDir(plRoot); err == nil {
		for _, e := range ents {
			if e.IsDir() && exists(filepath.Join(plRoot, e.Name(), "plugin.json")) {
				instPlugins = append(instPlugins, e.Name())
			}
		}
	}
	a.store.mu.Lock()
	skills := append([]InstalledSkillRec{}, a.store.state.InstalledSkills...)
	mcps := append([]InstalledMcpRec{}, a.store.state.InstalledMcp...)
	settings := map[string]any{}
	for k, v := range a.store.state.Settings {
		settings[k] = v
	}
	a.store.mu.Unlock()
	if instPlugins == nil {
		instPlugins = []string{}
	}
	return map[string]any{
		"format":           "orbit-profile-v1",
		"exportedAt":       time.Now().UTC().Format(time.RFC3339),
		"settings":         settings,
		"installedPlugins": instPlugins,
		"installedSkills":  skills,
		"installedMcp":     mcps,
	}
}

func (a *AppServer) globalSearch(q string) map[string]any {
	q = strings.ToLower(strings.TrimSpace(q))
	if q == "" {
		return map[string]any{"skills": []any{}, "plugins": []any{}, "apps": []any{}, "mcp": []any{}}
	}
	var sk []map[string]any
	for _, s := range a.skills {
		if len(sk) >= 8 {
			break
		}
		if strings.Contains(strings.ToLower(s.ID+" "+s.Name+" "+s.Category), q) {
			sk = append(sk, map[string]any{"id": s.ID, "name": s.Name, "category": s.Category})
		}
	}
	var pl []map[string]any
	for _, p := range a.plugins {
		if len(pl) >= 8 {
			break
		}
		if strings.Contains(strings.ToLower(p.ID+" "+p.Name+" "+p.Category), q) {
			pl = append(pl, map[string]any{"id": p.ID, "name": p.Name, "category": p.Category})
		}
	}
	var ap []map[string]any
	for _, x := range a.apps {
		if len(ap) >= 8 {
			break
		}
		if strings.Contains(strings.ToLower(x.ID+" "+x.Name+" "+x.Category+" "+x.Publisher), q) {
			ap = append(ap, map[string]any{"id": x.ID, "name": x.Name, "category": x.Category, "url": x.URL})
		}
	}
	var mc []map[string]any
	for _, m := range a.mcpServers {
		if len(mc) >= 8 {
			break
		}
		if strings.Contains(strings.ToLower(m.ID+" "+m.Name+" "+m.Category), q) {
			mc = append(mc, map[string]any{"id": m.ID, "name": m.Name, "category": m.Category})
		}
	}
	if sk == nil {
		sk = []map[string]any{}
	}
	if pl == nil {
		pl = []map[string]any{}
	}
	if ap == nil {
		ap = []map[string]any{}
	}
	if mc == nil {
		mc = []map[string]any{}
	}
	return map[string]any{"skills": sk, "plugins": pl, "apps": ap, "mcp": mc}
}

func openURLInBrowser(raw string) error {
	if !strings.HasPrefix(raw, "https://") && !strings.HasPrefix(raw, "http://") {
		return http.ErrNotSupported
	}
	return exec.Command("rundll32", "url.dll,FileProtocolHandler", raw).Start()
}

func launchWingetInstall(id string) error {
	if !safeWingetRe.MatchString(id) {
		return http.ErrNotSupported
	}
	cmd := exec.Command("cmd.exe", "/c", "start", "Orbit Install", "cmd", "/k", "winget install --id "+id+" --accept-package-agreements --accept-source-agreements")
	return cmd.Start()
}
