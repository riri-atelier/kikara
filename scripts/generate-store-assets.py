from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "store" / "assets"
OUT.mkdir(parents=True, exist_ok=True)

ICON_PATH = ROOT / "src" / "icons" / "icon128.png"
FONT_BOLD = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
FONT_MED = "/usr/share/fonts/opentype/noto/NotoSansCJK-Medium.ttc"


def find_jp_index(ttc_path: str) -> int:
    for idx in range(6):
        try:
            f = ImageFont.truetype(ttc_path, 24, index=idx)
            name = " ".join(str(x) for x in f.getname())
            if "JP" in name:
                return idx
        except Exception:
            break
    return 0


JP_BOLD_IDX = find_jp_index(FONT_BOLD)
JP_MED_IDX = find_jp_index(FONT_MED)


def font_bold(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_BOLD, size, index=JP_BOLD_IDX)


def font_med(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_MED, size, index=JP_MED_IDX)


def draw_shadow_card(img: Image.Image, box, radius: int, fill="#FFFFFF", outline="#CBD5E1", width=2):
    x0, y0, x1, y1 = box
    draw = ImageDraw.Draw(img, "RGBA")
    for offset, alpha in [(18, 12), (10, 18), (4, 22)]:
        draw.rounded_rectangle(
            [x0, y0 + offset, x1, y1 + offset],
            radius=radius,
            fill=(15, 23, 42, alpha),
        )
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def draw_toggle(draw: ImageDraw.ImageDraw, x: int, y: int, on: bool, scale: int = 2):
    w, h = 42 * scale, 24 * scale
    bg = "#0D9488" if on else "#CBD5E1"
    draw.rounded_rectangle([x, y, x + w, y + h], radius=h // 2, fill=bg)
    pad = 3 * scale
    d = h - pad * 2
    cx = (x + w - pad - d) if on else (x + pad)
    draw.ellipse([cx, y + pad, cx + d, y + pad + d], fill="#FFFFFF")


def make_canvas(w: int, h: int, bg_top=(240, 253, 250), bg_bot=(241, 245, 249)) -> Image.Image:
    W, H = w * 2, h * 2
    img = Image.new("RGB", (W, H), bg_top)
    draw = ImageDraw.Draw(img)
    for y in range(H):
        t = y / max(H - 1, 1)
        r = int(bg_top[0] + (bg_bot[0] - bg_top[0]) * t)
        g = int(bg_top[1] + (bg_bot[1] - bg_top[1]) * t)
        b = int(bg_top[2] + (bg_bot[2] - bg_top[2]) * t)
        draw.line([(0, y), (W, y)], fill=(r, g, b))
    draw.rectangle([0, 0, W, 12], fill="#0D9488")
    return img


def paste_icon(img: Image.Image, x: int, y: int, size: int):
    icon = Image.open(ICON_PATH).convert("RGBA").resize((size, size), Image.Resampling.LANCZOS)
    img.paste(icon, (x, y), icon)


def draw_left_column(img: Image.Image, headline_lines, sub_lines):
    draw = ImageDraw.Draw(img)
    # ブランド行（左カラム全体を上下バランスよく中央寄りに配置）
    paste_icon(img, 120, 320, 112)
    draw.text((258, 336), "Kikara", font=font_bold(60), fill="#0F172A")
    draw.rounded_rectangle([466, 350, 604, 400], radius=25, fill="#CCFBF1")
    draw.text((492, 358), "v1.0", font=font_bold(28), fill="#0F766E")

    # 見出し（2行でスッキリ）
    y = 516
    for line in headline_lines:
        draw.text((120, y), line, font=font_bold(74), fill="#0F172A")
        y += 104

    # 補足
    y += 42
    for line in sub_lines:
        draw.text((120, y), line, font=font_med(36), fill="#475569")
        y += 62


def build_screenshot_1():
    img = make_canvas(1280, 800)
    draw_left_column(
        img,
        ["編集中に気づく、", "送信前のポカヨケ。"],
        [
            "問題がなければ何も表示しません。",
            "曜日ズレや不適切語があるときだけ、",
            "送信ボタンの横に自動でそっと知らせます。",
            "送信クリック自体は邪魔しません。",
        ],
    )

    # 右：純粋なメール作成画面モック（余計な注釈帯は一切入れない）
    card = (1110, 180, 2440, 1410)
    draw_shadow_card(img, card, radius=32, fill="#FFFFFF", outline="#CBD5E1", width=3)
    draw = ImageDraw.Draw(img)

    # タイトルバー
    draw.rounded_rectangle([1110, 180, 2440, 290], radius=32, fill="#F1F5F9")
    draw.rectangle([1110, 250, 2440, 290], fill="#F1F5F9")
    draw.text((1160, 212), "新しいメッセージ", font=font_bold(34), fill="#0F172A")

    # 宛先・件名
    draw.text((1160, 330), "To   tanaka@example.co.jp", font=font_med(30), fill="#475569")
    draw.line([(1160, 395), (2390, 395)], fill="#E2E8F0", width=2)
    draw.text((1160, 425), "件名  次回お打ち合わせ日程のご連絡", font=font_bold(32), fill="#0F172A")
    draw.line([(1160, 490), (2390, 490)], fill="#E2E8F0", width=2)

    # 本文
    body_y = 555
    for text in ["田中様", "", "お世話になっております。", "次回のお打ち合わせですが、"]:
        draw.text((1160, body_y), text, font=font_med(34), fill="#0F172A")
        body_y += 60

    date_str = "2026年12月28日（日）"
    df = font_bold(34)
    dbb = draw.textbbox((0, 0), date_str, font=df)
    dw = dbb[2] - dbb[0]
    draw.rounded_rectangle([1152, body_y - 6, 1160 + dw + 10, body_y + 52], radius=10, fill="#FFE4E6")
    draw.text((1160, body_y), date_str, font=df, fill="#BE123C")
    draw.text((1160 + dw + 20, body_y), "14:00よりお願いいたします。", font=font_med(34), fill="#0F172A")
    body_y += 78
    draw.text((1160, body_y), "どうぞよろしくお願いいたします。", font=font_med(34), fill="#0F172A")

    # 下部ツールバー
    draw.line([(1150, 1200), (2400, 1200)], fill="#E2E8F0", width=2)
    draw.rounded_rectangle([1160, 1245, 1365, 1345], radius=50, fill="#0B57D0")
    draw.text((1224, 1272), "送信", font=font_bold(36), fill="#FFFFFF")

    # Kikara ライブバッジ（実物サイズ感に合わせてピタッと幅調整）
    badge_text = "! 2026年12月28日(日) → 12月28日（月）"
    bf = font_bold(32)
    bb = draw.textbbox((0, 0), badge_text, font=bf)
    bw = (bb[2] - bb[0]) + 72
    draw.rounded_rectangle(
        [1395, 1255, 1395 + bw, 1335],
        radius=40,
        fill="#FFF1F2",
        outline="#FDA4AF",
        width=4,
    )
    draw.text((1431, 1274), badge_text, font=bf, fill="#BE123C")

    out = img.resize((1280, 800), Image.Resampling.LANCZOS).convert("RGB")
    out.save(OUT / "screenshot-1-hero.png", "PNG", optimize=True)


def build_screenshot_2():
    img = make_canvas(1280, 800)
    draw_left_column(
        img,
        ["クリックで詳細と", "正しい候補を確認。"],
        [
            "・日付と曜日のズレ（西暦・和暦・英語対応）",
            "・2月30日など、ありえない日付",
            "・不適切語や指定NGワードもローカル検知",
        ],
    )

    card = (1130, 175, 2420, 1415)
    draw_shadow_card(img, card, radius=32, fill="#F8FAFC", outline="#FECDD3", width=3)
    draw = ImageDraw.Draw(img)

    draw.rounded_rectangle([1130, 175, 2420, 355], radius=32, fill="#BE123C")
    draw.rectangle([1130, 290, 2420, 355], fill="#BE123C")
    draw.rounded_rectangle([1180, 225, 1264, 309], radius=22, fill="#D43B5C")
    draw.text((1210, 236), "!", font=font_bold(52), fill="#FFFFFF")
    draw.text((1296, 218), "確認したい点が見つかりました（2件）", font=font_bold(40), fill="#FFFFFF")
    draw.text(
        (1296, 282),
        "メール本文をご確認のうえ、必要なら修正してください。",
        font=font_med(28),
        fill="#FFE4E6",
    )

    c1 = (1180, 405, 2370, 770)
    draw.rounded_rectangle(c1, radius=24, fill="#FFFFFF", outline="#E2E8F0", width=3)
    draw.rounded_rectangle([1180, 405, 1198, 770], radius=6, fill="#E11D48")
    draw.rounded_rectangle([1230, 442, 1388, 496], radius=27, fill="#FFE4E6")
    draw.text((1254, 452), "曜日ズレ", font=font_bold(26), fill="#BE123C")
    draw.text((1412, 448), "日付と曜日が一致していません", font=font_bold(34), fill="#0F172A")
    draw.text(
        (1230, 526),
        "「2026年12月28日（日）」と記載されていますが、",
        font=font_med(30),
        fill="#334155",
    )
    draw.text(
        (1230, 574),
        "2026年12月28日は「月曜日」です。",
        font=font_med(30),
        fill="#334155",
    )
    draw.rounded_rectangle(
        [1230, 646, 1730, 720],
        radius=16,
        fill="#ECFDF5",
        outline="#A7F3D0",
        width=3,
    )
    draw.text((1258, 664), "正しい候補: 12月28日（月）", font=font_bold(30), fill="#065F46")

    c2 = (1180, 815, 2370, 1135)
    draw.rounded_rectangle(c2, radius=24, fill="#FFFFFF", outline="#E2E8F0", width=3)
    draw.rounded_rectangle([1180, 815, 1198, 1135], radius=6, fill="#E11D48")
    draw.rounded_rectangle([1230, 852, 1468, 906], radius=27, fill="#FFE4E6")
    draw.text((1254, 862), "ありえない日付", font=font_bold(26), fill="#BE123C")
    draw.text((1492, 858), "ありえない日付が記載されています", font=font_bold(34), fill="#0F172A")
    draw.text(
        (1230, 942),
        "「2027年2月30日」は実在しない日付です",
        font=font_med(30),
        fill="#334155",
    )
    draw.text(
        (1230, 994),
        "（2027年2月は28日までです）。",
        font=font_med(30),
        fill="#334155",
    )

    draw.line([(1130, 1235), (2420, 1235)], fill="#E2E8F0", width=2)
    draw.rounded_rectangle([2120, 1272, 2370, 1368], radius=20, fill="#0F172A")
    draw.text((2192, 1298), "閉じる", font=font_bold(34), fill="#FFFFFF")

    out = img.resize((1280, 800), Image.Resampling.LANCZOS).convert("RGB")
    out.save(OUT / "screenshot-2-detail.png", "PNG", optimize=True)


def build_screenshot_3():
    img = make_canvas(1280, 800)
    draw_left_column(
        img,
        ["入れた瞬間から使える", "シンプル設計。"],
        [
            "初期設定で有効なのは3項目だけ。",
            "必要に応じて本文・件名や添付ファイルの",
            "NGワードを追加できます。",
            "外部送信・トラッキングは一切ありません。",
        ],
    )

    card = (1280, 130, 2300, 1460)
    draw_shadow_card(img, card, radius=32, fill="#F1F5F9", outline="#CBD5E1", width=3)
    draw = ImageDraw.Draw(img)

    draw.rounded_rectangle([1280, 130, 2300, 275], radius=32, fill="#FFFFFF")
    draw.rectangle([1280, 220, 2300, 275], fill="#FFFFFF")
    draw.rectangle([1280, 272, 2300, 280], fill="#0D9488")
    paste_icon(img, 1325, 162, 82)
    draw.text((1430, 174), "Kikara", font=font_bold(46), fill="#0F172A")
    draw.rounded_rectangle([1595, 184, 1705, 230], radius=22, fill="#CCFBF1")
    draw.text((1618, 191), "v1.0", font=font_bold(26), fill="#0F766E")
    draw_toggle(draw, 2160, 178, True, scale=2)

    c1 = (1320, 320, 2260, 690)
    draw.rounded_rectangle(c1, radius=24, fill="#FFFFFF", outline="#CBD5E1", width=2)
    draw.text((1365, 355), "1. 日付のチェック", font=font_bold(32), fill="#0F766E")

    rows1 = [
        ("日付と曜日のズレ", "12月28日（日）→ 実際は月曜日", True),
        ("ありえない日付", "2月30日、4月31日、非うるう年の2月29日", True),
    ]
    ry = 430
    for title, desc, on in rows1:
        draw.text((1365, ry), title, font=font_bold(34), fill="#0F172A")
        draw.text((1365, ry + 48), desc, font=font_med(26), fill="#475569")
        draw_toggle(draw, 2130, ry + 16, on, scale=2)
        ry += 126

    c2 = (1320, 730, 2260, 1410)
    draw.rounded_rectangle(c2, radius=24, fill="#FFFFFF", outline="#CBD5E1", width=2)
    draw.text((1365, 765), "2. NGワードのチェック", font=font_bold(32), fill="#0F766E")

    rows2 = [
        ("不適切・センシティブな表現", "誤変換・ハラスメント防止（内蔵辞書で判定）", True),
        ("本文・件名のNGワード", "自分で登録した語句を検知（引用除外）", False),
        ("添付ファイル名のNGワード", "自分で登録した語句や一時ファイルを検知", False),
    ]
    ry = 845
    for idx, (title, desc, on) in enumerate(rows2):
        if idx > 0:
            draw.line([(1365, ry - 26), (2215, ry - 26)], fill="#E2E8F0", width=2)
        draw.text((1365, ry), title, font=font_bold(34), fill="#0F172A")
        draw.text((1365, ry + 48), desc, font=font_med(25), fill="#475569")
        draw_toggle(draw, 2130, ry + 16, on, scale=2)
        ry += 188

    out = img.resize((1280, 800), Image.Resampling.LANCZOS).convert("RGB")
    out.save(OUT / "screenshot-3-settings.png", "PNG", optimize=True)


def draw_centered_text(draw: ImageDraw.ImageDraw, canvas_w: int, y: int, text: str, f, fill):
    bb = draw.textbbox((0, 0), text, font=f)
    tw = bb[2] - bb[0]
    draw.text(((canvas_w - tw) // 2, y), text, font=f, fill=fill)


def build_promo_small():
    img = make_canvas(440, 280, bg_top=(240, 253, 250), bg_bot=(204, 251, 241))
    W = img.size[0]
    draw = ImageDraw.Draw(img)
    paste_icon(img, (W - 170) // 2, 82, 170)
    draw_centered_text(draw, W, 280, "Kikara", font_bold(76), "#0F172A")
    draw_centered_text(draw, W, 390, "編集中に気づく、送信前のポカヨケ", font_bold(32), "#0F766E")
    draw_centered_text(draw, W, 444, "曜日ズレ・ありえない日付・不適切語を通知", font_med(26), "#334155")

    out = img.resize((440, 280), Image.Resampling.LANCZOS).convert("RGB")
    out.save(OUT / "promo-small-440x280.png", "PNG", optimize=True)


if __name__ == "__main__":
    build_screenshot_1()
    build_screenshot_2()
    build_screenshot_3()
    build_promo_small()
    print("Regenerated store assets in:", OUT)
