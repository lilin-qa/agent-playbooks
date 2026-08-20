<fragment mode="range" requested-end="-1" requested-start="ERQXd0j9go9Jp4xAdfAc3uFCn0c">
# 需求

## 👌格式支持

- 概述

  - 【视频】
  
    - 新增支持预览、编解码的以下专业视频编码格式：X-OCN, XAVC, REDCODE RAW, Blackmagic RAW, ~~ARRIRAW~~, DNxHD
    
      - 对应的封装格式
      
        - mxf: X-OCN, XAVC, ~~ARRIRAW~~, DNxHD
        - mp4: XAVC
        - r3d: REDCODE RAW
        - braw: Blackmagic RAW
        - mov: DNxHD
    - 增加 cine 格式（ CINE 是 Phantom 高速摄影机文件，先纳入【视频】大类，暂先不支持预览）
    - 去除【视频】大类中的格式：ari, arriraw（arriraw 是 ARRI 摄影机的 RAW 编码格式，ari 是序列帧，属于【图片】）
    - 去除【视频】大类中的 XDCAM（XDCAM 不是单一 codec，而是一个格式家族）
  - 【图片】新增 ari, dpx, exr, j2c, j2k 格式
  
    - ARI，序列帧格式，是 ARRI 摄影机输出的 RAW 单帧文件。
    - DPX，序列帧格式，Digital Picture Exchange，是 SMPTE 制定的电影电视行业标准，电影后期、调色、数字中间片里很常见的逐帧图像格式。
    - EXR，序列帧格式，由 Industrial Light & Magic 为电影特效开发，后来开源并广泛用于 VFX。
    - J2C，序列帧格式，数字影院 DCP 内部画面帧。
    - J2K，序列帧格式，高质量图像压缩、图像序列。
