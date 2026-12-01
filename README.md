# ABC 自然拼读小键盘（ABC Phonics Pad）

一款专为 3–6 岁儿童设计的**手机 + 平板全屏自适应**英语字母与自然拼读启蒙网页，打开即玩，零构建依赖，可直接部署到 GitHub Pages。默认采用护眼柔和的「奶油柔彩」主题（支持 `?theme=classic` 等切换）。

## 核心亮点

1. **三合一简洁模式，孩子不迷路**
   - **`🎵 认一认`（初阶认读与拼读单词）**：全宽软萌果冻大按键（支持横屏切换 QWERTY 仿真键盘，支持《字母歌》逐字放大光晕动效），底部自适应展示当前字母的拼读示例与 **3 个高频点读单词卡片**，一键跳转「看一看」。
   - **`✨ 看一看`（独立字母演示页）**：首屏是 26 个手写体大小写字母表，点击字母后才开始；先按笔顺逐笔动画演示**大写与小写写法**（带笔顺序号与起笔方向箭头），同步播报字母名与自然拼读音，随后自动接播对应 **A–Z 720p 教学视频**；播完回到静态写法卡并提供「▶ 再看一遍」。详情页右上角「⊞」返回字母表，底部多排 A–Z 选字条可随时切换字母。
   - **`🎯 考一考`（互动巩固 + 全屏写一写 + 100 分奖励）**：包含「🔊 听字母」、「🗣️ 听拼读」、「🐣 找小宝宝」与新增的「✏️ 写一写」四种题型，题目语音先正常速度播一遍、再 0.8 倍慢速播一遍：
     - **✏️ 写一写**：全屏大描红板，依次描完大写（+1 分）和小写（+1 分）；如果某一笔写偏、笔顺错或方向反了，系统会自动擦掉该笔并播放一遍正确示范后再重写；
     - **积分与满分奖励**：听字母/听拼读/找小宝宝首次答对 **+2 分**、二次答对 **+1 分**、触发提示后答对 **0 分**（写一写大小写各 1 分），进度自动保存在本地；达到或超过 **100 分**按 100 分触发全屏奖杯彩带欢呼奖励并清零开启新一轮挑战。

2. **多端零滚动自适应**
   - **手机竖屏 / 平板竖屏**：键盘紧凑防拉伸，底部单词卡随剩余空间撑开，图片和字号按卡片大小等比缩放；「看一看」底部选字条在手机竖屏为 7×4 多排、横屏为 13×2 双排，全部可见无需滑动。
   - **平板横屏 / 电脑桌面**：全宽《字母歌》挂图或 QWERTY 仿真键盘搭配底部大单词条，并支持实体键盘 `A–Z` 与左右方向键操作。

3. **真人自然拼读 + 完整 A–Z 音频与视频**
   - 内置 26 个真人自然拼读音素（`audio/sound/`）、字母名、78 个单词发音、提示音效、`audio/song/` 同步字母歌，以及 `videos/A.mp4`–`Z.mp4` 教学短视频，兼容 Web Speech API 兜底。

## 目录结构

```text
abc-phonics-pad/
├── index.html
├── manifest.json
├── icon.svg
├── css/
│   ├── style.css
│   └── themes.css
├── js/
│   ├── letters-data.js
│   ├── audio-engine.js
│   ├── tracer.js
│   ├── theater.js
│   ├── game.js
│   └── app.js
├── audio/                # 字母名、真人自然拼读、单词、音效与字母歌（audio/song/）
├── videos/               # A.mp4 ~ Z.mp4（720p 教学短视频）
├── scripts/generate_audio.py
└── docs/gemini-video-prompts.md
```

## 部署到 GitHub Pages（3 步）

1. 在 GitHub 新建一个仓库（例如 `abc-phonics-pad`）。
2. 将本目录所有文件推送到该仓库的 `main` 分支：
   ```bash
   git init
   git add .
   git commit -m "feat: initial ABC phonics pad"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/abc-phonics-pad.git
   git push -u origin main
   ```
3. 打开 GitHub 仓库的 **Settings → Pages → Build and deployment**：
   - Source 选择 **Deploy from a branch**
   - Branch 选择 **main** / **/(root)**，点击 **Save**。
   等待约 1 分钟即可在手机和平板浏览器打开专属链接，并可通过浏览器「添加到主屏幕」作为全屏应用使用！

## 开源许可与素材来源

- **项目协议**：本项目代码与自制脚本采用 **GNU GPL v3.0** 开源（详见 [LICENSE](LICENSE)）。
- **26 个字母自然拼读音素**（`audio/sound/A.mp3`–`Z.mp3`）：来自 [bblodget/Letter_Sounds](https://github.com/bblodget/Letter_Sounds)（作者 Brandon Blodget，GPL-3.0 协议），经裁剪静音、响度归一化并拼接 `edge-tts` 示例词后使用，详细变更记录见 [audio/sound/CREDITS.md](audio/sound/CREDITS.md)。原 TTS 拼读音频本地备份在 `audio/sound_tts_backup/`（已加入 `.gitignore`）。
- **字母名、示例词与游戏提示音**（`audio/name/`、`audio/words/`、`audio/sfx/`）：使用 `edge-tts` 生成。
- **字母教学视频与字母歌音频**（`videos/A.mp4`–`Z.mp4`、`audio/song/`）：视频与字母歌音频来自网络，仅供家庭学习交流，不适用 GPL，如有侵权请联系删除。
