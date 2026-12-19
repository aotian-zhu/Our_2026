# Our 2026 — A Year We Shared

> Not just my year. Our year.  
> Different lives, different stories, different moments. Somehow, we were all here, in the same year.  
> A year written together, one memory at a time.

Our 2026 是一个基于 **React + TypeScript + Vite + Tailwind CSS + Supabase** 的多人共同记忆网站。它不是传统社交媒体，也不是站长个人相册；每个人都可以免注册匿名在任意月份创建自己的独立故事（Part），并自由决定每条 Part 与每条评论的 Public / Private 可见性。

---

## 1. 目录结构

```text
Our_2026/
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json
├── vercel.json                                  # Vercel SPA 路由回退与基础安全头
├── .env.example                                 # 环境变量模板（仅含前端公开 Key）
├── supabase/
│   └── migrations/
│       ├── 20260101000000_init_our2026.sql      # 完整建表、索引、触发器、RLS、RPC、私有 Storage 桶与策略
│       └── 20261219000000_part_draft_publication.sql # 草稿发布状态与读取权限
└── src/
    ├── config/constants.ts                      # 12 个月份马卡龙配色、泡泡非线性缩放、上传限制
    ├── types/database.ts                        # 数据模型类型定义
    ├── i18n/
    │   ├── index.ts                             # 浏览器语言检测 + localStorage 持久化 + 英语回退
    │   └── locales/
    │       ├── en.json                          # 英语
    │       └── zh.json                          # 简体中文（可按相同结构新增 es、nb 等）
    ├── lib/
    │   ├── supabase.ts                          # Supabase 客户端与配置状态检测
    │   ├── media.ts                             # 客户端图片压缩、缩略图生成、视频封面帧提取与校验
    │   ├── storage.ts                           # 批量短期签名 URL 缓存、带进度条 XHR 上传、文件清理
    │   ├── dates.ts                             # 本地化日期格式化
    │   └── errors.ts                            # 错误文案提取
    ├── contexts/
    │   ├── AuthContext.tsx                      # 匿名会话持久化、昵称资料、服务端 is_admin() 校验
    │   └── ToastContext.tsx                     # 轻量消息提示
    ├── hooks/useSignedUrl.ts                    # 签名 URL 按需/批量加载 Hook
    ├── components/
    │   ├── Layout.tsx                           # 导航、语言切换、页脚、隐藏式站长入口
    │   ├── LanguageSwitcher.tsx                 # 多语言手动切换
    │   ├── MonthBubbles.tsx                     # 桌面/手机响应式不规则彩色月份泡泡
    │   ├── PartCard.tsx                         # 故事卡片（缩略图懒加载 + 授权可见状态徽章）
    │   ├── PhotoCarousel.tsx                    # 唯一统一的卡片式层叠横向滑动相册
    │   ├── Lightbox.tsx                         # 全屏大图浏览（支持滑动/键盘/相邻预加载）
    │   ├── VideoCard.tsx                        # 独立视频卡片（无自动播放，点击后按需签名加载）
    │   ├── CommentsSection.tsx                  # 评论发布/编辑/删除与 Public/Private 切换
    │   ├── MediaManager.tsx                     # 多图/视频上传进度与重试、排序、设封面、说明文字
    │   ├── NicknameModal.tsx                    # 首次投稿/评论的匿名昵称引导（含跨设备限制说明）
    │   ├── VisibilityBadge.tsx                  # Public / Private 状态标签
    │   └── ConfigBanner.tsx                     # 未连接 Supabase 时的友好配置提示
    └── pages/
        ├── HomePage.tsx                         # 共同年度空间首页入口
        ├── YearSpacePage.tsx                    # 12 个月份泡泡年度空间
        ├── MonthPage.tsx                        # 月份详情页（分页加载 + Leave a Memory）
        ├── PartDetailPage.tsx                   # Part 固定结构详情页
        ├── PartFormPage.tsx                     # 创建 / 编辑 Part
        ├── RulesPage.tsx                        # 友好易懂的规则与隐私说明
        └── AdminPage.tsx                        # 仅站长使用的邮箱/密码登录与全局视图
```

---

## 2. Supabase 创建与初始化步骤（从零开始）

> 费用与额度提醒：Supabase 与 Vercel 的免费额度、存储容量、带宽和文件大小上限可能随时间调整，请在创建前自行前往对应控制台确认当前套餐与限制。

