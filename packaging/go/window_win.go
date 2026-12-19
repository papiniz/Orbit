package main

import (
	"os"
	"path/filepath"
	"syscall"
	"unsafe"
)

var (
	user32               = syscall.NewLazyDLL("user32.dll")
	dwmapi               = syscall.NewLazyDLL("dwmapi.dll")
	kernel32             = syscall.NewLazyDLL("kernel32.dll")
	procGetWindowLongPtr = user32.NewProc("GetWindowLongPtrW")
	procSetWindowLongPtr = user32.NewProc("SetWindowLongPtrW")
	procCallWindowProcW  = user32.NewProc("CallWindowProcW")
	procSetWindowPos     = user32.NewProc("SetWindowPos")
	procGetWindowRect    = user32.NewProc("GetWindowRect")
	procReleaseCapture   = user32.NewProc("ReleaseCapture")
	procSendMessageW     = user32.NewProc("SendMessageW")
	procPostMessageW     = user32.NewProc("PostMessageW")
	procShowWindow       = user32.NewProc("ShowWindow")
	procIsZoomed         = user32.NewProc("IsZoomed")
	procLoadImageW       = user32.NewProc("LoadImageW")
	procDwmSetAttr       = dwmapi.NewProc("DwmSetWindowAttribute")
	procDwmExtendFrame   = dwmapi.NewProc("DwmExtendFrameIntoClientArea")
	procGetUserLang      = kernel32.NewProc("GetUserDefaultUILanguage")
	procGetSystemMetrics = user32.NewProc("GetSystemMetrics")
	origWndProc          uintptr
	subclassProc         uintptr
)

const (
	gwlStyle        = ^uintptr(15)
	gwlWndProc      = ^uintptr(3)
	wsCaption       = 0x00C00000
	wsThickFrame    = 0x00040000
	wsMinimizeBox   = 0x00020000
	wsMaximizeBox   = 0x00010000
	wsSysMenu       = 0x00080000
	swpFrameChange  = 0x0020
	swpNoMove       = 0x0002
	swpNoSize       = 0x0001
	swpNoZOrder     = 0x0004
	wmNcLBtnDown    = 0x00A1
	wmNcCalcSize    = 0x0083
	wmNcHitTest     = 0x0084
	wmNcActivate    = 0x0086
	htCaption       = 2
	htLeft          = 10
	htRight         = 11
	htTop           = 12
	htTopLeft       = 13
	htTopRight      = 14
	htBottom        = 15
	htBottomLeft    = 16
	htBottomRight   = 17
	wmClose         = 0x0010
	wmSetIcon       = 0x0080
	iconSmall       = 0
	iconBig         = 1
	swMinimize      = 6
	swMaximize      = 3
	swRestore       = 9
	imageIcon       = 1
	lrLoadFromFile  = 0x0010
	dwmDarkMode     = 20
	dwmCornerPref   = 33
	dwmBorderColor  = 34
	dwmRound        = 2
	smCxFrame       = 32
	smCyFrame       = 33
	smCxPaddedBord  = 92
)

type margins struct {
	cxLeftWidth    int32
	cxRightWidth   int32
	cyTopHeight    int32
	cyBottomHeight int32
}

type rect struct {
	left   int32
	top    int32
	right  int32
	bottom int32
}

type ncCalcSizeParams struct {
	rgrc [3]rect
}

func orbitWndProc(hwnd uintptr, msg uint32, wParam, lParam uintptr) uintptr {
	if msg == wmNcCalcSize && wParam != 0 {
		zoomed, _, _ := procIsZoomed.Call(hwnd)
		if zoomed != 0 {
			params := (*ncCalcSizeParams)(unsafe.Pointer(lParam))
			pad, _, _ := procGetSystemMetrics.Call(smCxPaddedBord)
			fx, _, _ := procGetSystemMetrics.Call(smCxFrame)
			fy, _, _ := procGetSystemMetrics.Call(smCyFrame)
			dx := int32(fx + pad)
			dy := int32(fy + pad)
			params.rgrc[0].left += dx
			params.rgrc[0].top += dy
			params.rgrc[0].right -= dx
			params.rgrc[0].bottom -= dy
		}
		return 0
	}

	if msg == wmNcActivate {
		return 1
	}

	if msg == wmNcHitTest {
		res, _, _ := procCallWindowProcW.Call(origWndProc, hwnd, uintptr(msg), wParam, lParam)
		zoomed, _, _ := procIsZoomed.Call(hwnd)
		if zoomed != 0 {
			return res
		}
		var wr rect
		procGetWindowRect.Call(hwnd, uintptr(unsafe.Pointer(&wr)))
		x := int32(int16(lParam & 0xFFFF))
		y := int32(int16((lParam >> 16) & 0xFFFF))
		border := int32(6)
		onLeft := x >= wr.left && x < wr.left+border
		onRight := x <= wr.right && x > wr.right-border
		onTop := y >= wr.top && y < wr.top+border
		onBottom := y <= wr.bottom && y > wr.bottom-border
		if onTop && onLeft {
			return htTopLeft
		}
		if onTop && onRight {
			return htTopRight
		}
		if onBottom && onLeft {
			return htBottomLeft
		}
		if onBottom && onRight {
			return htBottomRight
		}
		if onTop {
			return htTop
		}
		if onBottom {
			return htBottom
		}
		if onLeft {
			return htLeft
		}
		if onRight {
			return htRight
		}
		return res
	}

	ret, _, _ := procCallWindowProcW.Call(origWndProc, hwnd, uintptr(msg), wParam, lParam)
	return ret
}