- 维护 list

  <table id="VfUGdwZ9Eoh9uOx8hZic2BZSngb"><colgroup><col/><col/></colgroup><thead><tr><th>资产类型<br/>大类</th><th>属于此类型的文件格式</th></tr></thead><tbody><tr><td>视频</td><td><ul><li id="KPYeds36hoKnCYxp5HhcZaSGnBc">属于「视频」类别的文件格式<p id="BLYKdvFPvoAem2xj6E2cKasanrc">3gpp, 3gpp2, 3g2, 3gp, avi, asf, mpg, mpeg, mp4, mov, mkv, flv, f4v, m4v, rmvb, rm, rmvb, dat, divx, dvr-ms, mts, m2t, m2ts, vob, mxf, webm, wmv, ifo, qt, tp, trp, ts, vdr, vob, xvid, ogv, ogm, mve, camrec, camproj, hevc, h265, av1, dv, r3d, braw, <del>ari, arriraw</del>, rmf, crm, lrv, cine</p></li><li id="Es1Sd95FQoiaTExmVPgcxt4EnCg">需要支持能够预览（缩略图+播放）的视频格式<p id="IT0CdKeNroVIusxFt1ycBJ1Gnbb">mp4, mov, m4v, webm, mkv, avi, flv, f4v, wmv, mpeg, mpg, m2ts, mts, ts, 3g2, 3gp, lrv, asf, dat, divx, tod, vob, xvid, braw, mxf, r3d</p><p id="IwPMdY1CNoOH8NxEcjmcK19onJe">转码策略中判断为以上格式需要保障支持转码预览播放，若遇到其中有以下编码格式则需要支持转码</p><p id="IIhcdN1IwogudPx0vyBcLvBQndc">H.264 (AVC), H.265 (HEVC), Apple ProRes, AV1, VP8 / VP9, MPEG-2 Video, DV / DVCPro</p><p id="RhMkdIjlboULv4xqUimcOgoonRe">X-OCN, XAVC, REDCODE RAW, Blackmagic RAW, <del>ARRIRAW</del>, DNxHD, DNxHR, <del>XDCAM</del></p></li></ul></td></tr><tr><td>图片</td><td><ul><li id="Xg0XdyqXyoynUixITQ7cKHxanEf">属于「图片」类别的文件格式<p id="GInGdOTWAoZlfMxtFcCcZXmInXd">jpg, jpeg, jpe, jfif, png, apng, gif, webp, bmp, tif, tiff, heic, heif, avif, jxl, jpx, jp2, exr, dpx, ari, j2c, j2k</p><p id="PUg3dkmFho6m9sxw78qcN6E4nbg">crw, cr2, cr3, arw, srf, sr2, nef, nrw, raf, rw2, dng, dcr, k25, kdc, hif</p><p id="A3opdfaZBoKPbBx2bqoc3sVOn0e">pef, ptx, orf, x3f, mef, mos, 3fr, fff, erf, cap, iiq, eip, gpr, j6i, pxn, qtk, mdc, dc2, dcs, kc2, rwl, srw, bay, cs1, mrw, tga, targa, dds</p></li><li id="GeHYdY5RboRSfbxfZ5lcaV2Hnv7">需要支持能够生成缩略图的图片格式<p id="BhHUdskt0ocavlxIECkcGw4Tnlb">jpg, jpeg, jpe, png, apng, gif, webp, bmp, tiff, tif, heic, heif, avif, jxl,  jpx, jp2, hif</p><p id="WzAZdMMvFo807jx3zXUc6SaknQd">crw, cr2, cr3, arw, srf, sr2, nef, nrw, raf, rw2, dng, dcr, k25, kdc, raw</p><p id="BChRdQdvAo7SVZxWk91cW2vGndh">pef, ptx, orf, x3f, mef, mos, 3fr, fff, erf, cap, iiq, eip, gpr, j6i,</p><p id="V7zMdp6b3owCnAxa1LXcw5dznGd">pxn, qtk, mdc, dc2, dcs, kc2, mrw, rwl, srw</p><p id="T5uEdK0fuoHipIxyFA0cggWynIe"> exr, dpx, ari, j2c, j2k</p></li><li id="POGOdD4WPonMOfxWSZccxcSEn9d">不需要支持实况关联等逻辑</li></ul></td></tr><tr><td>音频</td><td><ul><li id="H5EvddYg1o0KAgxIMrAcvEoJnhh">属于「音频」类别的文件格式<p id="GcVadC4XoolxoVxt4LNcG3TBnjc">mp3, m4a, aac, wav, flac, ogg, oga, wma, aiff, aif, aifc, opus, amr, caf, alac, ac3, eac3, dts, ape, mka, wv, tta, mp2, ra ,ram, mid, midi, dsf, pcm, m4b, aob, au</p></li><li id="BxpbdNntioV81jxap0ZccdXin7g">需要支持能够解析出的音频波形图的格式<ul><li id="HpIHdrxpNoTW2TxPKZEcxoaXnDe">mp3, m4a, aac, wav, flac, ogg, oga, wma, aiff, aif, aifc, opus, amr, caf, alac, ac3, eac3, dts, ape, mka, wv, tta, mp2</li><li id="R6jxdMSVlopyjuxXknncHKefngE">需要支持音频转码：AAC, MP3, PCM/LPCM , AC3, Opus, FLAC, AlAC, DTS</li></ul></li></ul></td></tr><tr><td>文档</td><td><ul><li id="PSi5dQ4x5oTX3FxGnb7clGGOnFd">属于「文档」类型的文件格式<ul><li id="Ge8qde19BoLyeLx6IrKczvXOnRh">PDF 文档：pdf</li><li id="NNlidw6v6of2Owx6snDcJSjNnNc">Word 文档：doc, docx, wps、wpt、dotx、docm、dotm</li><li id="GvwrdSvPIon6iax2CMBczlyGnhe">PPT文档：ppt, pptx, pps, ppsx, pot、potx, dps、dpt、pptm、potm、ppsm, key</li><li id="R41pdCowGo2m4nxWFDccKVbWn6e">Excel 文档：xlsx, xls, xlt, xlsm, csv, et, ett ,xltx, xlsb, xltm</li><li id="Mvz6dPGheohMPVxKPPPc21APncc">文本 文件<ul><li id="P6fJdgck1o4JEUx6Ofrcd2Vhnjf">纯文本文件：txt, rtf</li><li id="Gs0qdQuVuoL96fxabyFcLEeUnad">Markdown 文件：markdown, md, mdown, mkdn, mdx</li><li id="TqQcdPTlOo8LigxRtKqcCrLwntc">字幕文件：ass, vtt, srt, ssa</li><li id="Qz6vdouZFo7Ctfxk0WxcyznfnKh">数据文件：json, xml, csv, tsv</li><li id="BR8ldTtfqoe2wdxwoDxc1Fo9nvc">配置文件：yml, yaml, toml, ini, conf, config, env, properties</li><li id="RD3hdLhzNo2pnRxLtXIcKuJPnKb">源代码文件：html, htm, css, scss, sass, less, js, jsx, ts, tsx, vue, py, java, cpp, c, h, go, rs, rb, php, swift, kt, sh, bash, zsh, ps1, bat, cmd, sql, r, m, mm, scala, clj, erl, ex, exs</li><li id="Gmy9dLNitoTNmXx7JtHcjOBlnHg">日志文件：log, out, err</li><li id="LknSdkwwFojwDQxyXlSczf20n6b">其他文本文件：sml, diff, erl, lst, , patch, nfo</li></ul></li></ul></li><li id="Dh58dV2ehouFHaxMCUycVguinQg">需要支持预览的文件类型<ul><li id="DngRd5XuCoOxOTxmtTlcP3NOnzh">PDF 文档：pdf</li><li id="Phi4dm0cFoglKbxaucecWH6Vn0e">Word 文档：docx</li><li id="CI4Kd13pPoWl1xxEEflcH7bAnFb">Excel 文档：xlsx</li><li id="YjQqdyI0zoM00WxXnUFcWje7nnh">PPT文档：pptx</li><li id="XOxDdkAO9o2rttxDC1xcYTg1nPe">文本 文件：txt, rtf, markdown, md, ass, vtt, srt, ssa, json, xml, html, htm, css, scss, sass, less, js, jsx, ts, tsx, vue, py, java, cpp, c, h, go, rs, rb, php, swift, kt, sh, bash, zsh, ps1, bat, cmd, sql, r, m, mm, scala, clj, erl, ex, exs, log, yml, yaml</li></ul></li></ul></td></tr><tr><td>字体</td><td><ul><li id="WQLedqSb2oI9T7xlWgKcjXBpnig">属于「字体」类型的文件格式<p id="EWtQdMV1lodPmqx41h6crKuDncV">ttf, otf, ttc, woff, woff2, pfb, pfm, fon, fnt, eot</p></li><li id="WcYpdzvlsoPiOXxuV5zcBddRnod">需要支持预览的格式<p id="OnDFdMWu3oHKe3xuTLPcPOrOnDh">ttf, otf, ttc, woff, woff2 </p></li><li id="FMHjdrcP4odxVXxh2RpcWSzhnCb">封面逻辑<ul><li id="Znzndb3tfoDPbvxTqWSc1NQQngg">支持预览的字体文件需要生成特定的封面<ul><li id="Z2Atd3Z0LohgFMx6QS0ch0l4n8g">检测字体支持的语言，并且根据以下规则使用语言和文案生成缩略图<ul><li id="WjVCdbQ5rorsBax4pKHc3luunmh">语言优先级，按以下优先级<ol><li id="JQshdoyYNohsOIx3QHCcmOFFnwe" seq="1">Nas 系统语言，作为第一优先语言（中文优先）</li><li id="WXzYdCWPPovA0TxAS5acYBWonre">英语</li><li id="Y2aFd07CNoEiSUxIRvccN6Z6nQf">字体支持的第一个语言</li></ol></li><li id="BLvNdzAi6oGKiVxWH4jcdeaZnUh">语言配置固定文案（后续会持续增加）<p id="Fo3XdRbeeoD4qyxOOf0cyQjNncf">zh，永和九年 岁在癸丑 AaBbCcDd 1234567</p><p id="CvEWdU47Fokpohx51dzckz4ZnKh">ja，いろは歌 色は匂へど AaBbCcDd 1234567</p><p id="Ndv5dGugwoO6WXxXG6Cc4D4WnPe">en，ABCDEFG abcdefg 1234567</p><p id="Ri0ldhsIEo5ShVxBmfQcBNRMn2b">若没有配置对应语言的文案，则使用 en </p></li><li id="WXEsdUjAAoTSj9xMNHuc41SEnzf">字体的语言会影响「<a href="https://trim-nas.feishu.cn/wiki/Raihwar64iURynk27Etc0NIAnbf#share-GQCBdA60TowKCbxjke0cr3TLnCh">字体预览</a>」显示的文本内容</li></ul></li></ul></li><li id="CnZbdHnMxoSwASxRMlqcMJ3enPd">不支持预览的格式则显示固定的字体文件类型缺省图</li></ul></li><li id="SqhKdqiOto1uI0xAczRcN1PQnBd">字体文件解析，支持预览，跳转 <a href="https://trim-nas.feishu.cn/wiki/Raihwar64iURynk27Etc0NIAnbf#share-Dw8hd4vdFoOffVxqBcAcTZffnjb">字体预览</a></li></ul></td></tr><tr><td>设计文件</td><td><ul><li id="Y8J0dYfY5oSl6Xx8WWDcfpzznPb">属于「设计」类型的文件格式<ul><li id="Dc79dsz1kosU4zx4LKZc6HuwnYg">设计源文件：psd, psb, ai, svg, svgz, eps, cdr, xd, sketch, fig, indd, emf, wmf,</li></ul></li><li id="KMeydRgWcotGstxlqEgcamZ4nRg">需要支持预览的格式<ul><li id="GRsddhl0bocRexxBlVdcPP9Jnpd">设计源文件：psd, psb, ai, svg, svgz, eps</li></ul></li><li id="XigNdUszzoKXdDxu88dca5FMnMc">缩略图逻辑<ul><li id="UHkPdy8xroO8npxwWMtcGC8snad">设计源文件，支持预览的文件需要生成缩略图；不支持预览的显示设计源文件 icon兜底</li></ul></li></ul></td></tr><tr><td>3D 文件</td><td><ul><li id="HowYd2ALsohVKYx4K4sc8ydHnFK">属于「3D / 动画」类型的文件格式<ul><li id="HGHTdQG2BoyQxhxa7wicAlZvnNG">3D / 动画：c4d, blend, mb, ma, fbx, obj, max<b>, glb, gltf</b>, dae, stl, ply, abc, usd, usda, usdc, 3mf, 3ds</li></ul></li><li id="JAf0dzjt2olyLDxXbRocGyAqnqg">P1，需要支持预览的格式<ul><li id="T0pidx10EoyoR4xmGUCcz1jqnSc">3D / 动画：c4d, fbx, obj, glb, gltf, stl, 3ds, 3mf, fbx</li></ul></li><li id="Ak6GdETopoRWKJxB8zPcOQdxn3g">P1，缩略图逻辑<ul><li id="NGbadCWhuo5s6AxxGx3cb9iknnf">文件中能够提取出 png 作为缩略图，支持预览的格式需要支持生成缩略图（开发调研能够做到什么程度），不支持的使用缩略图 icon 兜底</li></ul></li></ul></td></tr><tr><td>图标文件</td><td><ul><li id="DoGudd63BoGd86x7Cv0cgzQSnPg">属于「源文件」类型的文件格式<ul><li id="E6ZKdo6Ccog84pxaSZfcSSlrnRg">图标文件：ico, icns</li></ul></li><li id="GrY8d5q2kod0SmxTL5Wcg3AInbd">需要支持预览的格式<ul><li id="SqMXdWy7EozrUkxxBU4c8VoMnCb">图标文件：ico, icns</li></ul></li><li id="EdOTd8s33oFuxexU7Ycca9F3npe">缩略图逻辑<ul><li id="TCtjd57sAoDhh6xmnxMcCKOQnbd">需要支持生成缩略图，若无法生成则图标文件类型 icon 兜底</li></ul></li></ul></td></tr><tr><td>调色文件</td><td><ul><li id="KlK7drKu9oURPvx3vXTc1rVnnjh">属于「源文件」类型的文件格式<ul><li id="MCWjd8hakoygz6xobvfcE92enUg">调色文件：cube, 3dl, look, lut, mga, csp</li></ul></li><li id="IiSgdngKWohO71xKtztcOUxLnbb">需要支持预览的格式<ul><li id="SDm8dxK8ToLHVcx6yO2cpHEonfk">调色文件：cube, 3dl, lut, <del>look</del></li></ul></li><li id="V6eYd9lpio4DgyxGPumcPJSVn6e">缩略图逻辑<ul><li id="Fu9AdtqG8oFiMYxI7BbcgVr6ndb">调色文件，使用预设图片叠加调色效果生成缩略图；不支持预览的显示调色文件 icon 兜底</li></ul></li></ul></td></tr><tr><td>CAD 文件</td><td><ul><li id="GZw4dO1HWo90aqx4xHYc385hnKe">属于「CAD文件」类型的文件格式<ul><li id="LfepdmyCWo7gp6xH5mzcAdbPnsf">CAD 文件：dwg, dxf, skp, 3ds, step, stp, iges, igs, ply</li></ul></li><li id="T9d4dx4A2ogPdcx3WGmcFgQHngh">暂不支持 CAD 文件预览和缩略图，使用固定 icon</li></ul></td></tr><tr><td>压缩包</td><td><ul><li id="OGzzdeO1vo4ROixsg1ccDlDynRc">属于「压缩包」类型的文件格式<p id="RSO7dWaa6owksxxSKReco5NLnhc">ZIP, RAR, 7z, tgz, eaglepack</p></li><li id="RLHCdPTquo1gUixkkFTcDnvLnig">「压缩包」类型的文件，不需要支持预览，缩略图使用固定的类型 icon</li></ul></td></tr><tr><td>其他</td><td><ul><li id="TQMrd9VA2oJk4fxeG5jcyYbvnsh">不在以上文件类型的格式都属于「其他」文件类型，显示固定的缩略图封面</li></ul></td></tr></tbody></table>

## 云端缓存

### 👌数据逻辑

**概述**

Seek 的原始素材位于用户家庭或企业 NAS。用户通过外链分享进行客户审阅时，外部访客当前需要直接访问 NAS 或通过 NAS 对外提供媒体数据。家庭宽带和企业网络普遍存在上行带宽不足、运营商限制、网络波动和并发能力有限的问题，导致：

- 客户打开分享链接慢，首帧等待时间长。
- 多个客户同时审阅时，NAS 上行带宽被快速占满。
- 4K、长视频和专业视频格式播放时，拖动、跳转和连续播放体验不稳定。

