package main

import (
	"archive/zip"
	"io"
	"os"
	"path/filepath"
	"strings"
	"sync"
)

type mktZipStore struct {
	mu      sync.Mutex
	path    string
	mtime   int64
	size    int64
	rc      *zip.ReadCloser
	bySkill map[string][]*zip.File
}

func (z *mktZipStore) ensureOpen(zipPath string) bool {
	z.mu.Lock()
	defer z.mu.Unlock()
	if zipPath == "" {
		return false
	}
	st, err := os.Stat(zipPath)
	if err != nil || st.IsDir() {
		return false
	}
	if z.rc != nil && z.path == zipPath && z.size == st.Size() && z.mtime == st.ModTime().UnixNano() {
		return true
	}
	if z.rc != nil {
		_ = z.rc.Close()
		z.rc = nil
		z.bySkill = nil
	}
	rc, err := zip.OpenReader(zipPath)
	if err != nil {
		return false
	}
	idx := make(map[string][]*zip.File, 9000)
	for _, f := range rc.File {
		if f.FileInfo().IsDir() {
			continue
		}
		name := strings.ReplaceAll(f.Name, "\\", "/")
		if !strings.HasPrefix(name, "skills/") {
			continue
		}
		parts := strings.SplitN(name, "/", 4)
		if len(parts) < 4 {
			continue
		}
		key := parts[1] + "/" + parts[2]
		idx[key] = append(idx[key], f)
	}
	z.path = zipPath
	z.mtime = st.ModTime().UnixNano()
	z.size = st.Size()
	z.rc = rc
	z.bySkill = idx
	return true
}

func (z *mktZipStore) readSkillFile(zipPath, skillPath, relName string) ([]byte, bool) {
	if !z.ensureOpen(zipPath) {
		return nil, false
	}
	key := strings.Trim(strings.ReplaceAll(skillPath, "\\", "/"), "/")
	want := "skills/" + key + "/" + strings.TrimPrefix(relName, "/")
	z.mu.Lock()
	files := z.bySkill[key]
	z.mu.Unlock()
	for _, f := range files {
		if strings.ReplaceAll(f.Name, "\\", "/") == want {
			rc, err := f.Open()
			if err != nil {
				return nil, false
			}
			b, err := io.ReadAll(io.LimitReader(rc, 4<<20))
			_ = rc.Close()
			if err != nil {
				return nil, false
			}
			return b, true
		}
	}
	return nil, false
}

func (z *mktZipStore) hasSkill(zipPath, skillPath string) bool {
	if !z.ensureOpen(zipPath) {
		return false
	}
	key := strings.Trim(strings.ReplaceAll(skillPath, "\\", "/"), "/")
	want := "skills/" + key + "/SKILL.md"
	z.mu.Lock()
	files := z.bySkill[key]
	z.mu.Unlock()
	for _, f := range files {
		if strings.ReplaceAll(f.Name, "\\", "/") == want {
			return true
		}
	}
	return false
}

func (z *mktZipStore) extractSkill(zipPath, skillPath, dstDir string) bool {
	if !z.ensureOpen(zipPath) {
		return false
	}
	key := strings.Trim(strings.ReplaceAll(skillPath, "\\", "/"), "/")
	prefix := "skills/" + key + "/"
	z.mu.Lock()
	files := z.bySkill[key]
	z.mu.Unlock()
	if len(files) == 0 {
		return false
	}
	cleanDst := filepath.Clean(dstDir)
	if err := os.MkdirAll(cleanDst, 0o755); err != nil {
		return false
	}
	dstPrefix := cleanDst + string(os.PathSeparator)
	buf := make([]byte, 32*1024)
	for _, f := range files {
		name := strings.ReplaceAll(f.Name, "\\", "/")
		if !strings.HasPrefix(name, prefix) {
			continue
		}
		rel := strings.TrimPrefix(name, prefix)
		if rel == "" {
			continue
		}
		target := filepath.Clean(filepath.Join(cleanDst, filepath.FromSlash(rel)))
		if !strings.HasPrefix(target, dstPrefix) {
			continue
		}
		if err := os.MkdirAll(filepath.Dir(target), 0o755); err != nil {
			return false
		}
		in, err := f.Open()
		if err != nil {
			return false
		}
		out, err := os.Create(target)
		if err != nil {
			_ = in.Close()
			return false
		}
		_, copyErr := io.CopyBuffer(out, in, buf)
		_ = in.Close()
		closeErr := out.Close()
		if copyErr != nil || closeErr != nil {
			return false
		}
	}
	return exists(filepath.Join(cleanDst, "SKILL.md"))
}

func (z *mktZipStore) extractPlugin(zipPath, pluginID, dstDir string) bool {
	if !z.ensureOpen(zipPath) {
		return false
	}
	prefix := "plugins/" + strings.Trim(pluginID, "/") + "/"
	z.mu.Lock()
	rc := z.rc
	z.mu.Unlock()
	if rc == nil {
		return false
	}
	cleanDst := filepath.Clean(dstDir)
	if err := os.MkdirAll(cleanDst, 0o755); err != nil {
		return false
	}
	dstPrefix := cleanDst + string(os.PathSeparator)
	buf := make([]byte, 32*1024)
	found := false
	for _, f := range rc.File {
		if f.FileInfo().IsDir() {
			continue
		}
		name := strings.ReplaceAll(f.Name, "\\", "/")
		if !strings.HasPrefix(name, prefix) {
			continue
		}
		rel := strings.TrimPrefix(name, prefix)
		if rel == "" {
			continue
		}
		target := filepath.Clean(filepath.Join(cleanDst, filepath.FromSlash(rel)))
		if !strings.HasPrefix(target, dstPrefix) {
			continue
		}
		if err := os.MkdirAll(filepath.Dir(target), 0o755); err != nil {
			return false
		}
		in, err := f.Open()
		if err != nil {
			return false
		}
		out, err := os.Create(target)
		if err != nil {
			_ = in.Close()
			return false
		}
		_, copyErr := io.CopyBuffer(out, in, buf)
		_ = in.Close()
		closeErr := out.Close()
		if copyErr != nil || closeErr != nil {
			return false
		}
		found = true
	}
	return found && exists(filepath.Join(cleanDst, "plugin.json"))
}

func (a *AppServer) marketplaceZipPath() string {
	candidates := []string{
		filepath.Join(a.store.dataDir, "marketplace.zip"),
		filepath.Join(a.orbitRoot, "marketplace.zip"),
	}
	for _, c := range candidates {
		if exists(c) {
			return c
		}
	}
	return ""
}
