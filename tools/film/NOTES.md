# 《衣冠》制作笔记

方案见 `docs/plans/m4-d5-clothing-film.md`。这里记做法和约定，供接着做的人看。

## 画面

暗场里的剪纸戏台：人偶和布景是透明底的剪纸（`assets/*.webp`），层间有投影，一束暖光自左上打下。人物没有面目。
全片 1920×1080、24 帧；脚本里的坐标都按 1920×1080 写，预览用 `--scale 0.5`。

## 文件

- `specs.py`：全部生成素材的提示词。`mk.py 名字...` 出图（透明底走 gpt-image-2.6-sunburst，不透明的底幅走 gpt-image-2），已有的跳过。
- `text.js`：用站内的 Noto Serif SC 渲染片名与五方印文（`node text.js $PWD/assets`）。
- `engine.py`：分层合成（Canvas/Sprite）、镜头（Cam，按层深做视差）、关节人偶（Puppet）、衣料摆动、灯光与收尾。
- `puppets.py`：长衣人物的默认骨架与动作（stand、walk、bow、salute）。
- `cast.py`：各身衣冠的装配参数。部件图自左向右的次序是约定好的。
- `stage.py`：铺底幅、摆道具、上人偶、风雪尘雾、钤印、闪白。
- `sNN.py`：各场。`load()` 读素材，`SHOTS = [(镜号, 秒数, 函数, 选项)]`，函数签名 `fn(ctx, t) -> Canvas`。
- `render.py`：`--still s01:1-3@2.5 ... --out 图.jpg` 出静帧自查；`--scenes s01 --out 目录 --scale 1` 出整场。

## 约定

- 人偶头是侧面、朝右，身体是正面；要朝左就 `flip=True`。交领一律右衽，部件图不要镜像着用在特写里。
- 印是诏令：钤落后换装用硬切加一闪。风是日子：换装用连续的过渡。
- 画面内只有片名和印文两处文字。
