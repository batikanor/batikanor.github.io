"""Check the actual homepage export before uploading it. See the project README."""
from pathlib import Path
from urllib.parse import unquote, urlsplit
import argparse
import shutil

from playwright.sync_api import sync_playwright


# CSS pixels. Include browser controls and common display scaling on Full HD.
SIZES = [(1920, 1080), (1920, 969), (1920, 900), (1536, 864), (1366, 768), (1280, 720)]
ORIGIN = "http://127.0.0.1"
MEASURE = """() => {
  const screen = document.querySelector('#intro-screen');
  const errors = [];
  if (screen.scrollHeight > screen.clientHeight || screen.scrollWidth > screen.clientWidth ||
      screen.scrollTop || screen.scrollLeft || document.documentElement.scrollHeight > innerHeight) {
    errors.push('scroll area ' + screen.scrollHeight + 'px vs ' + screen.clientHeight + 'px available');
  }
  const top = screen.getBoundingClientRect().top;
  const frame = screen.querySelector('.intro-frame').getBoundingClientRect();
  const boxes = {};
  for (const [selector, count] of [
    ['#intro-name', 1], ['.pf-top', 1], ['.pf-role a', 1], ['.pf-numbers a', 3], ['.claim-row strong', 3], ['.intro-sector-list', 1],
    ['.award-prints > *', 7], ['.award-prints time', 7], ['.award-city', 7],
    ['.award-face', 7], ['.award-guest', 1], ['#intro-project-fan', 1],
    ['.intro-project-detail', 1], ['#intro-achievements-map', 1], ['.intro-degrees a', 2],
    ['.intro-degrees', 1], ['.intro-degrees img', 2], ['.intro-footer-links a', 3],
    ['#intro-enter', 1], ['#intro-live-projects', 1], ['.orbit-label text', 2], ['.orbit-dot', 2]
  ]) {
    const els = [...screen.querySelectorAll(selector)].filter(el => el.getClientRects().length);
    if (els.length !== count) errors.push(selector + ' visible count ' + els.length);
    els.forEach((el, i) => {
      const r = el.getBoundingClientRect(), style = getComputedStyle(el);
      const key = selector + ':' + i;
      boxes[key] = [r.left, r.top, r.right, r.bottom];
      if (el.matches('.intro-degrees img') && (!el.complete || !el.naturalWidth))
        errors.push(key + ' missing university logo');
      if (el.matches('.intro-degrees')) {
        const contacts = screen.querySelector('.intro-footer-links').getBoundingClientRect();
        const [bsc, msc] = [...el.querySelectorAll('a')].map(link => link.getBoundingClientRect());
        if (r.left < frame.left || r.left - frame.left > 24 || r.bottom > frame.bottom ||
            frame.bottom - r.bottom > 26 || r.right + 8 > contacts.left ||
            bsc.right > msc.left || Math.abs(bsc.top - msc.top) > 1)
          errors.push(key + ' expected paired degree links at the bottom left');
        if (Math.abs((contacts.left + contacts.right - frame.left - frame.right) / 2) > 1)
          errors.push('contacts moved off centre');
      }
      if (el.matches('.intro-project-detail')) {
        const card = el.closest('[data-front="true"]');
        if (!card || el.offsetTop + el.offsetHeight > card.querySelector('.intro-project-domain').offsetTop ||
            el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight + 1)
          errors.push(key + ' caption is clipped or on an inactive card');
      }
      if (el.matches('.award-prints > *')) {
        const left = !!el.querySelector('.face-salzburg, .face-zurich, .face-tesla');
        for (const other of els.slice(0, i)) {
          const s = other.getBoundingClientRect();
          if (s.left < r.right && s.right > r.left && s.top < r.bottom && s.bottom > r.top)
            errors.push(key + ' overlaps another photo');
        }
        if (el.matches('.award-tgu') && el.offsetWidth >= screen.querySelector('.award-zurich').offsetWidth)
          errors.push('TGU should be smaller on desktop');
        if (el.querySelector('time').getBoundingClientRect().right > el.querySelector('.award-city').getBoundingClientRect().left)
          errors.push(key + ' overlapping labels');
        if (left ? r.right > frame.left : r.left < frame.right)
          errors.push(key + ' outside its side margin');
        if (el.querySelector('.face-munich')) {
          const city = el.querySelector('.award-city');
          if (city.offsetTop + city.offsetHeight > el.querySelector('img').offsetTop)
            errors.push(key + ' Munich label covers the team');
        }
      }
      if (el.matches('.award-face')) {
        const photo = el.parentElement.querySelector('img').getBoundingClientRect();
        const arc = getComputedStyle(el, '::after');
        if (arc.opacity !== '0' || getComputedStyle(el, '::before').content !== 'none')
          errors.push(key + ' face marked or magnified without hover');
        if (['left', 'top', 'width', 'height'].some(k => Math.abs(r[k] - photo[k]) > 1) ||
            !(parseFloat(arc.width) > 0) || arc.backgroundImage === 'none' || style.pointerEvents !== 'none')
          errors.push(key + ' missing arc or misaligned photo');
      }
      if (!r.width || !r.height || style.visibility !== 'visible' || style.opacity === '0' ||
          r.top < top - 0.5 || r.bottom > innerHeight + 0.5 || r.left < -0.5 || r.right > innerWidth + 0.5)
        errors.push(key + ' hidden or outside viewport');
      if (el.matches('a, .award-city, .award-prints > *') &&
          !el.contains(document.elementFromPoint(r.left + r.width/2, r.top + r.height/2)))
        errors.push(key + ' covered');
    });
  }
  return {boxes, errors};
}"""


