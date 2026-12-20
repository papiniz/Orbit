package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

const orbitAppVersion = "1.6.1"

type UpdateStatus struct {
	AppVersion       string `json:"appVersion"`
	LatestAppVersion string `json:"latestAppVersion"`
	AppUpdateAvail   bool   `json:"appUpdateAvailable"`
	AppReleaseURL    string `json:"appReleaseUrl"`
	AppDownloadURL   string `json:"appDownloadUrl"`
	AppSHA256        string `json:"appSha256"`
	LocalMktVersion  string `json:"localMarketplaceVersion"`
	RemoteMktVersion string `json:"remoteMarketplaceVersion"`
	MktUpdateAvail   bool   `json:"marketplaceUpdateAvailable"`
	RemoteFiles      int    `json:"remoteFiles"`
	RemoteZipSize    int64  `json:"remoteZipSize"`
	CheckedAt        string `json:"checkedAt"`
	Error            string `json:"error"`
}

func readLocalMarketplaceVersion(dataDir string) string {
	b, err := os.ReadFile(filepath.Join(dataDir, "marketplace", ".orbit-installed"))
	if err != nil {
		return "0"
	}
	v := strings.TrimSpace(string(b))
	if v == "" {
		return "0"
	}
	return v
}

func compareVersions(a, b string) int {
	pa := strings.Split(strings.TrimPrefix(strings.TrimSpace(a), "v"), ".")
	pb := strings.Split(strings.TrimPrefix(strings.TrimSpace(b), "v"), ".")
	n := len(pa)
	if len(pb) > n {
		n = len(pb)
	}
	for i := 0; i < n; i++ {
		var va, vb int
		if i < len(pa) {
			_, _ = fmt.Sscanf(pa[i], "%d", &va)
		}
		if i < len(pb) {
			_, _ = fmt.Sscanf(pb[i], "%d", &vb)
		}
		if va < vb {
			return -1
		}
		if va > vb {
			return 1
		}
	}
	return 0
}

func (a *AppServer) checkUpdates() UpdateStatus {
	st := UpdateStatus{
		AppVersion:      orbitAppVersion,
		LocalMktVersion: readLocalMarketplaceVersion(a.store.dataDir),
		CheckedAt:       time.Now().UTC().Format(time.RFC3339),
	}

	if base := defaultMarketplaceBaseURL(); base != "" {
		mf, err := fetchRemoteManifest(base)
		if err != nil {
			st.Error = err.Error()
		} else {
			st.RemoteMktVersion = mf.Version
			st.RemoteFiles = mf.Files
			st.RemoteZipSize = mf.archiveSize()
			if mf.Version != "" && compareVersions(st.LocalMktVersion, mf.Version) < 0 {
				st.MktUpdateAvail = true
			}
		}
	}

	c := &http.Client{Timeout: 6 * time.Second}
	req, _ := http.NewRequest("GET", "https://api.github.com/repos/papiniz/Orbit/releases/latest", nil)
	req.Header.Set("User-Agent", "Orbit-Updater/"+orbitAppVersion)
	if resp, err := c.Do(req); err == nil {
		defer resp.Body.Close()
		if resp.StatusCode == http.StatusOK {
			var rel struct {
				TagName string `json:"tag_name"`
				HTMLURL string `json:"html_url"`
				Assets  []struct {
					Name               string `json:"name"`
					BrowserDownloadURL string `json:"browser_download_url"`
				} `json:"assets"`
			}
			if err := json.NewDecoder(resp.Body).Decode(&rel); err == nil && rel.TagName != "" {
				latest := strings.TrimPrefix(strings.TrimSpace(rel.TagName), "v")
				st.LatestAppVersion = latest
				st.AppReleaseURL = rel.HTMLURL
				for _, as := range rel.Assets {
					if strings.EqualFold(as.Name, "Orbit.exe") {
						st.AppDownloadURL = as.BrowserDownloadURL
					}
					if strings.EqualFold(as.Name, "Orbit.exe.sha256") {
						if sr, sErr := c.Get(as.BrowserDownloadURL); sErr == nil && sr.StatusCode == http.StatusOK {
							if sb, rErr := io.ReadAll(io.LimitReader(sr.Body, 256)); rErr == nil {
								fields := strings.Fields(string(sb))
								if len(fields) > 0 && len(fields[0]) == 64 {
									st.AppSHA256 = strings.ToLower(fields[0])
								}
							}
							_ = sr.Body.Close()
						}
					}
				}
				if latest != "" && compareVersions(orbitAppVersion, latest) < 0 {
					st.AppUpdateAvail = true
				}
			}
		}
	}
	return st
}