通过云端缓存，用户可以将需要对外审阅的视频上传到云端。外链播放时，Seek 优先返回云端视频流，降低对 NAS 上行链路和 NAS 实时处理能力的依赖。

云端缓存的产品定位是“解决外链审阅时视频播放的速度和稳定性问题”，不是把 Seek 变成通用云盘：

- NAS 仍然是用户的主素材库和原始文件所在地。
- 用户可以手动上传缓存，也可以在创建外链分享时自动触发上传。
- 云端只保存用于审阅播放的版本，播放视频流的时候从云端获取，不默认保存可直接交付的原始母版。
- 用户可以关闭云端缓存；关闭后，新外链恢复使用 NAS 播放，已有云端缓存是否清理由用户单独决定。
- ~~不仅仅是视频，云端空间也能够缓存用户其他需要的资产类型。明确先做视频的场景。~~

**概念示意**

**账号、设备与权益数据逻辑**

- 概念关系

  - 【云端缓存额度】归属于设备【NAS & License】。如果设备的 License 不存在，则云端的缓存限时后会删除。
  - 法务层面由于涉及到分发，在 Seek 里使用【云端缓存】功能需要登录【飞牛账号】，因此需要登录【飞牛账号】之后才能使用。

```mermaid
flowchart LR
    subgraph ACCOUNT["飞牛账号模块（云端账号）"]
        ACC["飞牛账号<br/>身份与 License 归属"]
        SESSION["账号登录会话<br/>可登录 / 退出"]
    end

    subgraph LICENSE["License 模块"]
        LIC["Seek License<br/>套餐 + 本机云端额度 + 权益状态"]
        LIFECYCLE["License 生命周期操作<br/>激活 · 迁移 · 解绑 · 购买续费"]
    end

    subgraph DEVICE["Seek / NAS 设备模块"]
        NAS["NAS 设备<br/>License 激活载体"]
        CRED["设备凭据<br/>设备身份认证"]
    end

    subgraph CLOUD["云端缓存模块"]
        API["云端缓存服务<br/>上传 · 校验 · 播放会话 · 清理"]
        CACHE["本机缓存对象<br/>占用当前 License 额度"]
    end

    ACC -->|"1 : N 持有"| LIC
    ACC -->|"1 : N 绑定；每台 NAS 只绑定 1 个账号"| NAS
    ACC -->|"登录后建立"| SESSION
    SESSION -->|"登录后执行"| LIFECYCLE
    LIFECYCLE -->|"管理"| LIC
    LIC -->|"1 : 1 激活到当前设备"| NAS
    LIC -->|"激活时颁发；解绑或迁移时吊销"| CRED
    CRED -->|"校验 NAS 设备身份"| API
    SESSION -->|"校验归属账号登录态<br/>使用与分发必须保持登录"| API
    LIC -->|"提供额度与权益"| API
    NAS -->|"生成并上传审阅版本"| API
    API --> CACHE
    SESSION -.->|"退出后：停止使用与分发<br/>缓存保留，重新登录后恢复"| CACHE
```

- 详细数据逻辑

```mermaid
flowchart TB
    subgraph ID["① 身份层（飞牛账号）"]
        ACC["飞牛账号<br/>身份 + License 归属<br/>隐私主体 + 通知收口<br/>不持有额度"]
        ASESS["账号登录会话<br/>使用与分发的合规前提"]
    end

    subgraph DEV["② 权益层（Seek License / 设备）"]
        LIC["Seek License<br/>免费 · 企业体验 · 团队 · 企业<br/>激活在具体 NAS 上"]
        CRED["设备凭据<br/>可轮换、可远程吊销<br/>与账号登录态共同认证"]
        NAS["NAS 设备"]
        QUOTA["云端缓存额度<br/>0 / 20GB / 40GB<br/>本机独占"]
        ENT["权益状态 + 宽限期<br/>按 License 独立计算"]
        SET["设备级设置<br/>总开关 + 自动清理策略"]
    end

    subgraph SRC["③ 来源层（NAS 本地）"]
        ASSET["NAS 资产 SourceAsset<br/>原始母版 + version_id + fingerprint"]
        TRANS["NAS 转码 / 水印能力"]
    end

    subgraph CACHE["④ 资源层（云端缓存对象）"]
        CCA["CloudCacheAsset<br/>复用键含 license_id + nas_id<br/>跨 NAS 不复用"]
        VAR["CacheVariant<br/>分辨率 × 水印策略"]
        OBJ["CloudObject 对象存储实体"]
        TASK["CloudTask 上传 / 删除任务"]
    end

    subgraph SCENE["⑤ 消费层（本期仅 1 个场景）"]
        BIND["CacheBinding<br/>cache_scene = video_review_playback"]
        SB["ShareAssetBinding<br/>playback_source = nas / cloud"]
        SHARE["外链分享 Share"]
        VISITOR["外链访客<br/>本人无需登录<br/>分发依赖归属账号在线"]
    end

    ACC -->|"1 : N 绑定<br/>1 台 NAS 只绑 1 个账号"| NAS
    ACC -->|"购买与归属"| LIC
    ACC -->|"登录后建立"| ASESS
    LIC -->|"激活驻留；退出后暂停云端使用"| NAS
    LIC -->|"激活时颁发"| CRED
    LIC ==>|"额度由 License 档位决定"| QUOTA
    LIC --> ENT
    NAS --> SET
    NAS --> ASSET --> TRANS --> VAR --> CCA
    CRED -->|"设备认证；同时校验账号登录态"| CCA
    ASESS -->|"账号认证与归属校验"| CCA
    CCA --> OBJ
    CCA --> TASK
    CCA ==>|"占用本机额度"| QUOTA
    ENT -.->|"到期 → 仅本机缓存进 7 天宽限期"| CCA
    CCA -->|"reference_count"| BIND --> SB --> SHARE
    SHARE -->|"令牌 + 密码 + 有效期 + 短时签名"| VISITOR
```

**用户使用流程**

```mermaid
flowchart TD
    A["分享者在 Seek 中选择 NAS 视频资产并发起外链操作"] --> B["创建或更新外链分享"]
    B --> C{"是否上传云端空间"}
    C -->|仅使用 NAS| E["创建 NAS 播放分享"]
    C -->|使用云端播放| S["选择分辨率和水印策略"]
    S --> D["校验归属账号登录态、License、设备凭据、<br/>本机额度、资产权限和文件可读性"]
    D -->|未登录或登录账号不匹配| A1["引导登录 License 归属飞牛账号"]
    D -->|License 无效或额度为 0| U["展示升级引导"]
    D -->|设备凭据失效或已吊销| G["引导重新激活 License<br/>需登录归属飞牛账号"]
    D -->|其他校验失败| H["阻止任务并说明原因"]
    G --> D
    D -->|校验通过| F["生成或读取云端审阅版本<br/>新建不发布；已有 NAS 外链继续可用"]
    F --> I["上传云端存储"]
    I --> J["云端校验并准备分发"]
    J -->|全部视频和版本完成| K["原子发布新建外链<br/>已有分享切换为云端流"]
    J -->|处理失败| L["新建不发布<br/>已有分享保持当前播放源"]
    K --> M["访客通过签名流播放"]
    E --> N["访客通过 NAS 外链播放"]
```

### 👌套餐权益

- **套餐权益**

  | SPU | 套餐 | 云端缓存空间 | 云端缓存能力 | 外链加载 | 说明 |
  |-|-|-|-|-|-|
  | Free | 免费版 | `0 GB` | 不支持分享触发云端缓存 | 仅从 NAS 加载  | 保留现有免费分享能力，入口会保留，引导升级套餐 |
  | Trial | 体验版 | `40 GB` | 支持分享触发云端缓存和云端流播放 | 云端优先 | 与企业版保持一致 |
  | Team | 团队版 | `20 GB` | 支持分享触发云端缓存和云端流播放 | 云端优先 |  |
  | Enterprise | 企业版 | `40 GB` | 支持分享触发云端缓存和云端流播放 | 云端优先 | 暂不支持自定义容量或扩容，后续能力另行评估 |
  | Enterprise Ultimate | 企业旗舰版 | `40 GB` | 支持分享触发云端缓存和云端流播放 | 云端优先 | 暂不支持自定义容量或扩容，后续能力另行评估 |
- **降级逻辑**

  - 体验 / 团队 / 企业版到期，切换到个人版，立即禁止上传，云端提供 `7 天宽限期`，有效的外链依旧可以加载云端资源，过了 7 天之后自动删除云端缓存数据。
  - 宽限期内续费，则不删除数据，依旧保留数据。

  | 场景 | 新上传 | 已有云端缓存 | 已有外链 | 用户感知 |
  |-|-|-|-|-|
  | 体验 / 团队 / 企业 版有效 | 允许 | 正常保留 | 优先加载云端资源缓存 | 显示试用剩余时间和云端用量 |
  | 体验/团队/企业版到期 | 立即禁止 | 进入 `7 天宽限期` | 宽限期内优先加载云端资源缓存 | 明确宽限期截止时间和后续删除规则 |
  | 宽限期内续费 | 恢复允许上传 | 恢复正常，不删除缓存 | 继续保留云端缓存 |  |
  | 宽限期结束未续费 | 保持禁止 | 立即删除云端缓存 | 从 NAS 加载资源 |  |
