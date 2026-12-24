<div align="center">

# Winter Nocturne · 冬夜微光

**零依赖原生 4K Linear-HDR WebGL2 互动冬夜八音盒圣诞树**

*123,000+ GPU 实时粒子 · 9 组手写 GLSL ES 3.00 着色器 · 纯数学过程化 3D 建模 · 实时 Web Audio 钢片琴合成器*

<p>
  <a href="https://t1mesx.github.io/winter-nocturne/">
    <img src="https://img.shields.io/badge/Live_Demo-在线体验-1b3933?style=for-the-badge&logo=googlechrome&logoColor=f5ebd6" alt="Live Demo" />
  </a>
  <a href="https://t1mesx.github.io/winter-nocturne/editor.html">
    <img src="https://img.shields.io/badge/Studio_Editor-自定义与导出-b88846?style=for-the-badge&logo=sparkles&logoColor=080a11" alt="Studio Editor" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/WebGL2-GLSL_ES_3.00-0f172a?style=flat-square&labelColor=1e293b&color=d4a853" alt="WebGL2" />
  <img src="https://img.shields.io/badge/Dependencies-0_npm_%2F_0_CDN-0f172a?style=flat-square&labelColor=1e293b&color=56c69c" alt="Zero Dependencies" />
  <img src="https://img.shields.io/badge/Particles-123k+_GPU_+_18k_SDF-0f172a?style=flat-square&labelColor=1e293b&color=d4a853" alt="Particles" />
  <img src="https://img.shields.io/badge/Audio-Web_Audio_Synth-0f172a?style=flat-square&labelColor=1e293b&color=56c69c" alt="Web Audio" />
  <img src="https://img.shields.io/badge/Core_Bundle-~182_KB_Vanilla_JS-0f172a?style=flat-square&labelColor=1e293b&color=94a3b8" alt="Bundle Size" />
</p>

</div>

---

## Visual Showcase · 实机 4K 渲染画廊

> 所有主视觉画面均由本项目原生 WebGL2 4K HDR 管线实机渲染输出，无外部 3D 模型、贴图或音频文件。

<table align="center">
  <tr>
    <td align="center" width="50%">
      <img src="assets/hero-cover.jpg" width="100%" alt="Winter Nocturne 4K Cover" />
      <br />
      <sub><b>4K Linear-HDR 主场景</b> · 12 万颗星尘、双层丝带与暖烛八音盒</sub>
    </td>
    <td align="center" width="50%">
      <img src="assets/hero-fireworks.jpg" width="100%" alt="3D Fireworks Finale" />
      <br />
      <sub><b>第三幕 · 3D 锦冠与垂柳烟花</b> · 多层轨迹粒子与双尺度 HDR 泛光</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="assets/detail-pbr-closeup.jpg" width="100%" alt="PBR Character Close-up" />
      <br />
      <sub><b>人物与材质特写</b> · 贴面投影眼型、次表面暖肤、绒毛边缘光与各向异性发丝</sub>
    </td>
    <td align="center" width="50%">
      <img src="assets/vfx-three-acts.jpg" width="100%" alt="Three Winter Acts VFX" />
      <br />
      <sub><b>三幕动态特效</b> · 极光结霜浪潮、六瓣 SDF 分形冰晶、发条机关与星轨特效</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="assets/guide-easter-eggs.jpg" width="100%" alt="Interactive Easter Eggs Guide" />
      <br />
      <sub><b>8 处互动彩蛋图鉴</b> · 射线拾取 + 摆件拖拽 + 触发式多声道音效</sub>
    </td>
    <td align="center" width="50%">
      <img src="assets/studio-customizer.jpg" width="100%" alt="Zero-Code Studio Customizer" />
      <br />
      <sub><b>离线单页定制器</b> · 4 套色板、3 首八音盒曲目与单文件 HTML 打包导出</sub>
    </td>
  </tr>
</table>

---

## Graphics Architecture · 渲染管线与核心技术

整个引擎浓缩在单个零依赖文件 [`scene.js`](scene.js)（约 **182 KB / 4,211 行原生 ES JS**）中，摒弃 Three.js 等外部框架，直接面向 WebGL2 (`GLSL ES 3.00`) 编写 5 阶段线性空间 HDR 管线，并按设备原生 `devicePixelRatio`（最高 `3.0×`）全分辨率输出，彻底消除 4K / Retina 屏幕上的像素上限模糊问题。

### 5-Pass Linear-HDR WebGL2 渲染管线

```mermaid
flowchart TD
    P1["Pass 1 · Opaque 3D Procedural Meshes (RGBA16F + DEPTH24 · 6 Shading Models mType 0..5)"]
    P2["Pass 2 · Translucent Lantern Glass (Alpha Blend · depthMask false)"]
    P3["Pass 3 · Additive Linear-HDR VFX (123k Particles + Silk Ribbons + 80 SDF Crystals + Meteors + 18k Sprite Pool)"]
    P4["Pass 4 · Dual-Scale 9-Tap Separable Gaussian Bloom (Threshold 0.68 · Tight 1/4 Res + Wide 1/12 Res)"]
    P5["Pass 5 · Final 4K Composite (Sky Dome + Optical Starburst Flare + ACES Tone Map + Linear-to-sRGB + IGN Dither)"]

    P1 --> P2 --> P3 --> P4 --> P5
```

