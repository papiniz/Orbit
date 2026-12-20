package main

import (
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

const orbitAppVersion = "1.4.0"

type UpdateStatus struct {
	AppVersion        string `json:"appVersion"`
	LatestAppVersion  string `json:"latestAppVersion"`
	AppUpdateAvail    bool   `json:"appUpdateAvailable"`
	AppReleaseURL     string `json:"appReleaseUrl"`
	LocalMktVersion   string `json:"localMarketplaceVersion"`
	RemoteMktVersion  string `json:"remoteMarketplaceVersion"`
	MktUpdateAvail    bool   `json:"marketplaceUpdateAvailable"`
	RemoteFiles       int    `json:"remoteFiles"`
	RemoteZipSize     int64  `json:"remoteZipSize"`
	CheckedAt         string `json:"checkedAt"`
	Error             string `json:"error"`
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
			if mf.Version != "" && mf.Version != st.LocalMktVersion {
				st.MktUpdateAvail = true
			}
		}
	}

	c := &http.Client{Timeout: 5 * time.Second}
	req, _ := http.NewRequest("GET", "https://api.github.com/repos/papiniz/Orbit/releases/latest", nil)
	req.Header.Set("User-Agent", "Orbit-Updater/1.4")
	if resp, err := c.Do(req); err == nil {
		defer resp.Body.Close()
		if resp.StatusCode == http.StatusOK {
			var rel struct {
				TagName string `json:"tag_name"`
				HTMLURL string `json:"html_url"`
			}
			if err := json.NewDecoder(resp.Body).Decode(&rel); err == nil && rel.TagName != "" {
				latest := strings.TrimPrefix(strings.TrimSpace(rel.TagName), "v")
				st.LatestAppVersion = latest
				st.AppReleaseURL = rel.HTMLURL
				if latest != "" && latest != orbitAppVersion {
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

func mfFilesOrDefault(copied int) int {
	rem := remoteMktFiles - copied
	if rem < 0 {
		return 0
	}
	return rem
}