func (a *AppServer) startRemoteUpdate() InstallProgress {
	a.instMu.Lock()
	if a.instProg.State == "scanning" || a.instProg.State == "copying" {
		p := a.instProg
		a.instMu.Unlock()
		return p
	}
	if defaultMarketplaceBaseURL() == "" {
		a.instProg = InstallProgress{State: "error", Error: "uzak guncelleme adresi tanimli degil"}
		p := a.instProg
		a.instMu.Unlock()
		return p
	}
	a.instProg = InstallProgress{
		State:          "copying",
		SourceDir:      "Orbit Cloud",
		TargetDir:      filepath.Join(a.store.dataDir, "marketplace.zip"),
		TotalFiles:     remoteMktFiles,
		RemainingFiles: remoteMktFiles,
		TotalBytes:     remoteMktGzSize,
		RemainingBytes: remoteMktGzSize,
	}
	a.instMu.Unlock()
	go func() {
		mf, err := downloadMarketplaceZip(a.store.dataDir, func(pct, copiedFiles int, copiedBytes, totalBytes int64, eta int, current string) {
			remFiles := mfFilesOrDefault(copiedFiles)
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

func (a *AppServer) startAppSelfUpdate() (map[string]any, error) {
	st := a.checkUpdates()
	if !st.AppUpdateAvail || st.AppDownloadURL == "" {
		return nil, errors.New("indirilebilir yeni Orbit.exe surumu bulunamadi")
	}
	if !strings.HasPrefix(st.AppDownloadURL, "https://github.com/papiniz/Orbit/") {
		return nil, errors.New("guvenilmeyen indirme kaynagi")
	}
	exePath, err := os.Executable()
	if err != nil {
		return nil, err
	}
	newPath := exePath + ".new"
	client := &http.Client{Timeout: 0}
	resp, err := client.Get(st.AppDownloadURL)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("HTTP %d", resp.StatusCode)
	}
	out, err := os.Create(newPath)
	if err != nil {
		return nil, err
	}
	h := sha256.New()
	if _, err := io.Copy(io.MultiWriter(out, h), resp.Body); err != nil {
		_ = out.Close()
		_ = os.Remove(newPath)
		return nil, err
	}
	_ = out.Close()
	got := hex.EncodeToString(h.Sum(nil))
	if st.AppSHA256 != "" && got != st.AppSHA256 {
		_ = os.Remove(newPath)
		return nil, errors.New("Orbit.exe SHA-256 dogrulamasi basarisiz")
	}
	pid := os.Getpid()
	ps := fmt.Sprintf("while (Get-Process -Id %d -ErrorAction SilentlyContinue) { Start-Sleep -Milliseconds 250 }; Move-Item -Force '%s' '%s'; Start-Process '%s'",
		pid,
		strings.ReplaceAll(newPath, "'", "''"),
		strings.ReplaceAll(exePath, "'", "''"),
		strings.ReplaceAll(exePath, "'", "''"),
	)
	cmd := exec.Command("powershell.exe", "-NoProfile", "-WindowStyle", "Hidden", "-Command", ps)
	if err := cmd.Start(); err != nil {
		return nil, err
	}
	go func() {
		time.Sleep(400 * time.Millisecond)
		os.Exit(0)
	}()
	return map[string]any{"ok": true, "version": st.LatestAppVersion}, nil
}

func mfFilesOrDefault(copied int) int {
	rem := remoteMktFiles - copied
	if rem < 0 {
		return 0
	}
	return rem
}
