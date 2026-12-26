"""Relay one Telegram call to the real Dot call in a dedicated, signed-in Chrome profile."""

import asyncio
import base64
import re
from pathlib import Path
from urllib.parse import urlsplit

PROFILE = Path(__file__).with_name('dot-chrome')
DOT_TARGET = Path(__file__).with_name('dot-url')
DOT_HOME = 'https://chatgpt.com/dots/home'
START = re.compile(
    r'^(start (?:a )?(?:voice )?call|call your dot|call|开始(?:语音)?通话|開始(?:語音)?通話|打电话|呼叫|给.{1,32}打电话)$',
    re.I,
)
END = re.compile(r'^(hang up|end (?:voice )?call|挂断(?:通话)?|掛斷(?:通話)?|结束(?:语音)?通话|結束(?:語音)?通話)$', re.I)
CALL_TIMEOUT = 25
MAX_CALL_SECONDS = 30 * 60


def is_dot_url(value):
    url = urlsplit(value)
    return url.scheme == 'https' and url.netloc == 'chatgpt.com' and url.path.startswith('/dots/')


def control(page, label):
    return page.get_by_role('button', name=label).filter(visible=True).first


async def open_chrome(playwright, *, setup=False):
    PROFILE.mkdir(mode=0o700, exist_ok=True)
    return await playwright.chromium.launch_persistent_context(
        str(PROFILE),
        channel='chrome',
        locale='en-US',
        headless=False,
        chromium_sandbox=True,
        args=[] if setup else ['--mute-audio', '--autoplay-policy=no-user-gesture-required'],
        timeout=10000,
    )


class DotVoice:
    def __init__(self, return_audio):
        self.return_audio = return_audio
        self.input = asyncio.Queue(maxsize=16)
        self.playwright = None
        self.context = None
        self.page = None
        self.ready = False
        self.started = False

    async def connect(self):
        from playwright.async_api import TimeoutError as BrowserTimeout, async_playwright

        if not DOT_TARGET.is_file():
            raise RuntimeError('Dot needs a one-time Chrome login. Run dot_voice.py --setup.')
        target = DOT_TARGET.read_text(encoding='utf-8').strip()
        if not is_dot_url(target):
            raise RuntimeError('Dot setup must select a chatgpt.com/dots page.')

        self.playwright = await async_playwright().start()
        self.context = await open_chrome(self.playwright)
        self.page = self.context.pages[0] if self.context.pages else await self.context.new_page()
        await self.page.expose_binding('lucyDotOutput', self._on_audio)
        await self.page.add_init_script(path=Path(__file__).with_name('dot_audio.js'))
        try:
            await asyncio.wait_for(self._dial(target), timeout=CALL_TIMEOUT)
        except (asyncio.TimeoutError, BrowserTimeout) as error:
            raise RuntimeError('Dot call did not connect. Check the Dot page and Chrome sign-in.') from error

    async def _dial(self, target):
        await self.page.goto(target, wait_until='domcontentloaded')
        start = control(self.page, START)
        await start.wait_for(state='visible')
        if not is_dot_url(self.page.url):
            raise RuntimeError('Dot Chrome sign-in expired. Run dot_voice.py --setup.')
        if await control(self.page, END).is_visible():
            raise RuntimeError('A Dot call is already active in the bridge tab.')
        await self.page.evaluate('() => window.lucyDotAudio.arm()')
        self.started = True
        await start.click()
        await control(self.page, END).wait_for(state='visible')
        await self.page.wait_for_function('window.lucyDotAudio?.microphoneOpened()')
        self.ready = True

    def _on_audio(self, source, pcm):
        if self.ready and len(pcm) <= 3000 and source['frame'] == self.page.main_frame and is_dot_url(source['frame'].url):
            self.return_audio(base64.b64decode(pcm, validate=True))

    def send(self, frame):
        if not self.ready:
            return
        if self.input.full():
            self.input.get_nowait()
        self.input.put_nowait(frame)

    async def pump(self):
        while self.ready:
            chunk = await self.input.get()
            if not self.input.empty():
                chunk += self.input.get_nowait()
            pcm = base64.b64encode(chunk).decode('ascii')
            await self.page.evaluate('(audio) => window.lucyDotAudio.write(audio)', pcm)

    async def wait_closed(self):
        try:
            await asyncio.wait_for(control(self.page, END).wait_for(state='hidden', timeout=0), timeout=MAX_CALL_SECONDS)
        except asyncio.TimeoutError:
            pass

    async def close(self):
        self.ready = False
        try:
            if self.context:
                try:
                    if self.started and self.page and not self.page.is_closed() and is_dot_url(self.page.url):
                        end = control(self.page, END)
                        if await end.is_visible():
                            await end.click(timeout=2000)
                finally:
                    await self.context.close()
        finally:
            if self.playwright:
                await self.playwright.stop()


async def setup():
    from playwright.async_api import Error, async_playwright

    async with async_playwright() as playwright:
        context = await open_chrome(playwright, setup=True)
        try:
            page = context.pages[0] if context.pages else await context.new_page()
            await page.bring_to_front()
            await page.goto(DOT_HOME, wait_until='domcontentloaded')
            print('Sign in in Chrome and open the Dot you want Lucy to call.', flush=True)
            while True:
                for tab in context.pages:
                    if tab.is_closed() or not is_dot_url(tab.url):
                        continue
                    try:
                        ready = await control(tab, START).is_visible()
                    except Error:
                        continue
                    if ready:
                        # Save the chosen path only. Login and cookies stay in the Chrome profile.
                        DOT_TARGET.write_text('https://chatgpt.com' + urlsplit(tab.url).path + '\n', encoding='utf-8')
                        print('Dot ready. You can close this window.', flush=True)
                        return
                if not context.pages:
                    raise RuntimeError('The Chrome window was closed before a Dot was selected.')
                await asyncio.sleep(1)
        finally:
            await context.close()


if __name__ == '__main__':
    import sys

    if sys.argv[1:] != ['--setup']:
        raise SystemExit('Usage: python dot_voice.py --setup')
    asyncio.run(setup())
