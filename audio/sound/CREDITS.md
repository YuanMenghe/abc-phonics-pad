# 音频来源与授权说明（Audio Credits）

## 1. 26 个自然拼读音素录音（`audio/sound/A.mp3` – `Z.mp3`）
- **原音素来源**：[bblodget/Letter_Sounds](https://github.com/bblodget/Letter_Sounds)（`sounds/a.ogg` – `sounds/z.ogg`）
- **作者**：Brandon Blodget
- **原授权协议**：[GNU General Public License v3.0 (GPL-3.0)](https://www.gnu.org/licenses/gpl-3.0.html)
- **涵盖字母**：全部 26 个英文字母（A–Z）
- **二次加工说明（Modified）**：原始 `.ogg` 音素经静音裁剪、响度归一化（`loudnorm I=-16`）、淡入淡出后，拼接同一语音包的英文示例词（由 `edge-tts` 生成）合并输出为 `audio/sound/{A..Z}.mp3`。
- **衍生授权**：`audio/sound/` 目录下的衍生音频及本项目整体按 **GPL-3.0** 协议公开共享（详见仓库根目录 [LICENSE](../../LICENSE)）。

## 2. 字母名、示例词与游戏提示音（`audio/name/`, `audio/words/`, `audio/sfx/`）
- 使用 `edge-tts`（`en-US-AvaNeural`）通过 [scripts/generate_audio.py](../../scripts/generate_audio.py) 合成。

## 3. 字母教学视频与字母歌音频（`videos/A–Z.mp4`, `audio/song/`）
- 视频与字母歌音频来自网络，仅供家庭学习交流，不适用 GPL，如有侵权请联系删除。
