// verify-css.js — assert the compiled stylesheet kept the recent UI fixes.
// Run after `npm run build`:  node tests/manual/verify-css.js
// Tailwind v4 rewrites/minifies CSS and drops rules it considers unreachable,
// so the source file being correct is not proof the shipped file is.
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.join(__dirname, '..', '..', 'dist', 'src', 'renderer', 'styles', 'app.css'), 'utf8');
// Tailwind v4 minifies: no space after `{`, declarations reordered, quotes
// dropped from attribute values. Match those shapes, not the source formatting.
const expectations = [
  // #370 — chuyển động khi thao tác. Compile là chỗ dễ mất nhất: Tailwind rút gọn
  // `120ms`→`.12s`, và một rule `translate` bị coi là không dùng sẽ bị xoá khỏi bundle.
  ['#370 card lift ships as `translate` (not transform)', /\.lib-card:hover\{translate:0 var\(--motion-lift\)/],
  ['#370 press feedback on buttons', /\.btn:not\(:disabled\):active\{transform:translateY\(1px\)/],
  ['#370 reduced-motion zeroes the motion tokens', /prefers-reduced-motion:reduce\)\{:root\{--motion-fast:0s/],
  ['#370 card-menu pop animation ships', /@keyframes eg-menu-pop/],
  ['#370 selection bar animation ships', /eg-selbar-in/],
  ['app-wide thin scrollbar (7px)', /::-webkit-scrollbar\{width:7px/],
  ['dark-theme scrollbar thumb', /\[data-theme=("?)dark\1\] ::-webkit-scrollbar-thumb/],
  ['player scrollbar thinned to 8px', /\[data-player-theme\] ::-webkit-scrollbar\{width:8px/],
  // #220 turned the play surfaces light. These pins used to require the night-sky
  // plates (#1b2140 / #262c50); they now require the light panel and the light
  // "active" tint, so a regression back to dark panels is still caught.
  ['race turn panel is light', /\.race-turn\{[^}]*background:#fff(fff)?[;}]/],
  ['race team row is light', /\.race-team-row\{[^}]*background:#fff(fff)?[;}]/],
  ['race active row is a light accent tint', /\.race-team-row\.active\{[^}]*background:#eef0ff/],
  // Tailwind collapses `overflow-x/y` into `overflow:hidden auto` (x=hidden,
  // y=auto): same behaviour, different text — assert the computed shape.
  ['stage is a scroll container', /\[data-player-theme\] \.game-stage\{[^}]*min-height:0[^}]*(overflow-y:auto|overflow:hidden auto)/],
  ['race track is height-bounded', /\[data-player-theme\] \.race-track\{[^}]*max-height:172px/],
  ['race turn question sized', /\[data-player-theme\] \.race-turn \.stage-question\{/],
  // #220: fullscreen keeps the light paper instead of the old night panel (#0b0e1a).
  ['fullscreen panel is light', /html\[data-fullscreen=("?)1\1\] \.modal\{[^}]*background:#f4f6fd/],
  ['fullscreen body clips (no page scroll)', /html\[data-fullscreen=("?)1\1\] body\{overflow:hidden\}/],
  ['treasure map pinned', /\[data-player-theme\] \.treasure-map\{[^}]*position:sticky/],
  // LAN honour roll: without these the podium collapses to three equal cards and the
  // winner's "higher step" (the whole point) is invisible (DECISIONS #107).
  ['LAN podium is a 3-column grid', /\.lan-podium\{[^}]*grid-template-columns:repeat\(3/],
  ['LAN winner block is the tallest', /is-rank-1 \.lan-podium-block\{[^}]*height:96px/],
  ['LAN winner block keeps its gold', /is-earned\.is-rank-1 \.lan-podium-block\{[^}]*linear-gradient/],
  // Treasure header: the world label and the "Bối cảnh & Nhiệm vụ" button must sit
  // on one row, pushed to opposite ends. Without `space-between` they stack and the
  // button loses its place at the right (DECISIONS #109).
  ['treasure header row splits left/right', /\.treasure-head-row\{[^}]*justify-content:space-between/],
  ['treasure header row spans the stage', /\.treasure-head-row\{[^}]*align-self:stretch/],
  // Settings tabs (#158, #159): the only cue that a tab is selected is its underline, and
  // it is keyed off the ARIA attribute the wiring sets — dropped, every tab looks equal.
  ['Settings tab underline follows aria-selected', /\.settings-tab\[aria-selected=("?)true\1\]\{[^}]*border-bottom-color/],
  // Five tabs share one row on a 1366px screen; if the label may wrap, the strip becomes
  // two ragged rows and the underline of a split tab lands under half a word.
  ['Settings tab label stays on one line', /\.settings-tab\{[^}]*white-space:nowrap/],
  // The strip's rule under it is a hand-written selector rather than a utility: it has to
  // recolour the border of the container the tabs sit on, and the app had no working dark
  // variant when #159 was written. (#160 has since wired `dark:` to [data-theme] — see the
  // two checks below, which are what actually guard that.)
  ['Settings tab strip rule has a dark colour', /html\[data-theme=("?)dark\1\] \.settings-tablist\{[^}]*border-bottom-color/],
  // G6 / #160: the `dark` variant must key off [data-theme], because applyTheme() sets that
  // attribute and the OS scheme is not what the teacher picked. Revert the @custom-variant
  // and every `dark:` class in the renderer silently stops firing again (measured: 149 of
  // 223 dark-themed elements fell below 4.5:1 contrast, 69 of them below 2:1).
  ['dark: utilities are keyed on [data-theme=dark]', /\.dark\\:[^{]+:where\(\[data-theme=("?)dark\1\]/],
  // The wizard's card is a component class, so the utility translation table in shell.css
  // never reached it: without this rule the wizard stays a white card in dark mode and the
  // `dark:text-[#f1f5f9]` markup inside it becomes white-on-white.
  // Both component-class rules below are matched with `[,{]` after the selector: the two blocks
  // are identical, so the minifier merges them into one selector list
  // (`[data-theme=dark] .form-panel,[data-theme=dark] .select{…}`) and a literal `\{` reads red.
  ['wizard form panel goes dark with the theme', /\[data-theme=("?)dark\1\] \.form-panel[,{][^}]*background:var\(--panel\)/],
  // #166: `.select` is a component class, so it fell through the utility table exactly like `.form-panel`
  // did — and its ink is what <option> inherits, because no stylesheet colours <option> and the popup
  // background is UA-painted from color-scheme. With `color-scheme: dark` that turned into dark ink on a
  // dark popup. components.css pins a colour on seven more select chains that live on pages the gate does
  // not sweep (editor, wizard art pickers, treasure/race/team rows, `.correct-select`), so the rule covers
  // the whole family in one block. These two lines only prove the block survived minification.
  ['the .select component class goes dark with the theme', /\[data-theme=("?)dark\1\] \.select[,{][^}]*background:var\(--panel\)/],
  ['the whole pinned-colour select family goes dark', /\[data-theme=("?)dark\1\] \.field select[,{][^}]*color:var\(--text\)/],
  // #161: a chrome icon is a <span data-icon> hook filled with an <svg>. Inline-level boxes
  // sit on the text baseline, so the hook has to be a flex box and its svg a block; dropped,
  // every icon in a button, chip or meta row rides a few pixels off the label next to it.
  // Tailwind reorders declarations, so match `display:inline-flex` anywhere in the block.
  ['chrome icon hooks are flex boxes', /span\[data-icon\]\{[^}]*display:inline-flex/],
  ['chrome icon svgs render as blocks', /span\[data-icon\] svg\{display:block\}/],
  // #164: the four batch-selection bars. These four assertions only prove the rules survived
  // minification — which of two equal-specificity `!important` rules wins is decided by source
  // order, and that is what tests/ui/ui-dark-theme-check.js measures on the live page.
  ['dark batch bar gets a surface of its own', /\[data-theme=("?)dark\1\] \[data-lesson-selection-bar\][^{]*\{[^}]*#2a324b/],
  ['the pick chip is no longer an opaque white plate', /\[data-theme=("?)dark\1\] \.bg-white\\\/\\\[90\\%\\\]\{background-color:#ffffff14/],
  ['bar label ink is mapped for dark', /\.text-\\\[\\#4c4680\\\][^{]*\{[^}]*color:var\(--text\)/],
  ['bar count and "Bỏ chọn" inks land in the muted list', /\.text-\\\[\\#5b5680\\\],[^{]*\\#6b6690\\\][^{]*\{[^}]*color:var\(--muted\)/],
  // #166: daisyUI pins `color-scheme: light` on `:where(:root)` (specificity 0), which is why
  // native checkboxes stayed light in dark mode. These two rules are what override it — this
  // file can only prove they survived minification; that the dark one actually wins on a live
  // page is measured by tests/ui/ui-dark-theme-check.js.
  ['light theme declares color-scheme on :root', /:root\{[^}]*color-scheme:light/],
  ['dark theme repaints native controls', /:root\[data-theme=("?)dark\1\]\{[^}]*color-scheme:dark/],
  // #182: the two-column "Giáo án" page. These prove the rules survived minification;
  // which column really stays put, and whether the frame keeps its height, is measured
  // on the live page by tests/ui/ui-lesson-chat-check.js.
  // #183: the chat column grew. #184 grew it again — `clamp(600px, 63%, 900px)` is the
  // current answer to "tăng khung chatbot thêm nữa": a floor so a narrow window never
  // squeezes it back, and a ceiling so the list column keeps readable room on a wide one.
  ['lesson page is a two-column grid', /\.lesson-two-col\{[^}]*grid-template-columns:clamp\(600px,63%,900px\) minmax\(0,1fr\)/],
  ['chat column sticks while the list scrolls', /\.lesson-chat-col\{[^}]*position:sticky/],
  // Bubbles and the composer are read by a teacher standing at a desk, not inspected in
  // devtools, so 13px is the floor here (the #181 typography census found the same).
  ['chat bubble ink is teacher-readable size', /\.lesson-chat-bubble\{[^}]*font-size:13px/],
  // #186: the "AI đã đọc X / Y ký tự" line sits under every answer, so it is the most
  // read sentence in the chat. 12px is the floor the #181 census set for helper text,
  // and a cut read is marked with weight — a new colour here would break the contrast
  // gates that both themes already pass.
  ['the reading score keeps the helper-text floor', /\.lesson-chat-reads\{[^}]*font-size:12px/],
  ['a trimmed read is bolded, not recoloured', /\.lesson-chat-reads\.is-cut\{[^}]*font-weight:700/],
  // #184: "Chọn giáo án" and "Tải giáo án mới" moved from a strip under the title into the
  // composer, so the row that decides what a turn reads is built as a wrapping flex row
  // there. The 96px typing box is the same request — a chat you can read a paragraph in.
  ['attach row lives in the composer as a wrapping row', /\.lesson-chat-attach\{[^}]*display:flex/],
  ['the typing box is a box, not a line', /\.lesson-chat-input\{[^}]*min-height:96px/],
  // The picker popover used to be free to grow under the title. Inside a frame with
  // `overflow:hidden` it has to be capped, or a long library list pushes the send button
  // out of the frame — the cap is what makes the transcript (not the frame) absorb it.
  ['an open picker is capped inside the composer', /\.lesson-chat-composer \.lesson-chat-pop\{[^}]*max-height:230px/],
  // The chat frame is a component class, so the hex translation table in shell.css never
  // reaches it (#165). Painting from --panel/--line/--shadow is what makes the dark theme
  // correct without a second rule.
  ['chat frame paints from theme tokens', /\.lesson-chat-frame\{[^}]*background:var\(--panel\)/],
  ['transcript scrolls inside the fixed frame', /\.lesson-chat-scroll\{[^}]*overflow-y:auto/],
  ['chat error bubble keeps a dark ink', /\[data-theme=("?)dark\1\] \.lesson-chat-bubble\.is-error\{[^}]*color:var\(--danger-ink\)/],
  // #184: a "Xem chi tiết" block on a list card. The UA marker has to go (a second
  // triangle next to a caret icon reads as a bug) and the caret has to turn with the
  // state, or the label says nothing about which way the block will go.
  ['the details marker is replaced by one caret', /\.lesson-card-more>summary\{[^}]*list-style:none/],
  ['the caret turns with the open state', /\.lesson-card-more\[open\] \.lesson-card-more-caret\{transform:rotate\(180deg\)/],
  // Below 1180px the frame would crush the list into an unreadable sliver, so the page
  // stacks and the frame stops being fixed — a `position:sticky` left over would pin a
  // 100vh column above the lessons. #184 raised the threshold with the wider column
  // (measured: 1181px still two columns, 1179px stacked).
  ['narrow screens stack the two columns', /@media \(max-width:1180px\)\{\.lesson-two-col\{grid-template-columns:minmax\(0,1fr\)\}\.lesson-chat-col\{position:static\}/],
  // Sprint 2 (Tier 1 Animations & Micro-interactions): answer celebrate, wizard pop, page fade
  ['answer-celebrate has flash and scale', /@keyframes answer-celebrate\{[^}]*filter:brightness/],
  ['wizard step completion pop keyframes', /@keyframes step-pop\{[^}]*scale\(\.82\)/],
  // #330: the page fade now starts at opacity 0 (0.88 was invisible at 0.18s);
  // the gate pins the new START value and the longer duration, not the old one.
  ['page transition fade-in keyframes', /@keyframes page-fade-in\{[^}]*opacity:0;transform:translateY\(10px\)/],
  // Sprint 3 (Visual Polish & Theme Consistency): scrollbars, shadows, dark surfaces
  ['app-wide scrollbar has transition', /::-webkit-scrollbar-thumb\{[^}]*transition:background/],
  ['layered elevation shadow tokens defined', /--shadow-md:0 4px 12px/],
  // #383 đổi giá trị tầng nền tối (#171b2e → #151a29) để bớt tím; check giữ câu hỏi
  // 'có bốn tầng surface trong theme tối', không ghim một mã màu cụ thể.
  // Minifier bỏ dấu nháy trong selector: `[data-theme=dark]`, không phải `[data-theme="dark"]`.
  ['dark mode surface layer tokens defined', /\[data-theme="?dark"?\]\{[^}]*--surface-1:#151a29/],
  ['cards and panels use elevation shadows', /\.game-card\{[^}]*box-shadow:var\(--shadow-md\)/],
  // Sprint 4 (Teacher UX & Progressive Disclosure): collapsible advanced options
  ['progressive disclosure summary marker hidden', /\.create-advanced-options summary\{[^}]*list-style:none/],
  // Sprint 5 (Micro-Interactions & Polish): button loading spinner keyframes
  ['button loading spinner keyframes defined', /@keyframes btn-spin\{[^}]*rotate\(360deg\)/],
  // Animation Tier 2 (Celebration & Transitions): question slide-in keyframes
  ['question slide-in keyframes defined', /@keyframes question-slide-in\{[^}]*translate(X)?\(20px\)/],
  // #209 task 7: "Giải thích" là một cái nút + một hộp lời giải trên màn chơi. Nếu
  // Tailwind bỏ các rule này thì nút vẫn mở được modal nhưng modal nằm trần trên nền
  // sáng của `#modalRoot` — đúng lỗi "hòn đảo sáng" đã hai lần sửa (#160, #202).
  // #220: the pill is white paper with accent-ink text; the dark #232a45 pill is gone.
  ['the explanation button keeps its opaque light pill', /\.answer-explain-btn\{[^}]*background:#fff/],
  ['the explanation box covers the play surface', /\.answer-explain-backdrop\{[^}]*position:fixed/],
  ['the explanation box sits above the stage popup', /\.answer-explain-backdrop\{[^}]*z-index:110/],
  ['the explanation dialog is dark', /\.answer-explain-dialog\{[^}]*linear-gradient/],
  ['the explanation text is sized for the room', /\.answer-explain-text\{[^}]*line-height:1\.6/]
];

let failed = 0;
for (const [name, re] of expectations) {
  const ok = re.test(css);
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
}
console.log(`\n${expectations.length - failed}/${expectations.length} compiled-CSS checks passed`);
process.exit(failed ? 1 : 0);
