# Gemini 26 字母 10 秒教学小视频：分组策略与完整 Prompt 指南

本指南专门用于配合本网页的 `videos/` 自动播放模块。你可以按下面的批次，分几天用 Gemini（每次生成 8~10 秒短视频）把 26 个字母小剧场全部做齐。

---

## 一、推荐策略：两种方案怎么选？

### 方案 A（强烈推荐）：1 个字母 = 1 条 8–10 秒独立视频（共 26 条）
- **为什么更好**：每个字母都有完整 10 秒戏份（大小写出场 + 形状记忆 + 象形变身 + 自然拼读口号），孩子在网页点哪个字母就单独播哪条，完全不用手动切片段；画面也不挤，不会一次出现 3 个字母分散幼儿注意力。
- **放进网页**：导出后直接重命名为 `A.mp4`、`B.mp4` ... `Z.mp4` 丢进 `videos/` 文件夹，网页会自动优先播放真实视频。

### 方案 B（省额度备选）：3 个字母合成 1 条 10 秒（共 9 条）
- 如果想快速生成或节省视频生成次数，可以把 3 个字母做成一条 10 秒三幕短片（`0–3.3s`、`3.3–6.6s`、`6.6–10s`）。
- 本网页已在 `videos/manifest.json` 预留了按秒数自动切片播放的接口，在 `segments` 里写好起止秒数即可（见文末模板）。

---

## 二、全套统一画风词典（Master Style Bible）

为了保证 26 条视频像同一套专业动画片一样统一、护眼、不乱码，**所有 Prompt 都固定遵循以下视觉规范**：

1. **统一画风**：Pixar 风格软萌 3D 黏土玩具动画（cute 3D claymation storybook style），暖奶油色木纹小舞台背景（warm pastel cream playroom table），柔和阳光影棚光。
2. **启蒙字体锁死**：特别声明小写字母 `a` 和 `g` 必须为**单层幼儿手写体**（single-story handwritten style lowercase `a` / `g`），避免印刷体双层 `a`/`g` 干扰认字；**不要出现多余字幕或乱码背景字**。
3. **黄金 10 秒 3 幕节奏**：
   - **0–3 秒（认大小写）**：圆润的大写妈妈和小写宝宝跳上台击掌，做出对应「形状记忆小动作」（如 `B/b` 拍圆肚子、`C/c` 双胞胎抱抱）。
   - **3–7 秒（象形变身 + 自然拼读）**：魔法闪光一亮，核心示例物从字母旁边蹦出来互动，旁白清晰读出 **字母名 + 自然拼读音 + 示例词**。
   - **7–10 秒（快乐定格）**：彩带星星散落，大小写字母和动物/物品一起挥手比耶，画面干净定格。

---

## 三、26 个字母 6 批生成计划（建议按优先级分批做）

| 批次 | 字母 | 教学重点 & 核心锚定词 |
|---|---|---|
| **第 1 批（最优先）** | `A, E, I, O, U` | 5 个超级元音皇冠组：apple, egg, igloo, octopus, umbrella |
| **第 2 批** | `B, C, D, F, G` | 高频辅音 + `B/b` vs `D/d` 肚子朝向区分：ball, cat, dog, fish, goat |
| **第 3 批** | `H, J, K, L, M` | 动作记忆动物组：hat, jam, kite, lion, monkey |
| **第 4 批** | `N, P, Q, R, S` | 易混镜像 `P/p` vs `Q/q` + 高频辅音：nest, pig, queen, rabbit, sun |
| **第 5 批** | `T, V, W` | 交通与自然组：tiger, van, whale |
| **第 6 批（压轴）** | `X, Y, Z` | 特别音组（`X` 教词尾 `/ks/` 如 `fox`）：fox, yo-yo, zebra |

---

## 四、26 个字母可直接复制的英文 Prompt（含中文分镜）

