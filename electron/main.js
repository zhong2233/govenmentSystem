const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');

const createWindow = () => {
    const win = new BrowserWindow({
        width: 800,
        height: 600,
        minWidth: 800,
        minHeight: 600,
        backgroundColor: '#3aa0ff',
        titleBarStyle: 'hidden',
        titleBarOverlay: {
            color: '#3aa0ff',
            symbolColor: '#ffffff'
        },
        webPreferences: {
            preload: path.join(__dirname, 'preload.js')
        }
    });

    // 锁定等比例缩放（保持宽高比）
    win.setAspectRatio(800 / 600)

    win.loadURL('http://localhost:5173');
};

app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    createWindow();
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0)
            createWindow();
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin')
        app.quit();
});

