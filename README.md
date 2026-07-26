# 🖼️ Image Upscaler Pro 3D — Premium Edition

> Glassmorphism · 3D tilt · Particle background · Animated gradients.
> Built & powered by **@cyber_bot01**.
> **Zero dependencies** — pure Node built-ins.

## ✨ What's new in 3D edition
- 🌌 **3D particle network** in the background (60+ connected nodes, mouse-parallax)
- 🪟 **Glassmorphism cards** with animated gradient borders
- 🎴 **Real 3D tilt** on the main upload card (follows your mouse)
- 💎 **Animated rotating 3D cube logo**
- 🖱️ **Cursor-following glow** effect
- ✨ **Floating drop icon** with pulsing rings
- 🎨 **Animated gradient text** (gradient shifts every few seconds)
- 🌈 **Tri-color animated gradient blobs** floating in the background
- 📱 **Fully responsive** — works perfectly on mobile
- 🎉 **Bouncing result emoji** and shine effects

## 🚀 Run

```bash
node src/server.js
```

Open → http://localhost:3000

That's it. **No `npm install` needed.**

## 🔌 API
| Method | Path           | Description                  |
|--------|----------------|------------------------------|
| GET    | `/api/health`  | server status                |
| GET    | `/api/info`    | supported scales/formats     |
| POST   | `/api/upscale` | multipart `image` + `scale`  |

Every API response includes `"credit": "@cyber_bot01"`.

## 🏷️ Credits
- Engine scraper refactored from original by **TEAM MRS**
- 3D UI designed and shipped by **@cyber_bot01**