> 使用小贴士：每次生成前复制对应字母整段英文 Prompt 给 Gemini（支持 16:9 或 1:1 比例，网页播放器均可自适应居中显示）。

### 第 1 批：超级元音皇冠组（A, E, I, O, U）

#### 1. `A.mp4` — **A a · Apple 🍎**
- **中文分镜**：戴小金皇冠的大 `A` 和单层圆肚皮小 `a` 跳上奶油桌面碰拳；闪光变出红苹果，旁白读 `"A says ah, ah, apple!"`；小 `a` 啃一口苹果开心摇摆。
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame with no extra subtitles. 0-3s: A cheerful golden-orange uppercase letter "A" wearing a tiny crown and a smaller rounded single-story lowercase "a" bounce onto the stage and high-five; the uppercase "A" looks like a pointy little house while lowercase "a" shows its round belly. 3-7s: With a sparkle magic burst, a glossy red apple pops beside them and bounces joyfully; upbeat friendly female voiceover clearly says: "A! ah, ah, apple!" 7-10s: Tiny colorful stars float around as "A", "a", and the smiling apple wave happily together.
```

#### 2. `E.mp4` — **E e · Egg 🥚**
- **中文分镜**：大 `E` 和小 `e` 登场，白鸡蛋摇摇晃晃裂开钻出可爱小黄鸡，读 `"E says eh, eh, egg!"`。
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, no extra text clutter. 0-3s: A warm sunny-gold uppercase "E" and rounded lowercase "e" hop onto the wooden playmat and wiggle side by side. 3-7s: A smooth white egg rolls in, cracks open gently with golden sparkles, and a cute fluffy yellow chick peeks out smiling; friendly female voiceover says: "E! eh, eh, egg!" 7-10s: "E", "e", and the happy chick inside its eggshell bounce in rhythm as soft stars shimmer.
```

#### 3. `I.mp4` — **I i · Igloo 🧊**
- **中文分镜**：戴上下横帽的大 `I` 和头顶圆点的小 `i` 登场（小 `i` 的小圆点调皮弹跳），旁白边变出晶莹小冰屋和小企鹅，读 `"I says ih, ih, igloo!"`。
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean visuals. 0-3s: A tall golden uppercase "I" with clear top and bottom crossbars stands beside a cute lowercase "i" whose round dot bounces playfully above its head. 3-7s: Gentle snowflakes swirl and form a cozy glowing ice igloo with a tiny penguin waving at the door; friendly female voiceover says: "I! ih, ih, igloo!" 7-10s: "I", "i", and the igloo sparkle happily in warm sunlight.
```

#### 4. `O.mp4` — **O o · Octopus 🐙**
- **中文分镜**：圆滚滚双胞胎大 `O` 和小 `o` 滚动出场并抱在一起；跳出一只笑着打招呼的紫色小章鱼，读 `"O says aw, aw, octopus!"`。
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: Twin circular clay characters—big uppercase "O" and smaller lowercase "o"—roll in together and hug like matching twin rings. 3-7s: Soft bubbles float up as a cheerful pastel-coral baby octopus pops out from the big "O" wiggle-dancing with eight cute tentacles; friendly female voiceover says: "O! aw, aw, octopus!" 7-10s: "O", "o", and the smiling octopus blow tiny soap bubbles.
```

