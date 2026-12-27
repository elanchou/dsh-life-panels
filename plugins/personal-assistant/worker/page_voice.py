"""A voice page on the web (Muse, ChatGPT Dot) as the other end of a Telegram call.

The gateway owns one Chrome with its own profile, so the sign-in is kept and the user's everyday Chrome is not involved.
It runs without a window. A window appears only when the page needs the user to sign in, or stays minimized when the
site does not work without one. What differs between the pages is described by a `site` object:

    name, profile, setup_pid   what to call it and where its files are
    load()                     read what setup stored; raises RuntimeError when there is nothing
    url, script()              the page, and the audio script to run in it
    owns(url)                  whether audio may come from this address
    start(page), end(page)     the visible dial / hang-up button, or None
"""

import asyncio
import base64
import json
import logging
import os
import time
from pathlib import Path
from urllib.parse import urlsplit

HERE = Path(__file__).parent
STATE = HERE / 'voice-state.json'
DIAL_TIMEOUT = 25
BUTTON_SECONDS = 20
MAX_CALL_SECONDS = 30 * 60
TEND_SECONDS = 5
FRESH_SECONDS = 30 * 60
SIGN_IN_RETRY_SECONDS = 10 * 60

# Nobody looks at the page for days; Chrome must not slow it down.
QUIET = [
    '--mute-audio', '--autoplay-policy=no-user-gesture-required',
    '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
]

log = logging.getLogger('dsh-telegram-gateway')

NOTES = {
    'hidden': '%s is ready, running without a window',
    'window': '%s does not work without a window, so its window is kept minimized',
    'signin': '%s needs you: sign in in its Chrome window, or run the setup again',
    'blocked': '%s asks for a human check again whenever the gateway joins, so it cannot be used for calls now',
}


async def open_chrome(playwright, site, *, hidden, setup=False):
    site.profile.mkdir(mode=0o700, exist_ok=True)
    return await playwright.chromium.launch_persistent_context(
        str(site.profile), channel='chrome', headless=hidden, chromium_sandbox=True, args=[] if setup else [*QUIET, '--window-size=1280,900'], timeout=10000,
        **site.browser_options,
    )


async def open_for_setup(playwright, site):
    """The gateway may still hold the profile; it lets go within seconds of seeing the setup's pid file."""
    from playwright.async_api import Error

    for attempt in range(6):
        try:
            return await open_chrome(playwright, site, hidden=False, setup=True)
        except Error:
            if attempt == 5:
                raise
            await asyncio.sleep(3)


async def wait_for(find, page):
    while True:
        found = await find(page)
        if found:
            return found
        await asyncio.sleep(0.2)