### 核心子系统拆解

| 子系统 | 技术实现 | 关键指标 / 细节 |
| :--- | :--- | :--- |
| **9 组 GLSL ES 3.00 着色器** | `MESH` / `TREE` / `RIBBON` / `SNOWFLAKE` / `DYNAMIC` / `METEOR` / `EXTRACT` / `BLUR` / `COMPOSITE` | 严格线性光照空间计算（`toLin()` → 照明/叠加 → ACES → `pow(1/2.2)`） |
| **123,000+ GPU 粒子云** | 单次 `gl.drawArrays(gl.POINTS)` 驱动 8 类粒子角色，含入场螺旋/瀑布凝聚、呼吸律动、极光结霜与点击 3D 星光冲击波 | 松枝 ~30k · 双流光丝带 ~32k · 金珠描边 ~12k · 垂珠流苏 ~10.6k · 树芯散景 ~9.1k · 四角星芒 ~0.8k · 镜面湖 12 圈星河水纹 ~18.5k · 夜空与飘雪 ~10k |
| **18,000 动态 SDF 精灵池** | 单 VBO 逐帧 `bufferSubData` 复用，片元着色器实时解析 6 种解析几何 SDF | `0` 光球 · `1` 四角衍射星芒 · `2` 冬夜哈气雾团 · `3` 解析爱心 · `4` 八分音符 · `5` 柔光径向晕 |
| **程序化 3D 几何与角色建模** | 自研轻量网格构造器 `Part`（`ball` / `revolve` / `tube` / `surf` / `facet`），全场景 0 外部资产 | 人物采用球面共形投影 `headPatch` / `headStroke` 贴合曲面绘制眼眸、睫毛与弯眼笑意（`◠ ◠` / `^ ^`），辅以屈膝撸猫逆向运动学（IK） |
| **6 类自定义 BRDF 材质 (`mType`)** | `0` 线性金属-粗糙度 PBR · `1` 暖色次表面肌肤 · `2` 天鹅绒边缘光绒毛/毛衣 · `3` 各向异性梳理发丝高光 · `4` 黑蓝镜面漆与解析接触阴影 · `5` 发光烛芯与磨砂琥珀玻璃 | 所有材质均接收主光、补光、动态烛灯点光衰减及树体暖光反弹 |
| **六瓣分形 SDF 冰晶** | `SNOWFLAKE_FS` 在极坐标 6 折对称空间内计算多级分叉有向距离场 + 屏幕导数抗锯齿 (`dFdx`) | 4K 放大下边缘依旧锋利，随倾角动态掠过镜面高光 |
| **实时 Web Audio 合成引擎** | 零音频文件，纯 Web Audio API 实时合成钢片琴八音盒与交互拟音（Foley） | 基音 + 非谐泛音（`2.002× / 3.008× / 4.015×`）、左右乒乓延迟（`268ms / 352ms`）、动态压缩器、低通噪声雪地脚步/烟花引信与爆裂/猫呼噜/知更鸟鸣叫 |
| **跨平台 GPU 鲁棒性** | 针对 Apple Silicon Metal / ANGLE 后端的 `RGBA16F` 特性进行专项防坑加固 | 全着色器 `spow()` / 递增 `smoothstep()` 杜绝 NaN 扩散、Clear 前显式恢复 `depthMask(true)`、IGN 蓝噪声防暗部 8-bit 色阶断层、`prefers-reduced-motion` 无障碍适配 |

---

## Interactions & Controls · 交互与彩蛋矩阵

### 三幕主线与相机操控

| 操作 | 触发效果 |
| :--- | :--- |
| **等待开场（5.4s）** | 螺旋凝聚 + 双层半透明丝带与双光彗生长 + 树顶十棱晶金星点亮 |
| **轻点空白处 / `Space` / `Enter`** | 顺次推进三幕：**① 树下相见**（女孩跑向小猫屈膝轻抚）→ **② 极光结霜与冰晶铃铛** → **③ 十发 3D 烟花与暖灯短笺** |
| **单指 / 左键拖动** | 360° 自由环绕与俯仰观察，带惯性阻尼 |
| **滚轮 / 双指捏合 / `+` `-`** | 无损平滑缩放至 `4.0×` 近景（按指针锚点缩放） |
| **长按摆件（或 `Shift` / `Alt` 拖动）** | 拾起并自由移动底座上的礼盒、提灯、小猫、毛线球与女孩，带底座边界与碰撞分离约束；`Alt` 拖动可原地旋转 |
| **`S`** | 召唤全天幕 5 联错峰 3D 流星雨 |
| **`M`** | 静音 / 恢复钢片琴八音盒与交互拟音 |
| **`R` / `0` / `Esc`** | 重置相机、摆件与三幕状态并重播开场 |