#### 5. `U.mp4` — **U u · Umbrella ☂️**
- **中文分镜**：像小杯子的大 `U` 和小 `u` 出场；天上落下亮晶晶的小雨滴，大 `U` 倒扣变成一把彩虹小雨伞挡雨，读 `"U says uh, uh, umbrella!"`。
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: A friendly golden uppercase "U" and lowercase "u" bounce onto the warm cream stage and spin happily. 3-7s: Tiny sparkly raindrops begin to fall, and a bright rainbow umbrella pops open overhead to shelter both letters as lowercase "u" giggles; friendly female voiceover says: "U! uh, uh, umbrella!" 7-10s: Sunbeams break through, forming a mini rainbow behind "U", "u", and the umbrella.
```

---

### 第 2 批：启蒙高频辅音组（B, C, D, F, G）

#### 6. `B.mp4` — **B b · Ball ⚽**
- **中文分镜**：大 `B` 拍拍两个圆肚子，小 `b` 拍拍朝右的大圆肚子；滚来一颗弹性十足的彩球弹跳，读 `"B says buh, buh, ball!"`。
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: A peach-coral uppercase "B" pats its two round bellies while cute lowercase "b" proudly shows its single round belly facing right. 3-7s: A bright colorful striped toy ball bounces into the scene, and "B" and "b" bounce playfully with it; friendly female voiceover clearly says: "B! buh, buh, ball!" 7-10s: The ball lands gently between "B" and "b" as confetti stars pop.
```

#### 7. `C.mp4` — **C c · Cat 🐱**
- **中文分镜**：双胞胎大 `C` 和小 `c` 一大一小依偎在一起；跳出圆乎乎的小橘猫蹭蹭它们撒娇，读 `"C says kuh, kuh, cat!"`。
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: Matching twin clay letters uppercase "C" and smaller lowercase "c" slide onto the cream table and hug gently. 3-7s: A fluffy cute clay kitten pops out from the curve of "C", purring and batting at a yarn ball; friendly female voiceover clearly says: "C! kuh, kuh, cat!" 7-10s: "C", "c", and the happy kitten blink slowly with tiny hearts floating up.
```

#### 8. `D.mp4` — **D d · Dog 🐶**
- **中文分镜**：大 `D` 和圆肚子朝左的小 `d` 登场（用柔和闪光强调小 `d` 肚子朝左！）；摇尾巴的小狗叼着骨头跑出来，读 `"D says duh, duh, dog!"`。
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: A coral-orange uppercase "D" hops in beside lowercase "d", which cheerfully highlights its round belly facing left. 3-7s: A friendly floppy-eared puppy trots in wagging its tail happily; friendly female voiceover clearly says: "D! duh, duh, dog!" 7-10s: The puppy gives a tiny joyful bark and sits smiling between "D" and "d".
```

#### 9. `F.mp4` — **F f · Fish 🐟**
- **中文分镜**：大 `F` 和弯头小 `f` 摇晃；水花泡沫变出一条吐泡泡的小金鱼游来游去，读 `"F says fff, fff, fish!"`。
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: A playful coral uppercase "F" and curved-top lowercase "f" spring onto the cream stage. 3-7s: Shimmering water bubbles float around as a cheerful bright orange clay fish swims playfully in mid-air; friendly female voiceover says: "F! fff, fff, fish!" 7-10s: "F", "f", and the happy little fish blow matching bubbles together.
```

#### 10. `G.mp4` — **G g · Goat 🐐**
- **中文分镜**：大 `G` 和**单层手写体小 `g`**（圆脸+弯尾巴）摇尾巴登场；白绵绵可爱小山羊跳出来嚼嫩草，读 `"G says guh, guh, goat!"`。
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: A warm coral uppercase "G" and a clear single-story handwritten lowercase "g" with a cute curved tail bounce onto the stage. 3-7s: A friendly baby white goat wearing a tiny bell trots out cheerfully; friendly female voiceover says: "G! guh, guh, goat!" 7-10s: "G", "g", and the baby goat nod together with sparkly stars.
```

---

### 第 3 批：活力动感辅音组（H, J, K, L, M）

#### 11. `H.mp4` — **H h · Hat 👒**
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: A mint-green uppercase "H" and chair-shaped lowercase "h" march cheerfully onto the stage. 3-7s: A colorful striped sun hat floats down and lands neatly on top of "H" and "h" with sparkles; friendly female voiceover says: "H! huh, huh, hat!" 7-10s: Both letters wiggle proudly under the cute hat.
```

#### 12. `J.mp4` — **J j · Jam 🍓**
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: A mint-green umbrella-hook uppercase "J" and dotted lowercase "j" jump joyfully onto the cream playmat. 3-7s: A cute glass jar of bright strawberry jam with a gingham lid pops up and wobbles like jelly; friendly female voiceover says: "J! juh, juh, jam!" 7-10s: "J", "j", and the smiling jam jar bounce together.
```

