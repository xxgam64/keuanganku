# GamMenkeu design direction

Reading this as: personal finance app for its owner, in a printed annual report
language, dial ENERGY 2 / RHYTHM 2 / MOTION 2.

Idea: the laporan keuangan tahunan becomes the working buku kas. Saldo is the
giant figure, transaksi are banded ledger rows, surplus or defisit is a stamp.

## Skill roles

- antislop (during): filter. No gradients, no glass, no pill everything, no
  fabricated numbers, empty states honest, every control works.
- taste-skill: direction editorial-report, seed 531243648. Two redraws with
  reasons: palette signal-red-only fights masuk and keluar semantics, so red
  stays for pengeluaran and green carries pemasukan. Source Serif body fights
  app legibility, so Plus Jakarta Sans (the original brand face) carries UI.
  Young Serif display kept. No photographs: this is a working app, its own
  interface is the picture.
- awesome-design-md: Mercury as direction source for proportions only. Night
  rail framing a light canvas, one saturated action colour, tonal separation
  instead of shadows, hierarchy by size. No Mercury colours, name, or assets.
- hallmark: Stat-Led workbench macrostructure, N3 side-rail nav, custom
  rupiah paper theme, modern-minimal editorial genre.
- ui-ux-pro-max: density 7, stagger motion, pre-delivery checklist. Its
  glassmorphism style and Caveat type were rejected, conflict with antislop
  and taste house rules. Trust green and checklist kept.
- caveman: report voice. Terse, facts kept.

## Decisions, one line each

- Colour: owner palette from Color Hunt, #713B4B rail and ink, #A65F70
  accent, #DDAEAD soft tone, #F7EEE5 paper. Deep rose only where money
  leaves, amber only for warnings. Owner direction sets the palette,
  recorded here.
- Layout: side rail plus stat board because the saldo is the one figure the
  owner checks first.
- Typography: Young Serif for figures and headings, Plus Jakarta Sans for UI,
  because print authority plus Indonesian app legibility.
- Radius: square 4px everywhere because printed report, not soft fintech.
- Motion: rise stagger, count-up saldo, ticker of real totals, stamp pop,
  saldo tile tilt with floating Rp symbols, headline words jump on hover,
  bars grow, rows slide, palette confetti on save, cursor trail, scroll
  progress, giant footer wordmark. Lively, every move tied to an action or
  a figure. All of it stops under prefers-reduced-motion.
- Cards: flat colour tiles and banded rows, no shadows at rest, because
  separation by tone reads as print.

## Preserved from the original

Six screens (Ringkasan, Buku Kas, Histori, Portofolio, Rencana, Tanya GAM),
real categories, 50/30/20 mapping, risk profile allocations, follow
@ggammu__ gate, localStorage keys (gammenkeu_tx, gammenkeu_inv, gammenkeu_rec,
gammenkeu_theme, gammenkeu_premium_unlocked). The consultant menu is now
Tanya GAM: answers computed in the browser from the user's own records
(saldo, kategori, 50/30/20, perbandingan bulan, tagihan, portofolio,
dana darurat, kemampuan beli), no server needed.

Firebase login restored: email and password sign in, register, guest mode,
logout, and Firestore sync on the original schema
(artifacts/keuanganku-pribadi/users/{uid}/transaksi, investasi, rencana,
profile), with rencana fields written in both old and new names.
Excel export restored 2026-12-14 at the owner's request, the last missing
original feature. Ekspor Excel sits beside Ekspor CSV and Cetak laporan in
the topbar and writes a real .xlsx for the active period (Ringkasan,
Transaksi, Kategori sheets, amounts and dates as real Excel values, file
named GamMenkeu-YYYY-MM.xlsx). The workbook is written as OOXML in the
browser with no CDN library, so it works offline in this single file.
Button, sheet names, headers, category names, and toasts follow the
selected language in all six languages. An empty period makes no file and
says so. PDF export stays replaced by the A4 print report. OCR struk runs
through Tesseract.js.

## Audit 2026-12-13, all skills

Checked with antislop family, taste-skill, hallmark, awesome-design-md,
ui-ux-pro-max, caveman reporting. Zero em dashes, zero gradients, zero glass,
no fabricated data, headings in order, all inputs labelled, contrast AA or
better on every text pair, zero horizontal overflow at 320 to 1440px, zero
page errors. Six languages (id, en, ko, zh, ja, ms) across interface, report
picker and template, and Tanya GAM core answers. Smart OCR scores amounts by
context and never autofills notes. Professional A4 print report. Mobile
topbar is a two-column grid. Login and Firestore sync on original schema.
