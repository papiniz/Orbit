package main

import (
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
)

type AgentCaps struct {
	Detect          bool `json:"detect"`
	Version         bool `json:"version"`
	GlobalSkills    bool `json:"globalSkills"`
	WorkspaceSkills bool `json:"workspaceSkills"`
	Rules           bool `json:"rules"`
	Mcp             bool `json:"mcp"`
	Plugins         bool `json:"plugins"`
	CliVerify       bool `json:"cliVerify"`
}

type AgentPaths struct {
	GlobalSkillsDir        string `json:"globalSkillsDir"`
	WorkspaceSkillsRel     string `json:"workspaceSkillsRel"`
	GlobalMcpConfigPath    string `json:"globalMcpConfigPath"`
	WorkspaceMcpConfigPath string `json:"workspaceMcpConfigPath"`
	PluginsDir             string `json:"pluginsDir"`
}

type AgentInfo struct {
	ID                   string     `json:"id"`
	Name                 string     `json:"name"`
	Vendor               string     `json:"vendor"`
	PriorityTier         int        `json:"priorityTier"`
	Detected             bool       `json:"detected"`
	Version              string     `json:"version"`
	InstallPath          string     `json:"installPath"`
	SupportLevel         string     `json:"supportLevel"`
	Capabilities         AgentCaps  `json:"capabilities"`
	Paths                AgentPaths `json:"paths"`
	InstalledSkillsCount int        `json:"installedSkillsCount"`
	McpContainer         string     `json:"-"`
	Notes                string     `json:"notes"`
}

func homeDir() string {
	if h := os.Getenv("ORBIT_TEST_HOME"); h != "" {
		return h
	}
	h, _ := os.UserHomeDir()
	return h
}

func appDataDir() string {
	if h := os.Getenv("ORBIT_TEST_HOME"); h != "" {
		return filepath.Join(h, "AppData", "Roaming")
	}
	if d := os.Getenv("APPDATA"); d != "" {
		return d
	}
	return filepath.Join(homeDir(), "AppData", "Roaming")
}

func localAppDataDir() string {
	if h := os.Getenv("ORBIT_TEST_HOME"); h != "" {
		return filepath.Join(h, "AppData", "Local")
	}
	if d := os.Getenv("LOCALAPPDATA"); d != "" {
		return d
	}
	return filepath.Join(homeDir(), "AppData", "Local")
}

func configHomeDir() string {
	if h := os.Getenv("ORBIT_TEST_HOME"); h != "" {
		return filepath.Join(h, ".config")
	}
	if runtime.GOOS == "windows" {
		return filepath.Join(homeDir(), ".config")
	}
	if d := os.Getenv("XDG_CONFIG_HOME"); d != "" {
		return d
	}
	return filepath.Join(homeDir(), ".config")
}

func exists(p string) bool {
	if p == "" {
		return false
	}
	_, err := os.Stat(p)
	return err == nil
}

func countSkillDirs(dir string) int {
	if !exists(dir) {
		return 0
	}
	entries, err := os.ReadDir(dir)
	if err != nil {
		return 0
	}
	n := 0
	for _, e := range entries {
		if e.IsDir() {
			if exists(filepath.Join(dir, e.Name(), "SKILL.md")) {
				n++
			}
		} else if strings.HasSuffix(strings.ToLower(e.Name()), ".md") {
			n++
		}
	}
	return n
}

func lookAny(names ...string) string {
	for _, name := range names {
		if p, err := exec.LookPath(name); err == nil {
			return p
		}
	}
	return ""
}

