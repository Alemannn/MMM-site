#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""МММ PWA · универсальная оптимизация фото проектов.

• берёт ЛЮБЫЕ растровые файлы из images/projects (все форматы, которые умеет
  установленный Pillow: jpg/jpeg/jfif/png/webp/avif/heic/tif/bmp/gif/…);
• учитывает EXIF-поворот, CMYK, 16-бит, прозрачность, анимацию (первый кадр);
• режет на ширины 400/800/1600 БЕЗ увеличения мелких фото;
• пишет в images/projects/opt/ безопасные имена (латиница, без пробелов);
• печатает готовые <img srcset sizes width height alt> и массив warm() для pwa.js;
• исходники не изменяет, повторный запуск безопасен, результат самопроверяется.

Установка:   python -m pip install pillow
Опционально: python -m pip install pillow-heif pillow-avif-plugin
Запуск:      python tools/optimize_images.py          (ИЗ КОРНЯ проекта)
Опции:       --widths 400,800,1600 --quality 80 --crop 16:10 --avif --force --clean
             --src images/projects --out images/projects/opt --make-alts
"""
import argparse, json, os, re, sys

try:
    from PIL import Image, ImageOps
except ImportError:
    sys.exit('Не установлен Pillow. Выполните:  python -m pip install pillow')

# необязательные кодеки: HEIC (iPhone) и AVIF
try:
    from pillow_heif import register_heif_opener
    register_heif_opener()
except Exception:
    pass
try:
    import pillow_avif  # noqa: F401  (регистрируется при импорте)
except Exception:
    pass

Image.init()
Image.MAX_IMAGE_PIXELS = 300_000_000          # панорамы не падают, но лимит есть

TRANSLIT = {'а':'a','б':'b','в':'v','г':'g','д':'d','е':'e','ё':'e','ж':'zh','з':'z',
            'и':'i','й':'y','к':'k','л':'l','м':'m','н':'n','о':'o','п':'p','р':'r',
            'с':'s','т':'t','у':'u','ф':'f','х':'h','ц':'ts','ч':'ch','ш':'sh',
            'щ':'sch','ъ':'','ы':'y','ь':'','э':'e','ю':'yu','я':'ya'}
SKIP_EXT = {'.ico', '.icns', '.cur'}
SIZE_RE = re.compile(r'[-_](\d{2,5})$')


def readable_exts():
    return {e.lower() for e, fmt in Image.registered_extensions().items()
            if fmt in Image.OPEN} - SKIP_EXT


def slug(s):
    s = ''.join(TRANSLIT.get(ch, ch) for ch in s.lower())
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-') or 'photo'


def strip_size(stem, src_width, widths):
    """gallery-1600 -> gallery, но IMG_1234 (при ширине 4032) остаётся img-1234."""
    m = SIZE_RE.search(stem)
    if m and (int(m.group(1)) in widths or int(m.group(1)) == src_width):
        return stem[:m.start()]
    return stem


def suffix_w(name):
    m = re.search(r'-(\d{2,5})\.webp$', name, re.I)
    return int(m.group(1)) if m else 0


def parse_ratio(v):
    if not v:
        return None
    m = re.fullmatch(r'\s*(\d+(?:\.\d+)?)\s*[:/x]\s*(\d+(?:\.\d+)?)\s*', v)
    if not m or float(m.group(2)) == 0:
        sys.exit('--crop ожидает вид 16:10 (или 3:2, 4/3)')
    return float(m.group(1)) / float(m.group(2))


def load(path):
    im = Image.open(path)
    if getattr(im, 'is_animated', False):
        im.seek(0)                              # первый кадр анимации
    im = ImageOps.exif_transpose(im)            # поворот из EXIF
    if im.mode in ('RGBA', 'LA') or (im.mode == 'P' and 'transparency' in im.info):
        im = im.convert('RGBA')                 # сохраняем альфу (WebP её умеет)
    else:
        try:
            im = im.convert('RGB')
        except Exception:
            im = im.convert('L').convert('RGB')
    return im


def make_variant(im, w, ratio, resample):
    if ratio:
        h = max(1, round(w / ratio))
        return ImageOps.fit(im, (w, h), method=resample, centering=(0.5, 0.5))
    h = max(1, round(im.height * w / im.width))
    return im.resize((w, h), resample)


def main():
    ap = argparse.ArgumentParser(description='МММ PWA · оптимизация фото проектов')
    ap.add_argument('--src', default='images/projects')
    ap.add_argument('--out', default=None)
    ap.add_argument('--widths', default='400,800,1600')
    ap.add_argument('--quality', type=int, default=80)
    ap.add_argument('--crop', default=None, help='центральный кроп, напр. 16:10')
    ap.add_argument('--sizes', default='(min-width:1400px) 430px, (min-width:700px) 45vw, 100vw')
    ap.add_argument('--avif', action='store_true', help='дополнительно писать AVIF')
    ap.add_argument('--force', action='store_true', help='перекодировать даже существующие')
    ap.add_argument('--clean', action='store_true', help='удалить устаревшие файлы в out')
    ap.add_argument('--make-alts', action='store_true', help='создать шаблон alts.json и выйти')
    a = ap.parse_args()

    src = a.src.replace('\\', '/').rstrip('/')
    out = (a.out or src + '/opt').replace('\\', '/').rstrip('/')
    if os.path.abspath(out) == os.path.abspath(src):
        sys.exit('--out не может совпадать с --src (иначе выходы станут источниками)')
    if not os.path.isdir(src):
        sys.exit('Папка "' + src + '" не найдена.\n'
                 'Запустите скрипт ИЗ КОРНЯ проекта (где indexV7.html):  python tools/optimize_images.py')

    widths = sorted({int(x) for x in re.split(r'[,\s]+', a.widths.strip()) if x})
    if not widths or min(widths) < 16:
        sys.exit('--widths: укажите ширины ≥16, например 400,800,1600')
    ratio = parse_ratio(a.crop)
    resample = getattr(Image, 'Resampling', Image).LANCZOS
    exts = readable_exts()

    names = sorted(f for f in os.listdir(src) if os.path.isfile(os.path.join(src, f)))
    cand = [f for f in names if os.path.splitext(f)[1].lower() in exts]
    if not cand:
        sys.exit('В "' + src + '" нет изображений. Поддерживаются: ' + ', '.join(sorted(exts)))

    # отделяем источники от файлов, сгенерированных прошлой версией скрипта
    groups = {}
    for f in cand:
        groups.setdefault(SIZE_RE.sub('', os.path.splitext(f)[0]).lower(), []).append(f)
    sources, legacy = [], []
    for f in cand:
        peers = [x for x in groups[SIZE_RE.sub('', os.path.splitext(f)[0]).lower()] if x != f]
        w = suffix_w(f)
        if w and w in widths and any((not suffix_w(x)) or suffix_w(x) > w for x in peers):
            legacy.append(f)
        else:
            sources.append(f)
    if legacy:
        print('Пропущены файлы прошлой генерации (можно удалить): ' + ', '.join(legacy))

    alts = {}
    for p in (os.path.join(src, 'alts.json'), 'alts.json'):
        if os.path.isfile(p):
            try:
                with open(p, encoding='utf-8') as fh:
                    alts.update(json.load(fh))
            except Exception as e:
                print('!! alts.json не прочитан:', e)
            break

    if a.make_alts:
        path = os.path.join(src, 'alts.json')
        tpl = {}
        for f in sources:
            im = load(os.path.join(src, f))
            tpl[slug(strip_size(os.path.splitext(f)[0], im.width, widths))] = ''
            im.close()
        with open(path, 'w', encoding='utf-8') as fh:
            json.dump(tpl, fh, ensure_ascii=False, indent=2)
        print('Создан шаблон ' + path + ' — заполните описания и запустите скрипт снова.')
        return

    os.makedirs(out, exist_ok=True)
    used, keep, report, need_alt = set(), set(), [], []
    made = reused = 0

    for f in sources:
        path = os.path.join(src, f)
        try:
            im = load(path)
        except Exception as e:
            print('!! пропуск ' + f + ' — ' + str(e))
            continue
        stem = os.path.splitext(f)[0]
        base = slug(strip_size(stem, im.width, widths))
        n = 2
        while base in used:
            base = slug(strip_size(stem, im.width, widths)) + '-' + str(n)
            n += 1
        used.add(base)

        alt = alts.get(f) or alts.get(stem) or alts.get(base) or ''
        if not alt:
            need_alt.append(f)
            alt = 'Фото объекта ' + base.replace('-', ' ') + ' — замените описание'

        print('')
        print(f + '  (' + str(im.width) + 'x' + str(im.height) + ', '
              + str(os.path.getsize(path) // 1024) + ' КБ) -> ' + base)

        got = []
        for w in widths:
            if w > im.width:
                print('  -- ' + str(w) + 'px пропущено (исходник уже, увеличение не делаем)')
                continue
            for fmt, ext in (('WEBP', '.webp'), ('AVIF', '.avif')) if a.avif else (('WEBP', '.webp'),):
                rel = out + '/' + base + '-' + str(w) + ext
                dst = os.path.join(out, base + '-' + str(w) + ext)
                fresh = (os.path.isfile(dst) and not a.force
                         and os.path.getmtime(dst) >= os.path.getmtime(path))
                if fresh:
                    with Image.open(dst) as chk:
                        size = chk.size
                    reused += 1
                    mark = '='
                else:
                    v = make_variant(im, w, ratio, resample)
                    try:
                        v.save(dst, fmt, quality=a.quality, method=6)
                    except Exception as e:
                        print('  !! ' + fmt + ' недоступен (' + str(e) + ') — пропуск')
                        continue
                    size = v.size
                    with Image.open(dst) as chk:               # самопроверка
                        if chk.size != size or chk.format != fmt:
                            print('  !! проверка не пройдена: ' + rel)
                    made += 1
                    mark = 'OK'
                keep.add(os.path.basename(dst))
                kb = os.path.getsize(dst) // 1024
                print('  -> ' + os.path.basename(dst) + '  ' + str(size[0]) + 'x' + str(size[1])
                      + '  ' + str(kb) + ' КБ  [' + mark + ']')
                if fmt == 'WEBP':
                    got.append((w, rel, size[0], size[1]))
                else:
                    got_avif = locals().setdefault('_avif', {})
                    got_avif.setdefault(base, []).append((w, rel))
        im.close()
        if not got:
            print('  !! ни один вариант не создан')
            continue

        got.sort()
        pick = next((g for g in got if g[0] == 800), got[-1])
        srcset = ', '.join(g[1] + ' ' + str(g[0]) + 'w' for g in got)
        alt_html = alt.replace('"', '&quot;')
        img = ('<img src="' + pick[1] + '" srcset="' + srcset + '" sizes="' + a.sizes
               + '" alt="' + alt_html + '" width="' + str(pick[2]) + '" height="' + str(pick[3])
               + '" loading="lazy" decoding="async">')
        avif_list = locals().get('_avif', {}).get(base, [])
        if avif_list:
            avif_set = ', '.join(p + ' ' + str(w) + 'w' for w, p in sorted(avif_list))
            img = ('<picture>\n  <source type="image/avif" srcset="' + avif_set + '" sizes="' + a.sizes + '">\n'
                   + '  <source type="image/webp" srcset="' + srcset + '" sizes="' + a.sizes + '">\n'
                   + '  ' + img + '\n</picture>')
        print('  ' + img.replace('\n', '\n  '))
        report.append({'slug': base, 'source': f, 'alt': alt,
                       'html': img, 'variants': [{'w': g[0], 'file': g[1], 'h': g[3]} for g in got]})

    if a.clean:
        for f in os.listdir(out):
            if f.lower().endswith(('.webp', '.avif')) and f not in keep:
                os.remove(os.path.join(out, f))
                print('удалён устаревший ' + f)

    with open(os.path.join(out, 'variants.json'), 'w', encoding='utf-8') as fh:
        json.dump({'sizes': a.sizes, 'items': report}, fh, ensure_ascii=False, indent=2)

    print('')
    print('Готово: создано ' + str(made) + ', переиспользовано ' + str(reused)
          + ', объектов ' + str(len(report)) + '. Исходники не тронуты.')
    print('Отчёт: ' + out + '/variants.json')

    warm = [g['file'] for it in report for g in it['variants']]
    print('')
    print('/* pwa.js · замените массив files в функции warm() */')
    print('const files = [')
    print("  'images/skyscraper.png',")
    for p in warm:
        print("  '" + p + "',")
    print('];')

    if need_alt:
        print('')
        print('!! Нет alt-описаний для: ' + ', '.join(need_alt))
        print('   Запустите  python tools/optimize_images.py --make-alts , заполните '
              + src + '/alts.json и повторите — теги получат корректные alt.')
    print('')
    print('Дальше: 1) вставьте теги в indexV7.html  2) обновите warm() в pwa.js  '
          '3) поднимите VERSION в sw.js  4) перезагрузите страницу дважды.')


if __name__ == '__main__':
    main()