### 树上树下的 8 处公开互动彩蛋

- **树顶五角星**：轻点洒落 780 粒金色许愿星雨与点缀流星（连续多点还藏着额外惊喜）。
- **大红礼盒**：掀盖弹出振翅并伴随多音节鸣叫的发条知更鸟。
- **奶白礼盒**：掀盖弹出微笑鞠躬并轻抬礼帽的发条雪人。
- **银渐层小猫**：触发三角波合成呼噜声、举爪露出粉色肉垫、晃动脖颈铜铃并飘起玫瑰金爱心。
- **树下女孩**：转身露出弯眼笑意（`◠ ◠`）挥手致意，飘出金色八分音符。
- **黄铜烛光提灯**：烛火暖光涌动，提灯周围的萤火光粒加速螺旋升起。
- **红色毛线球**：毛线球弹跳翻滚，红金流光脉冲沿毛线一路攀升至整棵圣诞树螺旋，小猫会转头追看并好奇挥爪。
- **枝头双樱桃**：与女孩发间的樱桃发夹产生视觉与和弦共鸣，两处同时亮起红宝石星芒。

> 🤫 场景状态机中还埋藏了几处未写入文档的暗夜彩蛋，留给放慢节奏、细看每一面的探索者自行触发。

---

## Visual Customizer & Single-File Distribution · 在线定制与离线导出

访问 [`editor.html`](https://t1mesx.github.io/winter-nocturne/editor.html) 即可在浏览器中实时预览并修改全部视觉与音频参数，支持一键导出**单个完全离线可运行的 HTML 文件**（内联全部样式、配置与渲染引擎，无需服务器或外网即可发给任何人直接打开）或**静态站点发布包（ZIP）**。

<p align="center">
  <img src="assets/editor-ui.jpg" width="88%" alt="Winter Nocturne Live Customizer UI" />
</p>

<details>
<summary><b>展开查看 <code>window.NOCTURNE</code> 运行时配置 Schema（<code>config.js</code>）</b></summary>

```js
window.NOCTURNE = {
  theme: "gold",          // 预设夜色主题: "gold" | "pine" | "dusk" | "rose"
  evergreen: "#56c69c",   // 松枝主色
  thread: "#ffc069",      // 螺旋流光与丝带主色
  highlight: "#fff0bf",   // 高光与星芒色
  sky: "#080a11",         // 夜空底色
  entry: "spiral",        // 入场动画: "spiral" | "cascade" | "still"
  duration: 5.4,          // 入场凝聚时长 (秒)
  speed: 1,               // 全局时间倍率
  snow: 1,                // 飘雪与分形冰晶密度 (0..2)
  spin: 0.14,             // 自动缓慢运镜摆幅
  ripple: 1,              // 镜面湖水纹强度
  bloom: 1,               // 双尺度 HDR 泛光强度 (0..2.2)
  music: true,            // 八音盒配乐开关
  song: "candle",         // 曲目: "candle" (烛夜) | "silent" (平安夜) | "waltz" (冬日圆舞曲)
  fx: true,               // 交互拟音开关
  volume: 0.43,           // 主音量 (0..1)
  message: [              // 第三幕烟花下的祝福短笺（支持多行）
    "Merry Christmas"
  ],
  signature: "",          // 可选落款
  preview: 0              // 静态预览幕次 (0 为正常播放, 1..3 锁定对应幕次)
};
```

</details>

---

## Local Run & Project Structure · 本地运行与目录结构

项目无需安装任何依赖、无需构建工具，直接用任意静态文件服务器即可启动：

```bash
git clone https://github.com/T1MESX/winter-nocturne.git
cd winter-nocturne
python3 -m http.server 8080
# 浏览器打开 http://localhost:8080/ 或 http://localhost:8080/editor.html
```

```text
winter-nocturne/
├── index.html          # 展示页入口（纯净全屏无 UI 干扰）
├── scene.js            # 核心零依赖 WebGL2 4K HDR 引擎 + 3D 过程化建模 + Web Audio 合成器 (~182 KB)
├── config.js           # 默认场景参数与短笺配置 (window.NOCTURNE)
├── style.css           # 极简视口与短笺排版样式
├── editor.html         # 实时预览定制器 + 单页离线 HTML / 静态发布包导出器
├── DESIGN.md           # 色彩、光照、材质与视觉验收设计规范
└── assets/             # README 实机渲染画廊资源
```

---

## Credits & Inspiration · 鸣谢

- 视觉氛围与星尘丝带美学灵感参考自 **[`zwxll/galaxy-christmas-tree`](https://github.com/zwxll/galaxy-christmas-tree)**。
- 本项目所有 WebGL2 渲染管线、过程化 3D 角色与道具网格、Web Audio 合成引擎及交互彩蛋均为零依赖独立实现。
- 隐私说明：纯前端离线运行，不收集任何用户数据，不加载任何第三方 CDN 或追踪脚本。
