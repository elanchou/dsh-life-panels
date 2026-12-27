"""ChatGPT Dot as the voice of a Telegram call: which page, which buttons, and the one-time sign-in."""

import asyncio
import json
import os
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit

from plain_chrome import PlainChrome, Visit, left_alone

HERE = Path(__file__).parent
ORIGIN = 'https://chatgpt.com'
DOTS = '/dots/'
START = re.compile(
    r'^(start (?:a )?(?:voice )?call|call your dot|call|开始(?:语音)?通话|開始(?:語音)?通話|打电话|呼叫|给.{1,32}打电话)$',
    re.I,
)
END = re.compile(r'^(hang up|end (?:voice )?call|挂断(?:通话)?|掛斷(?:通話)?|结束(?:语音)?通话|結束(?:語音)?通話)$', re.I)


def is_dot_url(value):
    return value.startswith(ORIGIN + DOTS)


async def control(page, label):
    found = page.get_by_role('button', name=label).filter(visible=True).first
    return found if await found.count() else None


class Dot:
    name = 'Dot'
    profile = HERE / 'dot-chrome'
    target = HERE / 'dot-url'
    setup_pid = HERE / 'dot-setup.pid'

    def __init__(self):
        self.url = f'{ORIGIN}{DOTS}home'

    def load(self):
        if not self.target.is_file():
            raise RuntimeError('Dot needs a one-time Chrome login. Run dot_voice.py --setup.')
        self.url = self.target.read_text(encoding='utf-8').strip()
        if not is_dot_url(self.url):
            raise RuntimeError('Dot setup must select a chatgpt.com/dots page.')

    def script(self):
        site = json.dumps({'origin': ORIGIN, 'path': DOTS})
        return '{ const LUCY_SITE = %s;\n%s\n}' % (site, (HERE / 'dot_audio.js').read_text(encoding='utf-8'))

    def owns(self, url):
        return is_dot_url(url)

    async def start(self, page):
        return await control(page, START) if is_dot_url(page.url) else None

    async def end(self, page):
        return await control(page, END) if is_dot_url(page.url) else None


async def setup(chrome=None):
    from playwright.async_api import Error

    dot = Dot()
    chrome = chrome or PlainChrome(dot.profile)
    dot.setup_pid.write_text(str(os.getpid()))
    try:
        for _ in range(10):  # the gateway lets go of this profile within seconds of seeing the pid file
            if not await chrome.left_behind():
                break
            await asyncio.sleep(1)
        await chrome.start(dot.url)
        print('Sign in in Chrome and open the Dot you want to talk to.', flush=True)
        seen = None
        while True:
            await asyncio.sleep(1)
            tabs, before = await chrome.tabs(), seen
            seen = tabs
            if not tabs:
                raise RuntimeError('The Chrome window was closed before a Dot was selected.')
            if not left_alone(tabs, before, dot):
                continue
            visit = Visit(chrome, dot)
            try:
                await visit.enter()
                page = await visit.page(2)
                path = page and urlsplit(page.url).path
            except Error:
                continue
            finally:
                await visit.leave()
            if path:
                # Save the chosen path only. Login and cookies stay in the Chrome profile.
                dot.target.write_text(f'{ORIGIN}{path}\n', encoding='utf-8')
                print('Dot ready.', flush=True)
                return
            await asyncio.sleep(5)
    finally:
        await chrome.quit()
        dot.setup_pid.unlink(missing_ok=True)


if __name__ == '__main__':
    if sys.argv[1:] != ['--setup']:
        raise SystemExit('Usage: python dot_voice.py --setup')
    try:
        asyncio.run(setup())
    except RuntimeError as problem:
        raise SystemExit(str(problem)) from problem