- **权益感知**

  <table id="ViOjdCu8bosTtDxHPBZcEynRnRf"><colgroup><col/><col/><col/><col/><col/><col/></colgroup><thead><tr><th>功能模块</th><th>场景（规则概述）</th><th>个人版</th><th>体验版，体验中</th><th>团队版</th><th>企业版</th></tr></thead><tbody><tr><td rowspan="3">云端缓存</td><td>设置 - 云端缓存</td><td><img id="QDagdeWpvo05tpxtdiec0aRZnVb" name="image.png" alt="图片展示的是飞书私有云的云端缓存页面。页面左侧有导航栏，选中“云端缓存”。右侧上方显示“云端缓存”标题及“分享群上传视频新增云端缓存单体体验”按钮。中部有云端空间信息，显示已用空间、剩余空间及自动清理云端缓存设置。下方是云端资源列表，暂无数据。页面整体为深色背景，功能设置清晰明了，与文档中介绍云端缓存功能的上下文对应，直观呈现了云端缓存的相关设置和状态。" href="https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=YTIxYWI1ZWE0MTg1YWU2NjFlOThmOTgzNGFiYjVkZGFfYTY5ZjUyZDg4ZWRiMmY3NDVjYzlkNjY3MWE0YzViMjFfSUQ6NzY3NDgzNjUwOTMxNzc3ODQwNF8xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM" mime="image/png" scale="1.000000" src="Rwt7bE4czoSTsMxwI6DcqsIYn1c"/><ul><li id="XYkzdCcUMobh5kxDXdRcfbhxn7b">禁用，显示【团队版】套餐权益标识</li><li id="NmX3dxzOYoD5nUxmSFEcdF9GnVd">点击开关或模块热区后调起【升级团队版套餐】弹窗，引导升级。<ul><li id="EHZmdofTXowuAsxAixncT57unyh">Hover 按钮显示 tooltips</li></ul></li><li id="Ip0PdpS3jo5zR0xtJZQcRotvnXc">服务端接口时需要校验 license，若禁用，则报错 toast</li></ul><img id="PJDbdClbKojoDTxu41XcXwVDnXe" name="image.png" alt="图片展示的是飞书私有云个人版云端缓存页面。页面上方有“云端缓存”标题，下方介绍分享时上传视频能优化单帧体验。中间部分显示云缓存空间，已使用723 MB / 15 GB，有“立即清理”按钮。下方是云缓存资源列表，显示文件名称、分享链接、项目、状态、上传者等信息，如“TOP 100 222.23 MB”等文件。该页面与文档中云端缓存功能介绍相关，展示了云端缓存的使用情况及资源管理。" href="https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=ODdlMWI0NDQwN2NiYTQ2YWM1MzJiNGUyZjdlYjU0ZGFfN2E1ZGQ2ZmIyY2IzMTFhZDY0YjEwY2ExNjY4ODU0ZWNfSUQ6NzY3NDgzOTQ2OTk5NjExNzE4OF8xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM" mime="image/png" scale="1.000000" src="JGqNbRtVuode8txdlOhcqtqyn1f"/><br/>如果是已经到期了，提示 7 天宽限期<ul><li id="BqF2da9eloApfLxizebcimidnqh">体验 / 团队 / 企业版到期，切换到个人版，立即禁止上传，云端提供 <code>7 天宽限期</code>，有效的外链依旧可以加载云端资源，过了 7 天之后自动删除云端缓存数据。</li><li id="N0QndHAgxoK67AxiSvocjAfqnUg">宽限期内续费，则不删除数据，依旧保留数据。</li><li id="P3nAdd0Gdo5ycuxVSPVcSRgYnOK">删除后恢复到空状态</li></ul></td><td><img id="BSDCdmPv8oj9nPxNcBYcecW2n4N" name="image.png" alt="图片展示的是飞书云存储设置界面。左侧为导航栏，选中“云缓存”选项。右侧上方显示“云缓存”标题，下方有“云缓存空间”“自动清理云缓存”“云缓存资源列表”等板块。其中“云缓存空间”板块显示空间使用情况，当前使用8.08 GB，还有92.92 GB可用，有“查看飞书云缓存空间”按钮。该图片与文档中介绍云缓存功能的上下文对应，直观呈现了云缓存设置页面的布局和部分功能选项。" href="https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=Mzc5NWRjNDNhNGFlZjcyMTU1NjRiZDJmOWI0MDQ2MDBfNGZlMjYzMDMxMmY1MmYxNDgwNTkwMTAyYTIzZTRmYzFfSUQ6NzY3NDgzNjg5ODU4MTY5NTQzMF8xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM" mime="image/png" scale="1.000000" src="LpFob6xdNo7i5YxK1EscRLJXnTh"/><ul><li id="JmHsdBsJBonGyexabjQcPL9onCd">显示【体验版】套餐权益标识</li><li id="TXhwdcJoioFfk5xy7f2cmR0Jn1g">校验体验版 license 可启用功能，默认启用</li></ul></td><td><img id="PcBRdGAnnoLjiexrGolckB0pnmd" name="image.png" alt="图片展示的是飞书文档管理后台的云端缓存页面。页面左侧有导航栏，选中“云端缓存”。右侧上方显示“云端缓存”标题，下方有云端缓存开关，已开启。中间部分有“云端空间”区域，显示存储空间及使用情况，当前使用193MB，还有“飞书基础数据包”标识。下方有“自动管理云端缓存”下拉菜单，可选择缓存天数。最下方是“云端资源列表”，列出了文件名称、文件大小、状态、操作等信息，部分文件有“UG”标识。" href="https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=NDA2NjA4MWQ0MGFkOTY3NzgzMDFiODUwOGVmNWQwNmRfYWJmMzliYjViNzc2NDNhN2I1NzQ1ZTA1ZGE1ZmZmZTBfSUQ6NzY3NDgzNzUxMTgxNDU0ODQyN18xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM" mime="image/png" scale="1.000000" src="O51ZbgIRYobftsxVmufcBJjln7g"/><ul><li id="EvRAdcdOCov4jlxDLR0cb371ncf">无感知</li><li id="RzphdAURCol08vx53nWchSl2nsg">校验企业版 license 可启用功能</li></ul><img id="IGrXdh8yXoA0MuxspIGcMWXDnNf" name="image.png" alt="图片展示的是飞书专业版云端缓存设置界面。左侧为功能导航栏，当前选中“云端缓存”。右侧上方显示云端缓存开关已开启。中间部分有云端缓存介绍，显示当前使用空间为793 MB / 16 GB，自动清理云端缓存时间为30天。下方是云端资源列表，列出了文件名称、分享名称、状态、上传者等信息，部分文件名称显示为[文件名称]。该图片直观呈现了云端缓存的开启状态及资源情况，与文档中介绍云端缓存的内容相契合。" href="https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=MTBmYTBjMzExNzM1YjMzZWUxZjg5MDU5ZGQzODI2NWRfNjAxOTlmODRmMGI3MTA1MmI0YWVmMjM3Nzk0MTQ0NzdfSUQ6NzY3NDgzNzU4ODU2MjIzNDI5OF8xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM" mime="image/png" scale="1.000000" src="IZFtbB1mfoIjRpxCrZWccA0znfg"/><ul><li id="OkordDnsgoARKgxHGcwceYCOn1e">临近7天到期会提示</li></ul></td><td><img id="VlgDdssXuozrYexUpSwcHywAn5f" name="image.png" alt="这是飞书私有云后台的云端缓存设置页面，页面的主功能区域顶部有“分享时上传视频默认优化帧率和码率”的开关，该开关当前为开启状态。页面中间展示了飞书系统的已用缓存空间，对应723MB/15GB的容量，同时显示了“缓存30天后自动清理”的设置，下方还有“自动清理云端缓存”的相关选项。页面下方是云端缓存列表，列表里有多条待上传或已上传的文件条目，每条条目都带有文件名称、关联的权限标识及上传按钮，整体界面左侧还设有包括个人设置、安全设置在内的功能导航栏，当前选中的功能为云端缓存。" href="https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=ZWMxNGQzMGU4NDBjZGVmYjI4ZjllNWQwYmIyNzgxNzZfMGZhNGIzMGM2NGM4NTkzZjEyN2U3Nzk3ZjY3M2NiNTlfSUQ6NzY3NDgzNzUxNzYyMzEzNTUwMl8xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM" mime="image/png" scale="1.000000" src="UsLkbcB40oIYFdxZAUacttWZn6M"/><ul><li id="CjbRdkPAvomhLzxWQNDcX9f2nqe">无感知</li><li id="LlfidNxzRovN41x2WMWcPBsrnch">校验企业版 license 可启用功能</li></ul><img id="EqGbdkxhmooh8CxhzsacNS9cnKH" name="image.png" alt="图片展示的是飞书专业版云端缓存设置界面。左侧为功能导航栏，当前选中“云端缓存”。右侧上方显示云端缓存开关已开启。中间部分有云端缓存介绍，显示当前使用空间为793 MB / 16 GB，自动清理云端缓存时间为30天。下方是云端资源列表，列出多个文件名称、分享名称、状态及上传时间等信息，部分文件名称显示为[文件名称]。该图片直观呈现了云端缓存的开启状态及资源情况，与文档中介绍云端缓存的内容相契合。" href="https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=OTJkMGI4NTdmNjQwYTFkZjVmN2NlYWMwN2U1MTBhNTRfMzQ3YjRlYWMzYjAyNjlmYzdmZDJkMDdlNjgwMzQ1NDdfSUQ6NzY3NDgzNzYwMzk3MzYzMDkwNl8xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM" mime="image/png" scale="1.000000" src="VnCabKXn0oN26KxjduTcBcfynbh"/><ul><li id="FuLedPkERoY3FbxGW2EcyLwinkb">临近7天到期会提示</li></ul></td></tr><tr><td>创建外链分享</td><td><img id="SLAGdPIy4osdiOxWeducrfRenub" name="image.png" alt="这张图展示了两款产品界面的“外部链接设置”弹窗，用于配置外部链接的相关权限。左侧弹窗的权限项中，允许评论、允许下载、允许查看所有版本选项为开启状态，访问密码、到期时间选项处于关闭状态，底部有“前往更多设置”“取消”“确定”按钮；右侧弹窗新增“添加资产水印”选项，勾选状态为关闭，“访问视频源”选项默认选择“团队源”，其余权限项开启/关闭状态与左侧基本一致，两款弹窗均支持调整外部链接的访问、分享及权限配置，适配不同套餐的功能需求。" href="https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=NTQ3MWQyZTQ1NTliOWFiOTU4MzQwOTkwYTgyNTBkZmNfZWQ0ZDU2NGM3ZjcxNjQ2NzA2ZWY1YTcwZDJhMTVhMDBfSUQ6NzY3NDg4OTc5OTY3NzI1MDU0M18xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM" mime="image/png" scale="1.000000" src="Pi7lbGVsjoyMNWxuLKpcLyDonmi"/><ul><li id="QpYNdGbFZo7bHyx9a9McODIgnWb">禁用，显示【团队版】套餐权益标识</li><li id="NzxMdEuJzo3aLMxdm6xcCTZ0nab">点击开关后调起【升级团队版套餐】弹窗，引导升级。<ul><li id="LX4ndAq11oDjYdxspVwciOLNnbb">Hover 按钮显示 tooltips</li></ul></li><li id="OxvudIhtGosthHx9exbccjjznNc">服务端接口时需要校验 license，若禁用，则报错 toast</li></ul></td><td><img id="Qm1xdr9CcoD3ALxXedZc9gFJnic" name="image.png" alt="图片展示的是Seek平台外部链接设置弹窗界面。弹窗标题为“外部链接设置”，包含分享标题、访问密码、到期时间等设置项，其中“添加资产水印”开关处于开启状态。下方有“访问视频源”“视频分辨率”“允许评论”“允许下载”“允许查看所有版本”等设置项，均处于开启状态。弹窗底部有“前往更多设置”“取消”“确定”按钮。该图片与文档中云端缓存功能的设置相关，展示了相关设置界面。" href="https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=OTdiYjJkMzY3YzBhM2JkY2U4OTc1MTFjN2JiNDk5YmNfNjQ4NjJhOTM5MzMzYmM2YmQ2OTk1MWZjOGMzZDNmZTlfSUQ6NzY3NDg4OTg1NDc1Mjc1NDY2Ml8xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM" mime="image/png" scale="1.000000" src="JRHubjh9To4O7Gxn7rxclqT3neh"/><ul><li id="MKmOdLIacocRLUxyW9PcUMDun9c">显示【体验版】套餐权益标识</li><li id="VTomdDSdxo8MJfxteCVcoVCDnAb">校验体验版 license 可启用功能，默认启用</li></ul></td><td><img id="FLgKdm28aoSdtyx81E9c8fuKn8b" name="image.png" alt="这是一个“外部链接设置”的弹窗界面，标题为“弹窗 - 添加资产水印·开/未生成”。界面内的“添加资产水印”功能已开启，对应提示显示：为了资产安全，该分享链接需等待完成“添加资产水印”任务后才能够分享、访问，任务完成前无法通过链接查看资产。界面还包含分享标题、访问密码、到期时间、访问视频源、视频分辨率、允许评论、允许下载等设置选项，底部设有“前往更多设置”“取消”和“确定”按钮，整体为深色界面，多数开关类设置处于开启状态。" href="https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=MWVmNTBiYmNkZjQzMDY5Y2QyZjg1OGEyMThjZTMxNjBfNTY4NzJhOTM5ZDY0NjZlZDhkNzc3ZWE1MDkyOWFlODlfSUQ6NzY3NDg4OTgzNDA1NDU1MjUzOV8xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM" mime="image/png" scale="1.000000" src="UKYJbhTl0oMBu1x6BPOcdbdEnhg"/><ul><li id="ETIgd5qb8oJVXjxWYMJcvVwGnQb">无感知</li><li id="LeEHdbrgAoyaShxkhgCceZMLnMh">校验团队版 license 可启用功能</li></ul></td><td><img id="HDnsdN6kZoCR5FxEuGJcud1YnEb" name="image.png" alt="图片展示的是Seek平台“外部链接设置”弹窗界面。弹窗标题为“外部链接设置”，包含分享标题、访问密码、到期时间等设置项，其中“添加资产水印”开关处于开启状态。下方有“访问视频源”选项，可选择“访问NAS播放”或“缓存云端播放”，视频分辨率可选“原画，1080P, 720P”。此外，还有“允许评论”“允许下载”“允许查看所有版本”等开关设置，均处于开启状态。该弹窗与文档中关于外部链接设置的上下文对应，展示了具体设置内容。" href="https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=ZWI5OTZjOTM4YzY0MTQ5NDIxYWMxYTM2YjA5OTc3MWZfZGIzNzk4NzI1YzE3MjM3NjZmZjExOTMzM2IyOWRmMWNfSUQ6NzY3NDg4OTgzMjY0NDkwNTkxNl8xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM" mime="image/png" scale="1.000000" src="DIKqb0AydoFPE1x1fEycIqUinde"/><ul><li id="ZRBldNq5coHwoUxbBlOcTP97nIc">无感知</li><li id="EZbOduZ5YoAn2QxxgpFcu1jUnce">校验企业版 license 可启用功能</li></ul></td></tr><tr><td>外链详情</td><td><img id="Z0djdzj62odwZhxknELcyuasnff" name="image.png" alt="图片展示的是Seek 26M8V1版本中“外链设置”界面。界面中“分享设置”下有“可访问”开关，当前处于开启状态，显示外链地址“https://s.fnnas.net/ps/9...”。下方“缓存云端播放”开关旁有蓝色“团队版”标识，处于关闭状态。该图片与文档中“云端缓存”部分内容相关，直观呈现了外链设置中可访问和云端播放缓存的开关状态及标识情况。" href="https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=OTM1OTQwMjA4NTc0NzRkN2I0MTJjNzdkMDRkZjIyNTFfZDVjZDAxMTFlZTMwNTMxMTcwNzZjNzA5Y2NkMjgxZTJfSUQ6NzY3NDg5NjExOTM1MjM2NDAyMF8xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM" mime="image/png" scale="1.000000" src="ANmubc7W0oUOOzxresLclfrRnWg"/><ul><li id="RoBidISl0oqln1xQVvqcUiscndg">禁用，显示【团队版】套餐权益标识</li><li id="LRF6dl3YLou78fx3XbscNCy5nRh">点击开关后调起【升级团队版套餐】弹窗，引导升级。<ul><li id="Xx2Nd88lJo5IPTxIXgFcW3VInFb">Hover 按钮显示 tooltips</li></ul></li><li id="XEKLdfv5Fo8Ky3xMbBDch9x6nLc">服务端接口时需要校验 license，若禁用，则报错 toast</li></ul></td><td><img id="RP6ldOj2bo0TsfxhW5zcg4FBnpb" name="image.png" alt="图片展示的是Seek平台右侧边栏的外链设置界面。上方显示“右侧边栏”标题。在“外链设置”部分，有“分享设置”下拉选项，当前选中“可访问”。下方显示可访问链接“https://s.fnnas.net/ps/9...”，右侧有二维码图标。最下方“使用云端播放”选项旁，有“体验中”标识及开关按钮，开关处于关闭状态。该图片与文档中云端缓存需求中对外链详情的描述相关，展示了外链详情的显示情况。" href="https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=Mjk4MWE1YWE4M2U4MGRiYzA3Mzg2NzVhMWY1YzNiMGFfMzBhNjQ0MDlhODM5N2U5NDBhZWVlN2Q0YjQyNWJhNDNfSUQ6NzY3NDg5NjAyNDU3MzkyMjI3Ml8xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM" mime="image/png" scale="1.000000" src="J6yObmjc7o7mWkxZUiTc1QxXnzL"/><ul><li id="RuRidvltwoXQjexwByAc6q58nQf">显示【体验版】套餐权益标识</li><li id="FS7gd8wlxoUrFdxIBZvccccSnNe">校验体验版 license 可启用功能，默认启用</li></ul></td><td><img id="MH81dbVz4oDAeexZph3cLBXmn7g" name="image.png" alt="这张图片是Seek系统中外链设置的功能界面，对应文档中外链详情的套餐权限校验场景。界面分为分享设置、安全设置两大板块，其中分享设置下包含可访问（开关处于关闭状态）、分享链接、二维码、使用云端播放（开关处于关闭状态）选项；安全设置下的访问密码开关处于开启状态，整体界面呈现出不同套餐对外链相关功能的权限差异，与文档中描述的不同版本对外链功能的支持、校验及引导升级的规则相呼应。" href="https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=ZTllMTk5ZmNlODI0MjBlODg3NTgxNjAwNmQwNGE5YmZfMmUyYmRiMzhhYTdmY2E3Yjc1ODQzZDUzYjk5YzBiNzlfSUQ6NzY3NDg5NTk2OTY5MTY1MTAwMF8xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM" mime="image/png" scale="1.000000" src="IJJfbnV6molv5rxS9oBcpkPhnzh"/><ul><li id="Hp8PdcEDdo31lXxrAr7c6wqmnug">无感知</li><li id="VF3Kd7LzuoNH8HxgPsucM9yQn4f">校验团队版 license 可启用功能</li></ul></td><td><img id="PPbkdkorQooVQ3xEszrc2j8vn1k" name="image.png" alt="图片展示的是Seek 26M8V1版本中“外链设置”界面。界面中“分享设置”部分，可访问开关处于开启状态，显示外链地址“https://s.fnnas.net/ps/9...”，并有复制和分享图标；使用云端播放开关也处于开启状态。下方“安全设置”部分，访问密码开关开启。该图片与文档中“云端缓存”部分上下文相关，直观呈现了外链设置界面的设置项及开关状态，辅助理解外链设置功能。" href="https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=YTJiMTM0MTg2NWI4OWM5NjIyYTY3ZDI0MWQ0Nzk5ZDZfZjJkYjhiODFhYzA3MzA0YzhmZDVkNjkzNzRjZGVhMzlfSUQ6NzY3NDg5NTk4MTg3OTgyMzMwOF8xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM" mime="image/png" scale="1.000000" src="HPlabMj7dooIHcxv7SrcU7VxnGb"/><ul><li id="XQjxdcLepo3C3axUGEfcfLLjngh">无感知</li><li id="LCiUdrfs7o0OjPx294OcrFl0nTg">校验企业版 license 可启用功能</li></ul></td></tr></tbody></table>

