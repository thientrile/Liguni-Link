// TwinDesk — Copyright (C) 2026 inukaasith. GPL-3.0, see LICENSE.
'use strict';

const GRIP = 80; // what must show of the title bar to drag the window by
const BAR = 40;

// A window whose monitor is gone (unplugged while it was open, or since its place was saved) opens where
// nobody sees it: it comes to the middle of the main monitor.
module.exports = function keepOnScreen(win, screen) {
  const reachable = (b) => screen.getAllDisplays().some(({ workArea: a }) =>
    Math.min(b.x + b.width, a.x + a.width) - Math.max(b.x, a.x) >= GRIP && b.y + BAR > a.y && b.y + BAR <= a.y + a.height);
  const check = () => {
    if (win.isDestroyed() || win.isMinimized()) return; // minimized: once it's restored
    const b = win.getBounds();
    if (reachable(b)) return;
    const a = screen.getPrimaryDisplay().workArea;
    const width = Math.min(b.width, a.width), height = Math.min(b.height, a.height);
    win.setBounds({ x: a.x + Math.round((a.width - width) / 2), y: a.y + Math.round((a.height - height) / 2), width, height });
  };
  win.on('show', check);
  win.on('restore', check);
  screen.on('display-removed', check);
  win.on('closed', () => screen.removeListener('display-removed', check));
};