### Step 1：创建 Supabase 项目
1. 打开 [https://supabase.com/dashboard](https://supabase.com/dashboard) 登录或注册。
2. 点击 **New project**，选择离你和朋友较近的 Region（例如 Singapore / Tokyo），设置数据库密码并等待项目初始化完成。

### Step 2：开启匿名登录（Anonymous Sign-Ins）
1. 进入左侧 **Authentication → Sign In / Providers**（或 **Providers**）。
2. 找到 **Anonymous Sign-Ins**，将其打开并保存。  
   *(朋友投稿和评论时完全无需邮箱/密码，只使用匿名 UUID 身份。)*

### Step 3：执行数据库迁移与 RLS / Storage 策略
1. 进入左侧 **SQL Editor → New query**。
2. 新项目先完整执行 [初始迁移](supabase/migrations/20260101000000_init_our2026.sql)，再执行 [草稿发布迁移](supabase/migrations/20261219000000_part_draft_publication.sql)。已完成初始迁移的项目只需执行草稿发布迁移；不要重跑初始迁移。
3. 迁移完成后，现有故事保留已发布状态（原公开/私密设置不变），上传媒体创建的新草稿仅作者和管理员可见。数据库包含：
   - 数据表：`admin_users`、`profiles`、`parts`、`media`、`comments`
   - 权限辅助函数：`is_admin()`、`can_view_part()`、`can_edit_part()`、`try_parse_part_uuid()`
   - RPC：`get_month_counts()`（`SECURITY INVOKER`，自动受 RLS 过滤）、`reorder_part_media()`
   - 私有存储桶：`memories`（`public = false`，单文件上限 50MB）及完整 `storage.objects` 策略

### Step 4：创建站长（管理员）账号
1. 进入左侧 **Authentication → Users → Add user → Create new user**。
2. 填写只有你自己使用的邮箱与强密码，勾选 **Auto Confirm User**。
3. 复制新建用户的 **User UID**。
4. 在 **SQL Editor** 中运行：
   ```sql
   INSERT INTO public.admin_users (user_id)
   VALUES ('替换成你的-USER-UID')
   ON CONFLICT DO NOTHING;
   ```
   *(安全机制说明：`public.admin_users` 拒绝所有客户端读写，前端只调用 `is_admin()` 校验当前 `auth.uid()`，绝不在前端代码中使用 `isAdmin=true` 或暴露 Service Role Key。)*

### Step 5：配置本地环境变量
1. 在 Supabase 控制台进入 **Project Settings → API**（或 **API Keys**），复制：
   - **Project URL**
   - **Publishable / anon public key**（**千万不要**复制 `service_role` / `secret` key！）
2. 在项目根目录将 `.env.example` 复制为 `.env.local` 并填入：
   ```env
   VITE_SUPABASE_URL=https://你的项目ID.supabase.co
   VITE_SUPABASE_ANON_KEY=你的_publishable_或_anon_key
   ```

---

## 3. Supabase RLS 与 Storage 策略说明

| 表 / 资源 | 操作 | 策略逻辑 |
| --- | --- | --- |
| `admin_users` | 全部 | 已撤销 `PUBLIC`/`anon`/`authenticated` 所有权限，仅能通过 Supabase SQL Editor 维护 |
| `profiles` | SELECT | 所有人可读 `display_name`（表内不含邮箱等隐私信息） |
| `profiles` | INSERT / UPDATE | 仅允许 `id = auth.uid()` |
| `parts` | SELECT | `visibility = 'PUBLIC'` 或 `author_id = auth.uid()` 或 `public.is_admin()` |
| `parts` | INSERT | 仅 `authenticated`（含匿名登录用户），且 `author_id = auth.uid()` |
| `parts` | UPDATE / DELETE | `author_id = auth.uid()` 或 `public.is_admin()`（触发器禁止非管理员篡改 `author_id`） |
| `media` | SELECT | 严格继承父级 Part 权限：`public.can_view_part(part_id)` |
| `media` | INSERT / UPDATE / DELETE | 仅 `public.can_edit_part(part_id)`，且 INSERT 时 `uploader_id = auth.uid()` |
| `comments` | SELECT | 必须 `public.can_view_part(part_id)` 且 `(visibility = 'PUBLIC' OR author_id = auth.uid() OR public.is_admin())` |
| `comments` | INSERT | 仅 `authenticated`，`author_id = auth.uid()` 且 `public.can_view_part(part_id)` |
| `comments` | UPDATE / DELETE | `author_id = auth.uid()` 或 `public.is_admin()` |
| `storage.objects` (`memories` 桶) | SELECT | **私有桶**；仅当 `can_view_part(路径首段 UUID)` 为真时才允许签发短期签名 URL |
| `storage.objects` (`memories` 桶) | INSERT / UPDATE / DELETE | 仅 `can_edit_part(路径首段 UUID)` |
| `get_month_counts()` | EXECUTE | `SECURITY INVOKER`，因此 Postgres 自动按当前访客 RLS 统计月份 Part 数量，绝不泄露 Private 数量 |

---

## 4. 本地开发与构建

```bash
pnpm install
pnpm dev       # 启动开发服务器 http://localhost:5173
pnpm lint      # TypeScript 类型检查
pnpm build     # 生产构建到 dist/
pnpm preview   # 本地预览构建产物
```

---

## 5. GitHub 代码管理

```bash
git init
git add .
git commit -m "Initial commit: Our 2026"
git branch -M main
git remote add origin https://github.com/你的用户名/our-2026.git
git push -u origin main
```

`.gitignore` 已忽略 `.env`、`.env.local` 和 `node_modules`，请确保不要提交真实密钥。

---

## 6. Vercel 部署说明

1. 打开 [https://vercel.com](https://vercel.com) 登录并导入你的 GitHub 仓库 `our-2026`。
2. 框架预设自动识别为 **Vite**，构建命令 `pnpm build`（或 `npm run build`），输出目录 `dist`。
3. 在 **Environment Variables** 中添加：
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. 点击 **Deploy** 部署上线。项目已内置 `vercel.json` 处理 SPA 路由刷新（避免 `/month/3` 或 `/part/...` 404）。
5. *(可选)* 回到 Supabase **Authentication → URL Configuration**，将你的 Vercel 域名填入 **Site URL** 与 **Redirect URLs**。

---

## 7. 核心功能测试清单

- [ ] **公开浏览**：无痕窗口（未登录）打开首页 → 2026 空间 → 月份页 → Part 详情页，仅能看到 Public 内容。
- [ ] **匿名投稿**：点击 *Leave a Memory*，输入昵称，上传多张照片并发布；刷新页面后同一浏览器仍可编辑/删除自己的 Part。
- [ ] **多用户隔离**：用另一个无痕窗口/另一台手机访问，不能看到第一个用户的 Private Part，也不能编辑/删除别人的 Public Part。
- [ ] **泡泡隐私统计**：在某个月份新增一条 Private Part，对比“作者视角 / 站长视角”和“普通无痕访客视角”，普通访客的泡泡计数与大小不会包含该 Private Part。
- [ ] **站长权限**：从页脚进入 `/admin` 登录管理员邮箱，确认可看到所有 Public 与 Private Part；退出后恢复普通访客视图。
- [ ] **评论权限**：
  - 在 Public Part 发 Private 评论：其他访客不可见，仅评论者本人和站长可见。
  - 在 Private Part 发 Public 评论：无权查看该 Part 的人无法读取该评论。
- [ ] **Storage 防盗链**：把一条 Part 的 `storage_path` 拼到 `/storage/v1/object/public/memories/...`，确认直接访问被拒绝；将 Public Part 改为 Private 后，无痕窗口刷新不能再加载其图片或视频。
- [ ] **照片管理与相册**：手机相册多选上传、调整顺序、切换封面、填写说明、删除照片；详情页卡片式横向滑动、露出下一张、序号显示与全屏大图浏览正常。
- [ ] **视频**：上传 MP4/MOV/WebM，确认显示进度条，详情页不自动播放，点击后正常加载播放。
- [ ] **多语言**：切换浏览器语言测试默认语言；手动切换中/英文后刷新页面确认记住选择；故事正文/评论不被自动翻译。
- [ ] **移动端适配**：窄屏下无横向溢出、泡泡不重叠、触控区域舒适。

---

## 8. 已知限制与后续可扩展方向

- **匿名身份恢复限制**：Supabase 匿名会话保存在当前设备浏览器中；清除浏览器数据、换手机或使用无痕模式会丢失原匿名身份，无法像传统账号一样通过密码找回。
- **媒体签名链接**：保存为私密后，未获授权的访客不能再取得新签名链接，已签发的链接不会立即撤销。当前应用签发的新链接有效期为 10 分钟；此前签发的链接仍按原有期限到期。已下载的副本也无法收回。
- **孤立文件清理**：删除 Part 或媒体时前端会先删除 Storage 文件再删除数据库记录；若极端网络中断导致残留，可后续补充定期清理任务或 Supabase Edge Function。
- **HEIC 兼容性**：部分桌面浏览器原生无法通过 Canvas 解码 iPhone HEIC 原图，程序已做自动回退（原样上传），但建议如希望桌面端完美缩略图预览，后续可按需接入服务端转换或 `heic2any`。
- **扩展语言**：只需在 `src/i18n/locales/` 新增 `es.json`、`nb.json` 等文件，并在 `src/i18n/index.ts` 的 `SUPPORTED_LANGUAGES` 与 `resources` 中注册即可。