### 👌设置 - 云端缓存

- **👌功能权限**

  - 仅管理员可见、可操作
- **👌启用需登录 飞牛账号**

  - 未登录会引导登录，点击【开关】或【登录】会调起飞牛账号登录
  - 登录完成之后显示已登录的手机号码，支持【退出登录】，提醒二次确认，退出登录之后会自动关闭【云端缓存】功能
- **👌功能开关**

  - 权益感知逻辑，个人版禁用，体验 / 团队 / 企业版 默认启用。
  - 开启
  
    - 创建或更新包含视频的外链时显示云端上传选项。
    - 对已经明确选择云端播放的有效分享，云端就绪后使用云端流。
  - 关闭
  
    - 不创建新的云端上传任务，需要取消掉上传任务。
    - 创建外链时默认使用 NAS 播放，不显示云端上传确认，或显示为不可用并提供开启入口。
    - 外链不实用云端缓存，直接从 NAS 加载资源。
- **👌云空间管理**

  <grid id="FRhgdKVCKo0znhxBTKcctPmrnTx"><column id="ZbqodOXaAoFm09xkkewcMYgnnde" width-ratio="0.500000"><ul><li id="LUkHdSFWooq2wyxfiwvcvQO1nll">👌状态感知<ul><li id="VTYpdxu3aoKCYcxLi9lc8rEqnab">未登录状态<ul><li id="FDkbdr0cloipQcxaO8lc6HTwnDe">云端空间 空，引导用户登录启用云端空间</li><li id="BtTGdHku7o61GxxoWducz5s7n4M">云端空间 非空，引导说明数据依旧存在，需要登录，否则 7 天后会自动删除</li></ul></li><li id="P7tSdYZjsoJXwCxfLcscLFgAnKL">许可证感知<ul><li id="E7Z3ddMlXo2bAcxbCNhcC9dcnMf">详细查看 <a href="https://trim-nas.feishu.cn/wiki/NVazwn8QaiFYs3koVgIcjghknUg#share-Y8y1dArbzosGm4xH6mQc7Md7nXc">权益感知</a>，显示在标题的权益标识上</li></ul></li><li id="DaU7dyz9yoa1fJxxDOWcK2GYnye">容量程度<ul><li id="Kz8bdor2wo2R4exVQLEcTmprnnf">100% &gt;= 已用容量 &gt;= 80%，显示可用空间</li><li id="QVBgdlcNfofc1IxOjaAcqytunwh">已用容量 &gt;= 100%，提醒空间已满不可用</li></ul></li><li id="GblLdeJyWoB0dXxhxEWcT3QonLb">异常状态<ul><li id="JshGd0dg8ozLDIxYbGCc47YXnvz">网络不可用，无法读取数据</li></ul></li></ul></li><li id="L3n7dWwjZoNwbrxrjCOcBzAGn9g">👌容量显示<ul><li id="HMuYdp2EjofaFDxBZJScGM8snoc">👌数据显示<table id="ALaEdNr74o7ORlxEECbcnecHnDd"><colgroup><col/><col/></colgroup><thead><tr><th>数据</th><th>显示逻辑</th></tr></thead><tbody><tr><td>套餐名称</td><td><ul><li id="Q2rrdkFPzoNJhGxosUKcVbYJnyb">显示当前 license  SPU 名称</li></ul></td></tr><tr><td>已使用空间</td><td><ul><li id="Wa7PdIG5GoT7CZx9F4Dc082JnRc">统计云端已使用空间大小<ul><li id="Gum3dRPKUoO6E6xMKilcGuzXnae">无占用则为 0 GB</li><li id="JjSHdAZqpoQTZIxYY0Pckjq2n2b">保留2位小数，小数位的0不显示，MB、GB</li></ul></li></ul></td></tr><tr><td>空间额度</td><td><ul><li id="Qd8vdtctqobkA9xP5pacjpjynqe">对应 license 的空间额度</li><li id="NnLVdSfc4op5ZyxZ0RCcb7dxnyb">保留2位小数，小数位的0不显示，MB、GB</li></ul></td></tr><tr><td>进度</td><td><ul><li id="MHWwdErcuoShcJxIMMpcy1YVnLc">进度条仅按服务端已完成记账的“已使用空间”计算；上传中的任务不占用进度条，也不展示预留空间。</li><li id="Z1f6diyfqoF4WWxGfeHc7ItInrd">80% 以上使用量显示提示色，100% 或超过额度显示红色提示色，阻止上传状态。</li></ul></td></tr><tr><td>可用空间</td><td><ul><li id="NP29drxG7o9rWnxbmNXc0Lm8ntd">空间额度 - 已使用空间，保留 2 位小数，GB 单位</li></ul></td></tr></tbody></table></li></ul></li></ul><p id="W2PUdSHceodQiAxPRYicIEzGnRf"></p></column><column id="PMHqdA5jZohfWpxSM2NcjCwnnxd" width-ratio="0.500000"><img id="NN11dBHVlo8vqoxSIlycYM6Qnmf" name="image.png" alt="这张图片展示了云端空间管理的多种状态示例，各状态搭配不同颜色的进度条与对应提示文字。其中，已用容量100%的状态，进度条显示为红色，搭配红色提示标识；已用容量80%以上但未达100%的状态，进度条显示为黄色，搭配黄色警示标识；正常状态、空间未用、网络不可用等其他状态，进度条分别呈现蓝色或灰色，各状态均标注了对应云空间的已用容量与总容量，同时包含状态说明文字，直观呈现云端空间的不同使用状态及对应提示规则，与文档中云端缓存的容量显示、状态感知相关内容对应。" href="https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=NDJjNDEzZDlhZjJmYzA2NTVhNmIxNjc2NDRkYzFmYWRfMGRlZDhhNDM1MDBmZTg1ZmZmOWRmOTE4MDlkOTUxMTBfSUQ6NzY3NDgzODc2NDA4NzE4NDU4NF8xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM" mime="image/png" scale="1.000000" src="UqB0bGYTaoHg5sxmdNFc4JBVnyc"/></column></grid>
