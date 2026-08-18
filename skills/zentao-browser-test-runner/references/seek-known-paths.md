# Seek Known Paths

Use these paths before broad exploration when the target system is Seek.

## Content Security And Asset Watermark

- Page: `targetUrl` + `settings/content-security`
- Purpose: content security, visible watermark, asset watermark.
- Known entry: `设置 - 内容安全`.
- Asset watermark switch: `允许成员在分享时添加资产水印`.
- Asset watermark settings button: `content-security-asset-settings-button` when available.
- Dialog title: `资产水印内容与样式`.

Expected controls seen in prior runs:

- Resolution: `1080p`, `720p`, `540p`, `360p`.
- Content textarea: `content-security-asset-watermark-content-input`.
- Position: `左上`, `左下`, `中间`, `右上`, `右下`.
- Size: `小`, `中`, `大`.

Prior known gaps:

- Transparency controls were not found in the asset watermark dialog.
- Desktop/mobile preview switch was not found in the asset watermark dialog.
- Empty text, over-100-character text, four-line text, blank-only text, HTML-like text, and continuous blank lines were not blocked in the observed environment.

Fast-audit guidance:

- Open `settings/content-security` directly.
- Take one screenshot after the page loads.
- If the asset watermark switch is off, enable it only long enough to inspect or test settings.
- Restore the asset watermark content and switch state before finishing unless the user asked to keep changes.
- Use one grouped probe for content, resolution, position, size, transparency, and preview cases.
- Do not start real watermark transcoding jobs unless the user explicitly allows that data-changing action.

## Share Settings

- Share settings page: creator/admin configuration view for layout, fields, permissions, and sorting.
- Share detail page: visitor-facing share URL.
- File detail page: asset detail opened from the share detail page.

Fast-audit guidance:

- For layout, fields, editable fields, and sorting cases, first expand the matching right-side accordion: `布局`, `字段`, or `排序`.
- After saving a setting, open the actual share detail URL before judging visitor-facing expectations.
- For metadata or field expectations, click into an asset/file detail page before judging.
- Do not use the settings panel alone as proof of visitor-facing behavior.