func makeFrameless(hwnd uintptr) {
	style, _, _ := procGetWindowLongPtr.Call(hwnd, gwlStyle)
	next := (style &^ wsCaption) | wsThickFrame | wsMinimizeBox | wsMaximizeBox | wsSysMenu
	procSetWindowLongPtr.Call(hwnd, gwlStyle, next)

	if origWndProc == 0 {
		subclassProc = syscall.NewCallback(orbitWndProc)
		origWndProc, _, _ = procSetWindowLongPtr.Call(hwnd, gwlWndProc, subclassProc)
	}

	var pref uint32 = dwmRound
	procDwmSetAttr.Call(hwnd, dwmCornerPref, uintptr(unsafe.Pointer(&pref)), unsafe.Sizeof(pref))
	var border uint32 = 0x002B2B2E
	procDwmSetAttr.Call(hwnd, dwmBorderColor, uintptr(unsafe.Pointer(&border)), unsafe.Sizeof(border))
	m := margins{0, 0, 0, 0}
	procDwmExtendFrame.Call(hwnd, uintptr(unsafe.Pointer(&m)))
	procSetWindowPos.Call(hwnd, 0, 0, 0, 0, 0, swpFrameChange|swpNoMove|swpNoSize|swpNoZOrder)
}

func applyNativeIcon(hwnd uintptr, dark bool) {
	name := "orbit.ico"
	raw, err := embeddedUI.ReadFile("ui/assets/" + name)
	if err != nil {
		return
	}
	tmpPath := filepath.Join(os.TempDir(), "orbit-rounded-"+name)
	_ = os.WriteFile(tmpPath, raw, 0o600)
	ptr, err := syscall.UTF16PtrFromString(tmpPath)
	if err != nil {
		return
	}
	hBig, _, _ := procLoadImageW.Call(0, uintptr(unsafe.Pointer(ptr)), imageIcon, 64, 64, lrLoadFromFile)
	hSmall, _, _ := procLoadImageW.Call(0, uintptr(unsafe.Pointer(ptr)), imageIcon, 16, 16, lrLoadFromFile)
	if hBig != 0 {
		procSendMessageW.Call(hwnd, wmSetIcon, iconBig, hBig)
	}
	if hSmall != 0 {
		procSendMessageW.Call(hwnd, wmSetIcon, iconSmall, hSmall)
	}
	var darkVal uint32
	if dark {
		darkVal = 1
	}
	procDwmSetAttr.Call(hwnd, dwmDarkMode, uintptr(unsafe.Pointer(&darkVal)), unsafe.Sizeof(darkVal))
	var border uint32 = 0x00D2DBDE
	if dark {
		border = 0x002D2A24
	}
	procDwmSetAttr.Call(hwnd, dwmBorderColor, uintptr(unsafe.Pointer(&border)), unsafe.Sizeof(border))
}

func winDrag(hwnd uintptr) {
	procReleaseCapture.Call()
	procSendMessageW.Call(hwnd, wmNcLBtnDown, htCaption, 0)
}

func winMinimize(hwnd uintptr) {
	procShowWindow.Call(hwnd, swMinimize)
}

func winToggleMaximize(hwnd uintptr) {
	zoomed, _, _ := procIsZoomed.Call(hwnd)
	if zoomed != 0 {
		procShowWindow.Call(hwnd, swRestore)
	} else {
		procShowWindow.Call(hwnd, swMaximize)
	}
}

func winClose(hwnd uintptr) {
	procPostMessageW.Call(hwnd, wmClose, 0, 0)
}

func detectSystemLang() string {
	langID, _, _ := procGetUserLang.Call()
	if langID&0x3FF == 0x1F {
		return "tr"
	}
	return "en"
}