- **👌自动清理云端缓存**

  <grid id="N67ldlK5WoMFUrxAMKWc4osen5g">
  <column id="IwrtdgfaOoVAlUxkabPcI83HnRf" width-ratio="0.500000">
  - 选项
  
    - 提供 `7 天 / 30 天 / 不自动清理` 三个选项
    - 默认选中 30 天
  - 逻辑
  
    - 云端资源解除最后一个有效分享引用后保留 7 / 30 天，到期自动清理；或者固定一直保留着，不清理。
    - 无引用缓存重新被有效分享引用时，取消计划清理并清空其到期时间；之后再次变为无引用时重新计时。
    - 服务端云端每天定时凌晨 4 点检查是否有达到或超过自动清理时间的文件，若有则立即清除云端资源。
    - `不自动清理` 不等于永久保存。套餐过期后的宽限期结束、用户主动删除或服务终止时，仍按对应规则清理。
  </column>
  <column id="N9w8dVWanoanDzxwxvkcfC4Gnce" width-ratio="0.500000">
  ![图片展示了飞牛云的云端缓存设置界面。左侧为导航栏，有个人设置、通用设置等选项。右侧是云端缓存设置区域，云端缓存开关处于开启状态，显示云端空间为782.95 MB / 5 GB，自动清理云端缓存时间为70天。下方有云端缓存列表，显示文件名称、所属项目、所属分享链接、上传者、上传时间、状态等信息，如“视频1”等文件，状态为正常，所属项目为UGC，所属分享链接为“https://www.feniu.com/share/1234567890”，上传者为“匿名用户”，上传时间为2024 - 04 - 18 10:23:45。](https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=MGRjODhlNjIxZjM3NWM2ZTAxMTEyN2JmOGQ1MjkwOGRfZGY1YzhhYjAwZjE1NjliZGQzMDcwNzU2MTUxNGQxOTBfSUQ6NzY3NDg0MDg5MTgwNDI1NzI1OF8xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM)
  </column>
  </grid>
- **👌云端缓存列表**

  <grid id="AJP0dpDt5oK41LxCUEncHdx0nug">
  <column id="K3CSdXpQWoLBHWxhklachU1Lnqc" width-ratio="0.500000">
  - 操作
  
    - 删除单个，需要二次确认，确认后提示toast并删除云端资源
    - 全部删除，需要二次确认，确认后提示toast并删除云端资源
  - 列表
  
    - 空状态，显示缺省
    - 数据
    
      - 视频缩略图，支持 hover 雪碧图
      - 文件名称
      - 分辨率
      - 是否有水印
      - 云端占用空间（文件大小）
      - 所属项目
      - 所属分享链接，支持跳转到分享详情中
      - 上传者，显示头像+用户名
      - 上传时间
    - 状态
    
      - 正常，已上传到云端 CDN
      - 待清理，符合条件后，定时将会删除云端资源
      
        - 外链关闭、过期、被删除之后进入【自动清理云端缓存】的 7 / 30 天倒计时
        - 文件被删除，云端资源需要同步删除
        - 退出飞牛账号、权益到期，会有 固定 7 天的宽限期然后自动删除
  </column>
  <column id="CSG0deeIIo4Q8yxHAEec0mxpn7e" width-ratio="0.500000">
  ![图片展示了云端缓存设置界面。左侧为设置界面，有“云端缓存”标题，下方有“云端缓存开关”“云端缓存时长”“云端缓存清理”等设置项，部分设置项有蓝色“编辑”按钮。右侧为云端缓存列表界面，显示了文件名称、分辨率、是否有水印、云端占用空间、所属项目、所属分享链接、上传者、上传时间、状态等信息，部分状态为“待清理”。该图片与文档中云端缓存设置内容相关，直观呈现了设置和列表界面样式。](https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=NmZjYjQ1N2ZmMzdmZjg3ZTM3N2Y5NzZkYTVmYzE3ODJfYzQ2NTg1NjZmODdlOGE1NjNjZTEwNThjNGM5YWJiNjNfSUQ6NzY3NDg5MTYyMzgzODQzNjU1M18xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM)
  ![图片展示了Seek云端缓存中删除云端缓存的弹窗界面。左侧为删除单个云端缓存的弹窗，提示“清除{文件名}？确定清除选中的云端缓存吗？”，并说明清除后不会删除NAS上的原始素材，但关联外链将无法继续使用云端视频流，有“取消”和“确定清除”按钮。右侧为删除全部云端缓存的弹窗，内容与左侧类似，但弹窗标题为“清除全部？”。下方显示“云端缓存已清除”提示。该图片与文档中云端缓存列表操作中删除单个和全部的内容对应，直观呈现了删除操作的弹窗样式及提示信息。](https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=YWQ3ZTE1MjU1NTgyODI1NzZhMWQxZjNmMmI1ODM4OWNfYWMwYmIxZjdkZjY5YTRlYzE0N2E2MDNkYmM4NTdjYTVfSUQ6NzY3NDg2Nzk3MDYxMDQ5ODUzM18xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM)
  </column>
  </grid>

### 外链分享

- **👌创建分享，可选择【上传到云端加速】**

  <grid id="UnVwdDGZmok1Wzx2mJtcMVz8nUc">
  <column id="FvRRdd98NoMhpDxaX1acyEjBn3c" width-ratio="0.500000">
  - 👌开关设置
  
    - 增加【访问视频源】选项，支持选择【访问 NAS 资源】 / 【上传到云端加速】
    
      - 【访问 NAS 资源】
      
        - 若【云端缓存】功能未开启 或 不可用，则默认选择【访问 NAS 资源】
      - 【上传到云端加速】
      
        - 若【云端缓存】功能开启了，则默认选中
    - 权益感知，详细查看 [权益感知](https://trim-nas.feishu.cn/wiki/NVazwn8QaiFYs3koVgIcjghknUg#share-Y8y1dArbzosGm4xH6mQc7Md7nXc)
  </column>
  <column id="Aytqd1ZPtozAn4xf6kAc61GVn8b" width-ratio="0.500000">
  ![图片展示了不同场景下的外链分享设置界面。左侧为“视频 - 高清视频生产 - 关”，右侧为“视频 - 高清视频生产 - 开”。每个界面包含分享标题、到期时间、添加水印等设置项，部分选项被勾选。其中，“访问视频源”有“访问NAS资源”和“上传到云端加速”两个选项，前者默认选中。界面底部有“取消”和“确定”按钮。该图片与文档中“外链分享”部分上下文对应，直观呈现了外链分享设置的具体内容。](https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=ZDkzOGI4NzRlZWRmNTEyMmJiNDVkYzc4ZWQ3YzFmYjJfNmQzMjRhMjA4YTEyMzE0YTk5MjY5MzQwYmM2YjJmNDRfSUQ6NzY3NDg4OTY5MDUyOTEyMzUwOF8xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM)
  </column>
  </grid>

  - 上传逻辑
  
    - 确认分享后触发上传任务
    
      - 上传任务需要进行服务校验，详细看 [上传任务服务校验](https://trim-nas.feishu.cn/wiki/NVazwn8QaiFYs3koVgIcjghknUg#share-Snq2devdSoCNrRxaSCoc3AZvnUc)
      - 上传之前检查用户选择的水印版本、分辨率是否已存在，若不存在，则需要先在本地完成添加水印或转码，都体现在【上传任务】中，详细看 [上传任务](https://trim-nas.feishu.cn/wiki/NVazwn8QaiFYs3koVgIcjghknUg#share-CCYjd4GJAootc9xWTkmczO46nQb)
- **⭕️外链详情显示**

  - 权益感知，详细看 [权益感知](https://trim-nas.feishu.cn/wiki/NVazwn8QaiFYs3koVgIcjghknUg#share-VPladsDJboUPYyxJEAAciLEznAb)
  - 资产状态显示
  
    - 水印
    - 云端缓存

### 👌上传云端任务

- **👌数据关系**

  - 数据关系
  
    - 任务队列按日期聚合所有任务
    - 上传到云端任务按照分享链接聚合文件数据，显示任务状态
  - 数据范围
  
    - 任务发起人可见
    - 仅任务发起人「取消任务」
  - 排序
  
    - 固定按照任务的创建时间降序排列，从新到旧，从上到下
- **👌状态&交互**

  <grid id="OLJcd5YthomfCRxpdaNcuntInUe"><column id="Bb04dh3esoo01xx3ul1cAsDanff" width-ratio="0.500000"><table id="NasddgnPaolH3TxvYURcWUzVnPd"><colgroup><col/><col/><col/></colgroup><thead><tr><th>状态</th><th>逻辑</th><th>操作项</th></tr></thead><tbody><tr><td>添加水印中</td><td><ul><li id="PKtyd7GX6oae31xYEvsccsDAngb">状态显示内容，"添加水印中"，<ul><li id="DVR8dlXwBose3Yx3kMmcWgrXnUc">显示数量，已完成文件数量 / 总数量</li><li id="WeszdgecIoHuFsxNjPTcOSgjnQb">显示进度条</li></ul></li></ul></td><td><ul><li id="URRadyUp2o2YYtxHyt4ci08snNf">打开分享详情，可跳转打开到此分享详情</li><li id="F9X6dXnDDoofXUxnE3zcANJfnQf">取消上传</li></ul></td></tr><tr><td>转码中</td><td><ul><li id="KHJpdXR7Po5nO5xAQKPcgDjZncc">状态显示内容，"转码中"，<ul><li id="RSg8dGqdloSbBexga4ScUBA1nMh">显示数量，已完成文件数量 / 总数量</li><li id="HUECd6isVowm2MxU4z7cI5RKn2h">显示进度条</li></ul></li></ul></td><td><ul><li id="VzvndYR7Eonwnlx1YNxcpjBInzd">打开分享详情，可跳转打开到此分享详情</li><li id="GPIDdcz1joCPXoxvpUccNuWmnCc">取消上传</li></ul></td></tr><tr><td>上传中</td><td><ul><li id="TZgQdrBl4oyAvUxFaBncAxShnjc">状态显示内容，"上传中"，<ul><li id="UwjadhT7joarx5xoBsyckSBLnV2">显示数量，已完成文件数量 / 总数量</li><li id="KLZodhFhFokQVKxphN2ch2Fingh">显示进度条</li></ul></li></ul></td><td><ul><li id="Dd3MdcuE7o0oTYxVXNjcjdTdnub">打开分享详情，可跳转打开到此分享详情</li><li id="O4Gmd4x5aocBPtxZzmBcABLbn6g">取消上传</li></ul></td></tr><tr><td>取消中</td><td><ul><li id="YCyWdlf7Eo5owLxVPJqculx2nOg">状态定义，正在执行取消</li><li id="FdKFdlmtFoLlEBxCnotcMM9on6l">状态显示内容，"取消中"</li></ul></td><td><ul><li id="YmkQdU4FYoVndqxT2eXcG5BAnSe">打开分享详情，可跳转打开到此分享详情</li></ul></td></tr><tr><td>已取消</td><td><ul><li id="XMgwdJsGao0ZUSxFUC8cgoEunWf">状态显示内容，“已取消”</li></ul></td><td><ul><li id="FTYndmqm9ogAUtx7jkDcOOGHnTd">打开分享详情，可跳转打开到此分享详情</li><li id="NUpzdLWNzoitPwxnP0ZcPzhTnId">删除记录</li></ul></td></tr><tr><td>已完成</td><td><ul><li id="ZaGod2nTQoJoRKxpMl6cmm84nmg">状态定义<ul><li id="XiqAdqrOSo0ZCWxafsqcn3Tjnrc">已完成部分或全部上传到云端，或者中途遇到失败结束任务</li></ul></li><li id="PSnDdBVoHoBPDKxAe1KcllkVnkb">状态显示内容<ul><li id="BjHWdmmPEoHh8bxCngScQT45nrb">若全部成功上传到云端，“已完成”</li><li id="JYyfdCMRtog0CGx1jfxczKEVn0e">若部分失败，则显示已完成数量 / 总数量 失败数量</li><li id="Jszddon1EomCd0xdullcp9l5npd">若全部失败，“全部失败” 失败数量</li><li id="LjyAdEFcmolB0Qxd3JAcbJnonXf">失败原因<ul><li id="GnGOdqIBQov8wyxdYtzcgFzJn4c">多文件不显示具体失败原因，需要打开「失败明细」中查看</li><li id="OMe3dFvcfoKUqVxokWgcaCSgnmd">单文件显示失败原因</li><li id="YBZMdIvjNovueOxK8wdcrLD7nbd">失败原因，详细看下面 <a href="https://trim-nas.feishu.cn/wiki/NVazwn8QaiFYs3koVgIcjghknUg#share-AdR5dG1JooVG1SxXXbEczR0ynfg">任务报错</a></li></ul></li></ul></li></ul></td><td><ul><li id="OZdWdP7CZocm4ixhoFscAiH0n4b">打开分享详情，可跳转打开到此分享详情</li></ul><br/>接<ul><li id="XCeBdfmYNokaIPxl1Wjc7c7VnWh">查看失败明细，多文件失败任务时显示，可调起弹窗查看失败明细</li><li id="SEDNd3bvUoQu8NxukJtcpiprn0z">删除记录，此记录不显示在列表中</li></ul></td></tr></tbody></table></column><column id="SOCcdRx73opjMixZqX6ckpZnnud" width-ratio="0.500000"><img id="IVKrdxoWuogY2txLYj6cghaqnOg" name="image.png" alt="图片展示了Seek 26M8V1云端缓存功能中上传任务的状态及交互界面。左侧显示多个“上传到云端”任务，有“已取消”“上传中”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消”“已取消" href="https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=ZGIwNWViYTEyZmE1NjIwMTQxYTI3N2Q0OTU5ZDNlYTlfZWZhOTkzMThlNTUwMmJhZDY3MWI2YzU2NzVlNzk5MTJfSUQ6NzY3NDg3MTcyMDc2NDA5OTUzMl8xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM" mime="image/png" scale="1.000000" src="KRyWbBryAour0bxY9dVcSdNRnfb"/><p id="R5rvdh8jCo69fuxgLZccelkfnJg"></p></column></grid>
- **👌卡片字段**

  <table id="Mdz3dUK6HonAbsxFO9rcuUolnQg"><colgroup><col/><col/></colgroup><thead><tr><th>字段</th><th>逻辑</th></tr></thead><tbody><tr><td>任务名称</td><td><ul><li id="PenXdLX8noA54CxYSogcxxSIn8e">固定文案，“上传到云端”</li></ul></td></tr><tr><td>封面</td><td><ul><li id="QoHAdKsyzo4DH3xkDgpcTfLHnoc">显示固定的封面图</li></ul></td></tr><tr><td>任务创建日期</td><td>/</td></tr><tr><td>所属项目</td><td><ul><li id="RL5Wd9FbtoukmNxfyPmcFE2Xnvf">需要显示项目名称</li></ul></td></tr><tr><td>所属链接</td><td><ul><li id="NnsidCnAnoQl2KxMqokcdbZEnIe">需要显示分享链接的名称</li></ul></td></tr><tr><td>进度条</td><td><ul><li id="L6uXdG5xBoNuY4x8hjicQbOGnOc">「上传中」状态会显示此字段</li></ul></td></tr></tbody></table>
- **👌卡片交互**

  - 点击「任务」卡片可跳转打开到此项目的分享链接详情页
  - 点击「项目」可跳转打开到此项目文件夹
  - 点击「分享链接」可跳转打开到此项目的分享链接详情页
- **⭕️任务报错（补充 msg）**

  - 任务级别错误，上传校验【云端缓存】服务是否可用
  
    | Case | Error code | Error msg |
    |-|-|-|
    | 启用云端缓存 |  |  |
    | 登录飞牛账号 |  |  |
    | 权益到期 |  |  |
    | 空间不足 |  |  |
    | 云端服务异常 |  |  |
  - 文件级错误 Case
  
    | Case | Error code | Error msg |
    |-|-|-|
    | 转码失败 |  |  |
    | 添加水印失败 |  |  |
    | 文件权限不足 |  |  |
    | 存储空间不足 |  |  |
    | 云端空间不足 |  |  |
    | 网络错误 |  |  |

### **外链访问播放**

- 视频加载时，优先使用云端播放源，降级使用 NAS 端资源。
- 限制分辨率选择

### 👌营销感知

**👌官网**

- 增加专业编码格式的感知

  ![这张图片是Seek 26M8V1产品相关的功能展示内容，画面分为三个区域，左侧展示“状态流转，质量评分”的素材展示界面，中间呈现“LUT效果，一目了然”的汽车效果对比图，右侧是“3D资产，在线预览”的蓝色球体3D资产展示图。画面下方红框标注出三个核心内容，分别是“相机元素”“支持专业编码模式”“专业电影机”，这些内容对应文档中提及的专业格式支持相关内容，突出该产品的专业编码格式适配能力，同时下方还搭配有“智能检索让素材更快被找到”的说明文字，体现产品的素材检索特性。](https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=YzU4ZjkzNjFkM2JjY2M4ZjIxNjIzM2U4YWRlYTQ4YzRfNjJiYzE0MzY1ZDA4OTljZGRhMTE1OWY0ZTM1ZTA1MWJfSUQ6NzY3NDg5MDYwMjc0MDEyNDY0Nl8xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM)
- 增加云端缓存的感知

  ![这张图片是Seek 26M8V1相关产品的功能演示界面，核心是各类操作与辅助功能展示，对应文档里的云端缓存、专业工具等相关需求。界面上方是带播放控制条、时间轴的操作区域，同时有画笔工具可在画面上直接圈出问题位置便于修改，还有附件评论、导出审阅到剪辑软件、手机预览等功能说明，其中画笔工具可让修改点一目了然，导出审阅能将带时间点的意见导出至Pr或DaVinci等剪辑软件，还标注了内容仅团队可见、支持手机端评论等细节，底部也对应提到了云端缓存相关内容，整体呈现了产品的实用功能。](https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=NzI5ZmIxNDViNDg1M2E0Nzk4MmRkY2EyYmNiNjllMzZfOTJmMmQxMWQ4YWE0YjM5Mzk5ODFkMzZkZTQ1MWZkMDBfSUQ6NzY3NDY5NTY4MzE3NzIzNzcxOF8xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM)

**👌套餐权益**

- 云空间的感知

  ![图片展示了飞牛视频云产品的套餐选择页面。页面上方有飞牛标志及导航栏。中间部分以“选择适合您的套餐”为标题，展示了个人版、团队版和企业版的套餐信息。其中，团队版和企业版在个人版基础上增加了“不限视频文件数量”“不限分发链接数量”等权益，且团队版还支持“本地AI 覆盖精选画面”等功能。该图片与文档中“套餐权益”部分上下文对应，直观呈现了不同套餐的权益内容。](https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=MDM0NmQwOTJhYWFkM2RmYjI0YTcwN2RlYWNhODYzN2RfMGQwOGIzN2Q1YmJkNTdhZWE1N2UyNDBjY2ZmMThhYWJfSUQ6NzY3NDY5Mzc2Njc1Nzg3ODc0Nl8xNzg3MDQyMDcxOjE3ODcwNDU2NzFfVjM)
- 权益明细

  ![这张图片是深色背景的审阅评论相关功能设置界面，界面中列出了各类评论相关的功能项，包含文字评论、画笔评论、锚点评论等，多数功能项对应有三个绿色对勾标识，其中附件评论、导出评论为PDF和Excel、导出评论到剪辑工具这几项的第一个对勾标识为“-”。界面底部有一个红色方框高亮标注的“设置评论可见范围”选项，与文档中提及的各类功能配置内容相匹配，呈现出相关评论权限设置的具体选项情况。](https://internal-api-drive-stream.feishu.cn/space/api/box/stream/download/authcode/?code=MGViZGU2YWMzNmJhNTNkNmJmOWY5ZGYyZDM3M2Q1YjNfZTRkNTZlMGQzZGFmOWRiNDBiOWYyYjBlYTY5OTZmNjdfSUQ6NzY3NDY5NDIwMDgzODk0OTg2N18xNzg3MDQyMDcwOjE3ODcwNDU2NzBfVjM)

**👌帮助中心**

- 专业编码格式，seek-format
- 推荐机器说明，seek-hardware
- 云端缓存说明，seek-cloud-review

## 对比播放

- 
</fragment>
