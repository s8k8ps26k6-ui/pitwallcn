# LAPMETRY 3.0 浏览器实测

来自本地 Next.js 生产构建，应用代码版本 `224fafc`。除文件名标注 WebKit 外均使用 Chromium。数据截图反映采集当时的 OpenF1 响应，赛段编号 11253。下列图片没有经过界面合成。

[桌面首页 1440×900](desktop.jpg) · [竖屏地球 390×844](webkit-phone.jpg) · [横屏 844×390](webkit-landscape.jpg) · [手机菜单 375×812](menu.jpg) · [赛历 320×700](calendar.jpg)

[铃鹿 390×844](japan.jpg) · [摩纳哥 1280×800](monaco.jpg) · [蒙扎 768×1024](webkit-monza.jpg) · [日本站成绩](results.jpg) · [日本站天气](weather.jpg)

## 设计自评

使用 Emil Kowalski 的 apple-design，版本 `8191efe18fc813cc77854c0b7dc10960d18130fa`。重点检查操作反馈、直接操作、手势中断、可读性和空间定位。

- 首页原有两个移动面板会争夺底部空间。现在只有比赛周抽屉，ROUND 可以直接换站。手机全球视角下地球约占宽度的七成。桌面左栏和地球保持可同时操作。
- 赛历 320px 首轮出现星标覆盖赛道图的问题，影响收藏命中。调整网格留白并补充边界回归检查。缩短菜单后，仍能直接看到地球和比赛周摘要。
- 三条代表线路均采用哑光石墨截面。起点的橙色标记在小屏较小，精确线路仍需切换技术图查看。
- 工程结果以对应提交运行日志为准。Linux WebKit 经本地 HTTPS 测试，非 iOS Safari。真实触摸惯性、Safari 工具栏伸缩、异形屏安全区、GPU 帧时间及热降频尚未验证。

**DESIGN REVIEW · BLOCKED**（真机证据待补）　**USER DESIGN APPROVAL · PENDING**
