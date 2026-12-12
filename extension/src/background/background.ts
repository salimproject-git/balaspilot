// Service worker minimal: klik ikon extension membuka side panel.
// Dipanggil di top-level karena service worker hidup ulang setiap sesi browser.
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error)
