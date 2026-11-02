# Verified Seek Mini Program Launch

Observed on Windows with the logged-in WeChat desktop app during task 536. This is an execution record for the entry path, not a completed mini-program testcase.

## Actual Sequence

1. The first attempt used WeChat chat search for `飞牛素材库Seek`. The results included an unversioned recently used mini program and a 搜一搜 entry. Opening the unversioned result created a separate `飞牛素材库Seek` window, but it showed `当前网络不稳定`, then `暂无法打开小程序`. This attempt did not establish which build was selected.
2. The user identified the versioned path. In the WeChat main window, open the left-side **发现** area, then **小程序**. Under **最近使用**, two entries with the name `飞牛素材库Seek` were visible: one labeled **体验版** and one labeled **开发版**.
3. Select the entry labeled **体验版**. Wait for the separate `飞牛素材库Seek` mini-program window (`WeChatAppEx.exe`) returned by `sky.list_windows()`; window identifiers can change between launches.
4. Capture the mini-program window state. The successful page showed **最近访问与收藏**, a **粘贴分享链接** field, a disabled **打开分享** button before entering a link, and **最近访问 1** with a prior item. This confirmed that the selected experience build reached its home page.

## What Was Not Tested

No share link was pasted, no mini-program code was scanned, and no visitor-facing share or file page was opened in this observation. No ZenTao testcase result was recorded from it. Future cases must use their own share/code and verify the destination behavior separately.

## Reuse Notes

- Verify the **体验版** label on the same entry before clicking; identical icons and names are insufficient.
- Select the returned mini-program window uniquely and observe again after every UI action. If a window handle becomes unusable, rediscover it with `sky.list_windows()`.
- Save screenshots of the versioned entry and the loaded target page in the current testcase evidence directory. Do not include unrelated WeChat chats or sensitive share credentials.