func detectAllAgents() []AgentInfo {
	home := homeDir()
	appData := appDataDir()
	localData := localAppDataDir()
	cfgHome := configHomeDir()
	kimiHome := os.Getenv("KIMI_CODE_HOME")
	if os.Getenv("ORBIT_TEST_HOME") != "" || kimiHome == "" {
		kimiHome = filepath.Join(home, ".kimi-code")
	}

	agRoot := filepath.Join(home, ".gemini", "config")
	agIde := filepath.Join(localData, "Programs", "Antigravity")
	agVer := ""
	if b, err := os.ReadFile(filepath.Join(agIde, "version")); err == nil {
		agVer = strings.TrimSpace(string(b)) + " (runtime)"
	}

	ocRoot := filepath.Join(cfgHome, "opencode")
	ocMcp := filepath.Join(ocRoot, "opencode.json")
	ocCli := lookAny("opencode", "opencode.cmd", "opencode.exe")

	kimiCli := lookAny("kimi", "kimi.cmd", "kimi.exe")
	kimiDesktop := filepath.Join(localData, "Programs", "Kimi")

	claudeRoot := filepath.Join(home, ".claude")
	claudeCli := lookAny("claude", "claude.cmd", "claude.exe")

	codexRoot := filepath.Join(home, ".codex")
	codexCli := lookAny("codex", "codex.cmd", "codex.exe")

	geminiRoot := filepath.Join(home, ".gemini")
	geminiCli := lookAny("gemini", "gemini.cmd", "gemini.exe")

	cursorRoot := filepath.Join(home, ".cursor")
	windsurfRoot := filepath.Join(home, ".codeium", "windsurf")
	clineExt := filepath.Join(appData, "Code", "User", "globalStorage", "saoudrizwan.claude-dev")
	rooRoot := filepath.Join(home, ".roo")
	rooExt := filepath.Join(appData, "Code", "User", "globalStorage", "rooveterinaryinc.roo-cline")
	qwenRoot := filepath.Join(home, ".qwen")
	copilotRoot := filepath.Join(home, ".copilot")
	codeCli := lookAny("code.cmd", "code")

	raw := []struct {
		info AgentInfo
		det  bool
		inst string
	}{
		{
			AgentInfo{
				ID: "antigravity", Name: "Google Antigravity IDE", Vendor: "Google", PriorityTier: 1,
				Version: agVer, SupportLevel: "fully-supported", McpContainer: "mcpServers",
				Capabilities: AgentCaps{true, true, true, true, true, true, true, lookAny("agy", "agy.cmd") != ""},
				Paths:        AgentPaths{filepath.Join(agRoot, "skills"), ".agents/skills", filepath.Join(agRoot, "mcp_config.json"), ".agents/mcp_config.json", filepath.Join(agRoot, "plugins")},
				Notes:        "Global skills live in ~/.gemini/config/skills and workspace skills in .agents/skills.",
			},
			exists(agIde) || exists(agRoot) || exists(filepath.Join(appData, "Antigravity")) || lookAny("agy", "agy.cmd") != "",
			firstExisting(agIde, agRoot),
		},
		{
			AgentInfo{
				ID: "opencode", Name: "OpenCode", Vendor: "SST / Anomaly", PriorityTier: 1,
				SupportLevel: "fully-supported", McpContainer: "opencode",
				Capabilities: AgentCaps{true, ocCli != "", true, true, true, true, false, ocCli != ""},
				Paths:        AgentPaths{filepath.Join(ocRoot, "skills"), ".opencode/skills", ocMcp, "opencode.json", ""},
				Notes:        "Uses ~/.config/opencode/skills and opencode.json mcp.servers.",
			},
			ocCli != "" || exists(ocRoot),
			firstNonEmpty(ocCli, existingOrEmpty(ocRoot)),
		},
		{
			AgentInfo{
				ID: "kimi", Name: "Kimi Code", Vendor: "Moonshot AI", PriorityTier: 1,
				SupportLevel: "fully-supported", McpContainer: "mcpServers",
				Capabilities: AgentCaps{true, kimiCli != "", true, true, true, true, false, kimiCli != ""},
				Paths:        AgentPaths{filepath.Join(kimiHome, "skills"), ".kimi-code/skills", filepath.Join(kimiHome, "mcp.json"), ".kimi-code/mcp.json", ""},
				Notes:        "Uses $KIMI_CODE_HOME or ~/.kimi-code/skills.",
			},
			kimiCli != "" || exists(kimiHome) || exists(filepath.Join(home, ".kimi")) || exists(kimiDesktop),
			firstNonEmpty(kimiCli, firstExisting(kimiDesktop, kimiHome)),
		},
		{
			AgentInfo{
				ID: "claude", Name: "Claude Code", Vendor: "Anthropic", PriorityTier: 1,
				SupportLevel: "fully-supported", McpContainer: "mcpServers",
				Capabilities: AgentCaps{true, claudeCli != "", true, true, true, true, true, claudeCli != ""},
				Paths:        AgentPaths{filepath.Join(claudeRoot, "skills"), ".claude/skills", filepath.Join(home, ".claude.json"), ".mcp.json", filepath.Join(claudeRoot, "plugins")},
				Notes:        "Uses ~/.claude/skills and .claude/skills.",
			},
			claudeCli != "" || exists(claudeRoot),
			firstNonEmpty(claudeCli, existingOrEmpty(claudeRoot)),
		},
		{
			AgentInfo{
				ID: "codex", Name: "OpenAI Codex", Vendor: "OpenAI", PriorityTier: 1,
				SupportLevel: "partially-supported", McpContainer: "",
				Capabilities: AgentCaps{true, codexCli != "", true, true, true, false, false, codexCli != ""},
				Paths:        AgentPaths{filepath.Join(codexRoot, "skills"), ".agents/skills", filepath.Join(codexRoot, "config.toml"), "", ""},
				Notes:        "TOML MCP config is not auto-mutated to protect existing settings.",
			},
			codexCli != "" || exists(codexRoot),
			firstNonEmpty(codexCli, existingOrEmpty(codexRoot)),
		},
		{
			AgentInfo{
				ID: "gemini-cli", Name: "Gemini CLI", Vendor: "Google", PriorityTier: 2,
				SupportLevel: "partially-supported", McpContainer: "mcpServers",
				Capabilities: AgentCaps{true, geminiCli != "", true, true, true, true, false, geminiCli != ""},
				Paths:        AgentPaths{filepath.Join(geminiRoot, "skills"), ".gemini/skills", filepath.Join(geminiRoot, "settings.json"), ".gemini/settings.json", ""},
			},
			geminiCli != "" || exists(filepath.Join(geminiRoot, "settings.json")) || exists(filepath.Join(geminiRoot, "skills")),
			firstNonEmpty(geminiCli, existingOrEmpty(geminiRoot)),
		},
		{
			AgentInfo{
				ID: "cursor", Name: "Cursor", Vendor: "Anysphere", PriorityTier: 2,
				SupportLevel: "partially-supported", McpContainer: "mcpServers",
				Capabilities: AgentCaps{true, false, true, true, true, true, false, false},
				Paths:        AgentPaths{filepath.Join(cursorRoot, "skills"), ".cursor/skills", filepath.Join(cursorRoot, "mcp.json"), ".cursor/mcp.json", ""},
			},
			lookAny("cursor", "cursor.cmd") != "" || exists(cursorRoot),
			existingOrEmpty(cursorRoot),
		},
		{
			AgentInfo{
				ID: "windsurf", Name: "Windsurf", Vendor: "Windsurf", PriorityTier: 2,
				SupportLevel: "partially-supported", McpContainer: "mcpServers",
				Capabilities: AgentCaps{true, false, true, true, true, true, false, false},
				Paths:        AgentPaths{filepath.Join(windsurfRoot, "skills"), ".windsurf/skills", filepath.Join(windsurfRoot, "mcp_config.json"), "", ""},
			},
			lookAny("windsurf", "windsurf.cmd") != "" || exists(windsurfRoot),
			existingOrEmpty(windsurfRoot),
		},
		{
			AgentInfo{
				ID: "cline", Name: "Cline", Vendor: "Cline", PriorityTier: 2,
				SupportLevel: "experimental", McpContainer: "",
				Capabilities: AgentCaps{true, false, false, true, true, false, false, false},
				Paths:        AgentPaths{"", ".cline/skills", "", "", ""},
			},
			exists(clineExt) || exists(filepath.Join(home, ".cline")),
			firstExisting(clineExt, filepath.Join(home, ".cline")),
		},
		{
			AgentInfo{
				ID: "roo-code", Name: "Roo Code", Vendor: "Roo Code", PriorityTier: 2,
				SupportLevel: "experimental", McpContainer: "mcpServers",
				Capabilities: AgentCaps{true, false, true, true, true, true, false, false},
				Paths:        AgentPaths{filepath.Join(rooRoot, "skills"), ".roo/skills", "", ".roo/mcp.json", ""},
			},
			exists(rooExt) || exists(rooRoot),
			firstExisting(rooExt, rooRoot),
		},
		{
			AgentInfo{
				ID: "qwen-code", Name: "Qwen Code", Vendor: "Alibaba Qwen", PriorityTier: 3,
				SupportLevel: "partially-supported", McpContainer: "mcpServers",
				Capabilities: AgentCaps{true, false, true, true, false, true, false, false},
				Paths:        AgentPaths{filepath.Join(qwenRoot, "skills"), ".qwen/skills", filepath.Join(qwenRoot, "settings.json"), "", ""},
			},
			lookAny("qwen", "qwen.cmd") != "" || exists(qwenRoot),
			firstNonEmpty(lookAny("qwen", "qwen.cmd"), existingOrEmpty(qwenRoot)),
		},
		{
			AgentInfo{
				ID: "github-copilot", Name: "GitHub Copilot", Vendor: "GitHub", PriorityTier: 3,
				SupportLevel: "partially-supported", McpContainer: "",
				Capabilities: AgentCaps{true, false, true, true, true, false, false, false},
				Paths:        AgentPaths{filepath.Join(copilotRoot, "skills"), ".github/skills", "", "", ""},
			},
			exists(copilotRoot),
			existingOrEmpty(copilotRoot),
		},
		{
			AgentInfo{
				ID: "vscode-agent", Name: "VS Code Agent", Vendor: "Microsoft", PriorityTier: 3,
				SupportLevel: "partially-supported", McpContainer: "servers",
				Capabilities: AgentCaps{true, false, false, true, false, true, false, false},
				Paths:        AgentPaths{"", ".agents/skills", "", ".vscode/mcp.json", ""},
			},
			codeCli != "" || exists(filepath.Join(appData, "Code")),
			firstNonEmpty(codeCli, existingOrEmpty(filepath.Join(appData, "Code"))),
		},
		{
			AgentInfo{
				ID: "continue", Name: "Continue", Vendor: "Continue.dev", PriorityTier: 3,
				SupportLevel: "experimental",
				Capabilities: AgentCaps{true, false, true, true, true, false, false, false},
				Paths:        AgentPaths{filepath.Join(home, ".continue", "skills"), ".continue/rules", "", "", ""},
			},
			exists(filepath.Join(home, ".continue")),
			existingOrEmpty(filepath.Join(home, ".continue")),
		},
		{
			AgentInfo{
				ID: "aider", Name: "Aider", Vendor: "Aider", PriorityTier: 3,
				SupportLevel: "experimental",
				Capabilities: AgentCaps{true, false, false, false, true, false, false, false},
			},
			lookAny("aider") != "" || exists(filepath.Join(home, ".aider")),
			existingOrEmpty(filepath.Join(home, ".aider")),
		},
		{
			AgentInfo{
				ID: "kilo-code", Name: "Kilo Code", Vendor: "Kilo", PriorityTier: 3,
				SupportLevel: "experimental", McpContainer: "mcpServers",
				Capabilities: AgentCaps{true, false, true, true, false, true, false, false},
				Paths:        AgentPaths{filepath.Join(home, ".kilo", "skills"), ".kilo/skills", "", ".kilo/mcp.json", ""},
			},
			exists(filepath.Join(home, ".kilo")),
			existingOrEmpty(filepath.Join(home, ".kilo")),
		},
		{
			AgentInfo{
				ID: "zed", Name: "Zed", Vendor: "Zed Industries", PriorityTier: 3,
				SupportLevel: "experimental", McpContainer: "context_servers",
				Capabilities: AgentCaps{true, false, false, false, false, true, false, false},
				Paths:        AgentPaths{"", "", filepath.Join(cfgHome, "zed", "settings.json"), "", ""},
			},
			lookAny("zed") != "" || exists(filepath.Join(cfgHome, "zed")),
			existingOrEmpty(filepath.Join(cfgHome, "zed")),
		},
		{
			AgentInfo{
				ID: "goose", Name: "Goose", Vendor: "Block", PriorityTier: 3,
				SupportLevel: "experimental",
				Capabilities: AgentCaps{true, false, true, true, false, false, false, false},
				Paths:        AgentPaths{filepath.Join(cfgHome, "goose", "skills"), ".agents/skills", "", "", ""},
			},
			lookAny("goose") != "" || exists(filepath.Join(cfgHome, "goose")),
			existingOrEmpty(filepath.Join(cfgHome, "goose")),
		},
		{
			AgentInfo{
				ID: "amp", Name: "Amp", Vendor: "Sourcegraph", PriorityTier: 3,
				SupportLevel: "experimental",
				Capabilities: AgentCaps{true, false, true, true, false, false, false, false},
				Paths:        AgentPaths{filepath.Join(cfgHome, "amp", "skills"), ".agents/skills", "", "", ""},
			},
			lookAny("amp") != "" || exists(filepath.Join(cfgHome, "amp")),
			existingOrEmpty(filepath.Join(cfgHome, "amp")),
		},
		{
			AgentInfo{
				ID: "droid", Name: "Droid", Vendor: "Factory", PriorityTier: 3,
				SupportLevel: "experimental",
				Capabilities: AgentCaps{true, false, true, true, false, false, false, false},
				Paths:        AgentPaths{filepath.Join(home, ".factory", "skills"), ".factory/skills", "", "", ""},
			},
			lookAny("droid") != "" || exists(filepath.Join(home, ".factory")),
			existingOrEmpty(filepath.Join(home, ".factory")),
		},
	}

	out := make([]AgentInfo, 0, len(raw))
	for _, r := range raw {
		a := r.info
		a.Detected = r.det
		a.InstallPath = r.inst
		if a.Paths.GlobalSkillsDir != "" {
			a.InstalledSkillsCount = countSkillDirs(a.Paths.GlobalSkillsDir)
		}
		out = append(out, a)
	}
	return out
}

func findAgent(id string) (AgentInfo, bool) {
	for _, a := range detectAllAgents() {
		if a.ID == id {
			return a, true
		}
	}
	return AgentInfo{}, false
}

func firstExisting(paths ...string) string {
	for _, p := range paths {
		if exists(p) {
			return p
		}
	}
	return ""
}

func existingOrEmpty(p string) string {
	if exists(p) {
		return p
	}
	return ""
}

func firstNonEmpty(vals ...string) string {
	for _, v := range vals {
		if v != "" {
			return v
		}
	}
	return ""
}

func readJSONMap(p string) (map[string]any, error) {
	if !exists(p) {
		return map[string]any{}, nil
	}
	raw, err := os.ReadFile(p)
	if err != nil {
		return nil, err
	}
	if strings.TrimSpace(string(raw)) == "" {
		return map[string]any{}, nil
	}
	var m map[string]any
	if err := json.Unmarshal(raw, &m); err != nil {
		return nil, err
	}
	if m == nil {
		return map[string]any{}, nil
	}
	return m, nil
}