#### 13. `K.mp4` — **K k · Kite 🪁**
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: Mint-green uppercase "K" and smaller lowercase "k" strike cheerful poses side by side. 3-7s: A bright diamond kite with colorful ribbon tails swoops gracefully through a gentle breeze above them; friendly female voiceover says: "K! kuh, kuh, kite!" 7-10s: "K" holds the kite string as "k" cheers happily.
```

#### 14. `L.mp4` — **L l · Lion 🦁**
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: A tall mint-green uppercase "L" and slender lowercase "l" with a tiny bottom curl bounce onto the stage. 3-7s: A friendly fluffy baby lion with a round golden mane peeks out and lets out a cute playful mini-roar; friendly female voiceover says: "L! lll, lll, lion!" 7-10s: "L", "l", and the smiling baby lion wave paws together.
```

#### 15. `M.mp4` — **M m · Monkey 🐵**
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: A mint-green mountain-peak uppercase "M" and double-arch lowercase "m" bounce onto the tabletop. 3-7s: A playful brown clay baby monkey swings in holding a yellow banana and giggles; friendly female voiceover says: "M! mmm, mmm, monkey!" 7-10s: The monkey hangs playfully on "M" as "m" claps happily.
```

---

### 第 4 批：易混镜像重点组（N, P, Q, R, S）

#### 16. `N.mp4` — **N n · Nest 🪹**
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: A sky-blue uppercase "N" and cozy arch-shaped lowercase "n" hop gently onto the cream table. 3-7s: A warm woven twig bird nest appears with two tiny blue birds chirping sweetly inside; friendly female voiceover says: "N! nnn, nnn, nest!" 7-10s: "N", "n", and the baby birds sway softly together.
```

#### 17. `P.mp4` — **P p · Pig 🐷**
- **重点设计**：强调小 `p` 棍子往下伸、圆圆头朝右，和下一条 `Q/q` 区分！
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: A sky-blue uppercase "P" and lowercase "p" (clearly showing its stem going down and round loop facing right) pop onto the stage. 3-7s: A chubby pink clay piggy bounces in with a curly tail and cute wiggle; friendly female voiceover says: "P! puh, puh, pig!" 7-10s: "P", "p", and the smiling piggy dance happily with floating stars.
```

#### 18. `Q.mp4` — **Q q · Queen 👸**
- **重点设计**：强调小 `q` 圆圆头朝左、长尾巴向下勾，和 `p` 区分！
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: A sky-blue round uppercase "Q" with its little kickstand and lowercase "q" (loop facing left, straight tail down with a small right hook) spin onto the playmat. 3-7s: A sparkling golden tiara floats gently onto a friendly smiling storybook queen beside them; friendly female voiceover says: "Q! kwuh, kwuh, queen!" 7-10s: "Q", "q", and the cheerful queen curtsy together amid golden sparkles.
```

#### 19. `R.mp4` — **R r · Rabbit 🐰**
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: A sky-blue uppercase "R" and sprout-shaped lowercase "r" hop onto the stage. 3-7s: A fluffy white bunny with floppy pink ears hops into the frame holding a tiny orange carrot; friendly female voiceover says: "R! rrr, rrr, rabbit!" 7-10s: "R", "r", and the happy bunny hop in rhythm.
```

#### 20. `S.mp4` — **S s · Sun ☀️**
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: Matching twin clay letters big uppercase "S" and smaller lowercase "s" wiggle in together side by side. 3-7s: A bright smiling golden sun rises smoothly behind them, casting warm cheerful rays across the playroom table; friendly female voiceover says: "S! sss, sss, sun!" 7-10s: "S", "s", and the glowing sun wink and smile together.
```