def check(page, width, height, state):
    label = f"{width}×{height} {state}"
    page.mouse.move(1, 1)
    page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
    # Changing the viewport or staging bar briefly animates the card positions.
    # Measure hover only once that unrelated movement has settled.
    page.evaluate("""() => Promise.allSettled(
        [...document.querySelectorAll('.intro-project-window')].flatMap(card =>
          card.getAnimations().map(animation => animation.finished))
    )""")
    before = page.evaluate(MEASURE)
    if before["errors"]:
        raise RuntimeError(f"{label} {before['errors']}")
    for selector in ("#intro-enter", "#intro-live-projects"):
        # Move the pointer directly. Locator.hover() would auto-scroll the page.
        dot = page.locator(selector + " .orbit-dot").bounding_box()
        page.mouse.move(dot["x"] + dot["width"]/2, dot["y"] + dot["height"]/2)
        if not page.locator(selector).evaluate("e => e.matches(':hover')"):
            raise RuntimeError(f"{label} {selector} arrow did not receive hover")
        after = page.evaluate(MEASURE)
        moved = [key for key, rect in before["boxes"].items()
                 if any(abs(x-y) > 0.5 for x, y in zip(rect, after["boxes"][key]))]
        if moved or after["errors"]:
            raise RuntimeError(f"{label} {selector} hover moved {moved}, errors {after['errors']}")
        page.mouse.move(1, 1)
    print(f"{label} fits, both Explore links stable")


def check_photo_hover(page):
    # Check the final scale and edges independently of animation timing.
    for photo in page.locator('.award-prints > *').all():
        photo.hover()
        issue = photo.evaluate("""print => {
          const screen = document.querySelector('#intro-screen');
          const r = print.getBoundingClientRect();
          const marker = print.querySelector('.award-face');
          const arc = getComputedStyle(marker, '::after');
          if (arc.opacity !== '1' || !arc.clipPath.includes('50%'))
            return 'missing upper half of the pencil circle';
          if (getComputedStyle(marker, '::before').content !== 'none' ||
              getComputedStyle(marker).transform !== 'none' ||
              getComputedStyle(print.querySelector('img')).transform !== 'none')
            return 'the face must stay at the same scale as the rest of the photo';
          if (Math.abs(r.width / print.offsetWidth - 1.65) > .01 ||
              Math.abs(r.height / print.offsetHeight - 1.65) > .01)
            return 'missing 1.65× photo zoom';
          if (r.left < 0 || r.right > innerWidth || r.top < screen.getBoundingClientRect().top ||
              r.bottom > innerHeight || screen.scrollHeight > screen.clientHeight ||
              screen.scrollWidth > screen.clientWidth || screen.scrollTop || screen.scrollLeft)
            return 'photo zoom exceeds the viewport';
        }""")
        page.mouse.move(1, 1)
        if issue:
            raise RuntimeError(f"{photo.locator('img').get_attribute('alt')} — {issue}")


def verify(directory):
    def serve(route):
        # Resolve only files from this export. Avoid third-party requests and a listening port.
        request = urlsplit(route.request.url)
        path = (directory / (unquote(request.path).lstrip("/") or "index.html")).resolve()
        if request.netloc == "127.0.0.1" and path.is_relative_to(directory) and path.is_file():
            route.fulfill(path=path)
        else:
            route.abort()

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("google-chrome") or shutil.which("chromium"),
                                     args=["--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width": 1920, "height": 1080}, service_workers="block")
        page.route("**/*", serve)
        page.goto(ORIGIN + "/", wait_until="domcontentloaded")
        page.locator("#intro-enter:enabled .orbit-dot").wait_for()
        page.locator("#intro-achievements-map:not(.is-globe-loading) .gallery-room-globe-canvas").wait_for()
        page.evaluate("document.fonts.ready")
        page.evaluate("Promise.all([...document.querySelectorAll('.award-prints img, .intro-degrees img')].map(img => img.decode()))")
        toggle = page.locator("#staging-toggle")
        for width, height in SIZES:
            page.set_viewport_size({"width": width, "height": height})
            if toggle.count():
                check(page, width, height, "expanded")
                toggle.click()
                check(page, width, height, "collapsed")
                toggle.click()
            else:
                check(page, width, height, "production")
        page.emulate_media(reduced_motion="reduce")
        for width, height in SIZES:
            page.set_viewport_size({"width": width, "height": height})
            check_photo_hover(page)
            print(f"{width}×{height} all seven photo hovers fit")
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path, help="directory containing the exported homepage")
    verify(parser.parse_args().export.resolve(strict=True))