class ResidentBrowser:
    """The Chrome behind the calls. One call uses it at a time; the page is reloaded after each, so every call starts clean."""

    def __init__(self, site, launch=open_chrome):
        self.site = site
        self.launch = launch
        self.lock = asyncio.Lock()
        self.playwright = None
        self.context = None
        self.page = None
        self.voice = None
        self.state = None
        self.hidden = True
        self.asked = False  # the sign-in window has been shown; do not keep popping it up
        self.retry_at = 0.0
        self.checked = 0.0
        self.said = None

    def _alive(self):
        return self.page is not None and not self.page.is_closed()

    def _setup_running(self):
        try:
            os.kill(int(self.site.setup_pid.read_text()), 0)
            # A file left by a crash must not block calls once its number belongs to another program.
            return time.time() - self.site.setup_pid.stat().st_mtime < 3600
        except (OSError, ValueError):
            return False

    def _note(self, state):
        if state != self.state and state in NOTES:
            log.info(NOTES[state], self.site.name)
        self.state = state
        STATE.write_text(json.dumps({'voice': self.site.name.lower(), 'state': state}), encoding='utf-8')

    async def _open(self, hidden):
        from playwright.async_api import async_playwright

        self.site.load()
        self.playwright = await async_playwright().start()
        self.context = await self.launch(self.playwright, self.site, hidden=hidden)
        await self._equip(self.context.pages[0] if self.context.pages else await self.context.new_page())

    async def _equip(self, page):
        # Without a window nobody could answer the page's question; what it gets is the caller's voice, not the real microphone.
        parts = urlsplit(self.site.url)
        await self.context.grant_permissions(['microphone'], origin=f'{parts.scheme}://{parts.netloc}')
        await page.expose_binding('lucyDotOutput', self._on_audio)
        await page.add_init_script(script=self.site.script())
        page.on('crash', lambda *_: asyncio.ensure_future(page.close()))
        self.page = page
        await self._load()

    async def _load(self):
        await self.page.goto(self.site.url, wait_until='domcontentloaded', timeout=20000)

    async def _shut(self):
        context, playwright, self.context, self.playwright, self.page = self.context, self.playwright, None, None, None
        try:
            if context:
                await context.close()
        except Exception:
            pass  # the browser is already gone
        finally:
            if playwright:
                await playwright.stop()

    async def _has_button(self):
        try:
            await asyncio.wait_for(wait_for(self.site.start, self.page), timeout=BUTTON_SECONDS)
        except asyncio.TimeoutError:
            return False
        self.checked = time.monotonic()
        return True

    async def _minimize(self):
        """Put a visible window away. Pressing a button in it brings it back, so this is repeated after each press."""
        await self._window('minimized')

    async def _window(self, state):
        if self.hidden:
            return
        try:
            session = await self.context.new_cdp_session(self.page)
            window = await session.send('Browser.getWindowForTarget')
            await session.send('Browser.setWindowBounds', {'windowId': window['windowId'], 'bounds': {'windowState': state}})
            await session.detach()
        except Exception as error:
            log.info('could not change the window: %s', type(error).__name__)

    async def _bring_up(self):
        if self.hidden:
            await self._open(True)
            if await self._has_button():
                return self._note('hidden')
            await self._shut()
            if self.asked:
                self.retry_at = time.monotonic() + SIGN_IN_RETRY_SECONDS
                return self._note('signin')
        await self._open(False)
        if await self._has_button():
            self.hidden = False
            await self._minimize()
            return self._note('window')
        self.hidden = self.asked = True
        self._note('signin')

    async def _tend(self):
        """Keep the page ready; step aside while setup needs the same Chrome profile."""
        if self._setup_running():
            if not self.voice:
                await self._shut()
                self._note('setup')
                self.hidden, self.asked, self.retry_at = True, False, 0.0
            return
        if self.voice and self._alive():
            return
        if self._alive():
            if self.state == 'signin':
                if not await self.site.start(self.page):
                    return
                self.asked = False  # signed in: the window has done its job
            elif time.monotonic() - self.checked < FRESH_SECONDS:
                return
            else:
                await self._load()
                if await self._has_button():
                    return
        elif self.state == 'signin' and time.monotonic() < self.retry_at:
            return
        await self._shut()
        try:
            await self._bring_up()
        except BaseException:
            await self._shut()
            raise

    async def keep(self):
        while True:
            try:
                async with self.lock:
                    await self._tend()
                self.said = None
            except Exception as error:
                note = f'{self.site.name}: {str(error).splitlines()[0] if str(error) else type(error).__name__}'
                if note != self.said:  # say it once, not every few seconds
                    log.warning(note)
                self.said = note
            await asyncio.sleep(TEND_SECONDS)

    async def acquire(self, voice):
        async with self.lock:
            if self.voice:
                raise RuntimeError(f'{self.site.name} is already on a call.')
            await self._tend()
            if self.state == 'setup':
                raise RuntimeError(f'{self.site.name} setup is still running.')
            if self.state == 'blocked':
                raise RuntimeError(f'{self.site.name} keeps asking for a human check and cannot take calls now.')
            if self.state == 'signin' or not self._alive():
                raise RuntimeError(f'{self.site.name} needs you to sign in. Run the setup again.')
            self.voice = voice
            return self.page

    async def release(self, voice, failed=False):
        async with self.lock:
            if self.voice is not voice:
                return
            self.voice = None
            if failed:
                self.checked = 0.0  # have keep() look at the page right away
            if self._alive():
                try:
                    await self._minimize()
                    await self._load()
                except Exception:
                    await self._shut()  # keep() opens a fresh one

    def _on_audio(self, source, pcm):
        if self.voice and source['frame'] == self.page.main_frame and self.site.owns(source['frame'].url):
            self.voice.receive(pcm)

    async def shutdown(self):
        async with self.lock:
            await self._shut()
            STATE.unlink(missing_ok=True)


class PageVoice:
    """One call: presses the page's own dial button and passes audio both ways."""

    def __init__(self, browser, return_audio):
        self.browser = browser
        self.site = browser.site
        self.return_audio = return_audio
        self.input = asyncio.Queue(maxsize=16)
        self.page = None
        self.ready = False
        self.started = False
        self.releasing = None

    async def connect(self):
        from playwright.async_api import Error

        self.page = await self.browser.acquire(self)
        try:
            await asyncio.wait_for(self._dial(), timeout=DIAL_TIMEOUT)
        except (asyncio.TimeoutError, Error) as error:
            raise RuntimeError(f'{self.site.name} did not pick up. If this repeats, run the setup again.') from error

    async def _dial(self):
        start = await wait_for(self.site.start, self.page)
        if await self.site.end(self.page):
            raise RuntimeError(f'A {self.site.name} call is already active on the page.')
        await self.page.evaluate('() => window.lucyDotAudio.arm()')
        self.started = True
        await start.click()
        await self.browser._minimize()
        await wait_for(self.site.end, self.page)
        await self.page.wait_for_function('window.lucyDotAudio?.microphoneOpened()')
        self.ready = True

    def receive(self, pcm):
        if self.ready and len(pcm) <= 3000:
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
        """Until the hang-up button is gone. Two looks in a row, because pages redraw their controls."""
        end = asyncio.get_running_loop().time() + MAX_CALL_SECONDS
        gone = 0
        while gone < 2 and asyncio.get_running_loop().time() < end:
            await asyncio.sleep(0.5)
            gone = 0 if await self.site.end(self.page) else gone + 1

    async def close(self):
        failed = not self.ready
        self.ready = False
        try:
            if self.started and self.page and not self.page.is_closed():
                end = await self.site.end(self.page)
                if end:
                    await end.click(timeout=2000)
        finally:
            # Loading the page again takes seconds; the caller should not wait for it on the line.
            self.releasing = asyncio.ensure_future(self.browser.release(self, failed))