---

### 第 5 批：交通与自然辅音组（T, V, W）

#### 21. `T.mp4` — **T t · Tiger 🐯**
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: A sky-blue uppercase "T" and lowercase "t" march boldly onto the cream stage. 3-7s: An adorable friendly baby orange tiger cub with soft black stripes bounds in and stretches playfully; friendly female voiceover says: "T! tuh, tuh, tiger!" 7-10s: "T", "t", and the smiling tiger cub high-five.
```

#### 22. `V.mp4` — **V v · Van 🚐**
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: Twin lavender-purple letters uppercase "V" and smaller lowercase "v" glide onto the tabletop. 3-7s: A cute pastel-mint toy camper van rolls smoothly across the stage with a cheerful beep-beep; friendly female voiceover says: "V! vvv, vvv, van!" 7-10s: "V" and "v" peek out of the toy van windows waving.
```

#### 23. `W.mp4` — **W w · Whale 🐳**
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: Twin lavender uppercase "W" and smaller lowercase "w" bounce like wavy ripples onto the stage. 3-7s: A chubby smiling baby blue whale splashes gently in a soft puddle and sprays a tiny rainbow water spout; friendly female voiceover says: "W! wuh, wuh, whale!" 7-10s: "W", "w", and the happy whale splash joyfully.
```

---

### 第 6 批：压轴特别字母组（X, Y, Z）

#### 24. `X.mp4` — **X x · Fox 🦊（重点教词尾 `/ks/`，绝不用易混淆的 xylophone）**
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: Twin lavender crossed letters uppercase "X" and smaller lowercase "x" jump onto the stage in an X-pose. 3-7s: A cute fluffy orange baby fox trots up beside them as the lowercase "x" glows brightly at the end of a floating toy block spelling "f-o-x"; friendly female voiceover clearly says: "X! ks, ks, fox!" 7-10s: "X", "x", and the clever smiling fox wag its bushy tail.
```

#### 25. `Y.mp4` — **Y y · Yo-yo 🪀**
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: A lavender tree-branch uppercase "Y" and long-tailed lowercase "y" spring onto the cream stage. 3-7s: A bright red-and-yellow wooden yo-yo drops down and spins smoothly back up in rhythm; friendly female voiceover says: "Y! yuh, yuh, yo-yo!" 7-10s: "Y", "y", and the bouncing yo-yo sparkle cheerfully.
```

#### 26. `Z.mp4` — **Z z · Zebra 🦓**
```text
A 10-second 3D Pixar-style cute claymation educational video for toddlers on a warm pastel cream tabletop, clean frame. 0-3s: Twin zigzag lavender letters uppercase "Z" and smaller lowercase "z" zip onto the stage with sparkling trails. 3-7s: A cute black-and-white striped baby zebra trots in playfully and shakes its mane; friendly female voiceover says: "Z! zzz, zzz, zebra!" 7-10s: "Z", "z", and the smiling zebra celebrate with colorful confetti stars.
```

---

## 五、备选方案 B：3 字母拼盘 Prompt 模板（仅做 9 条省额度）

如果你想把 `A, B, C` 放在同一条 10 秒视频里，生成 `batch_abc.mp4` 放进 `videos/`，可以参考下面模板（生成后在 `videos/manifest.json` 填入对应秒数即可）：

```text
A 10-second fast-paced 3-part 3D Pixar-style claymation phonics showcase on a warm cream tabletop, clean visuals.
0-3.3s: Uppercase "A" and single-story lowercase "a" bounce in beside a red apple; voice says "A, ah, apple!"
3.3-6.6s: Smooth swipe transition to uppercase "B" and lowercase "b" bouncing a colorful ball; voice says "B, buh, ball!"
6.6-10s: Smooth swipe transition to twin "C" and "c" hugging a cute kitten; voice says "C, kuh, cat!"
```
