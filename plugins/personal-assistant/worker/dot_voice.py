"""ChatGPT Dot as the voice of a Telegram call: which page, which buttons, and the one-time sign-in."""

import asyncio
import os
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit

from page_voice import open_for_setup

HERE = Path(__file__).parent
DOT_HOME = 'https://chatgpt.com/dots/home'
START = re.compile(
    r'^(start (?:a )?(?:voice )?call|call your dot|call|开始(?:语音)?通话|開始(?:語音)?通話|打电话|呼叫|给.{1,32}打电话)$',
    re.I,
)
END = re.compile(r'^(hang up|end (?:voice )?call|挂断(?:通话)?|掛斷(?:通話)?|结束(?:语音)?通话|結束(?:語音)?通話)$', re.I)


def is_dot_url(value):
    url = urlsplit(value)
    return url.scheme == 'https' and url.netloc == 'chatgpt.com' and url.path.startswith('/dots/')


async def control(page, label):
    found = page.get_by_role('button', name=label).filter(visible=True).first
    return found if await found.count() else None


class Dot:
    name = 'Dot'
    profile = HERE / 'dot-chrome'
    target = HERE / 'dot-url'
    setup_pid = HERE / 'dot-setup.pid'
    browser_options = {'locale': 'en-US'}
    url = DOT_HOME

    def load(self):
        if not self.target.is_file():
            raise RuntimeError('Dot needs a one-time Chrome login. Run dot_voice.py --setup.')
        self.url = self.target.read_text(encoding='utf-8').strip()
        if not is_dot_url(self.url):
            raise RuntimeError('Dot setup must select a chatgpt.com/dots page.')

    def script(self):
        return (HERE / 'dot_audio.js').read_text(encoding='utf-8')

    def owns(self, url):
        return is_dot_url(url)

    async def start(self, page):
        return await control(page, START) if is_dot_url(page.url) else None

    async def end(self, page):
        return await control(page, END) if is_dot_url(page.url) else None


async def setup():
    from playwright.async_api import Error, async_playwright

    dot = Dot()
    dot.setup_pid.write_text(str(os.getpid()))
    try:
        async with async_playwright() as playwright:
            context = await open_for_setup(playwright, dot)
            try:
                page = context.pages[0] if context.pages else await context.new_page()
                await page.bring_to_front()
                await page.goto(DOT_HOME, wait_until='domcontentloaded')
                print('Sign in in Chrome and open the Dot you want Lucy to call.', flush=True)
                while True:
                    for tab in context.pages:
                        if tab.is_closed():
                            continue
                        try:
                            ready = await dot.start(tab)
                        except Error:
                            continue
                        if ready:
                            # Save the chosen path only. Login and cookies stay in the Chrome profile.
                            dot.target.write_text('https://chatgpt.com' + urlsplit(tab.url).path + '\n', encoding='utf-8')
                            print('Dot ready.', flush=True)
                            return
                    if not context.pages:
                        raise RuntimeError('The Chrome window was closed before a Dot was selected.')
                    await asyncio.sleep(1)
            finally:
                await context.close()
    finally:
        dot.setup_pid.unlink(missing_ok=True)


if __name__ == '__main__':
    if sys.argv[1:] != ['--setup']:
        raise SystemExit('Usage: python dot_voice.py --setup')
    try:
        asyncio.run(setup())
    except RuntimeError as problem:
        raise SystemExit(str(problem)) from problem
