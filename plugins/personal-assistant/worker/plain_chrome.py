"""An ordinary Chrome with its own profile, for a site that wants to see a person when signing in (ChatGPT).

The user signs in and passes the site's human check by hand, in a Chrome that nothing is attached to. Whether they are done
is read from the list of open tabs. Only then does the gateway join, to press the call button and pass the sound on.
Nothing here answers a check or works around one: when it appears, the window is shown and left to the user.
"""

import asyncio
import json
import os
import re
import shutil
import signal
import socket
import subprocess
import time
import urllib.request
from pathlib import Path
from urllib.parse import urlsplit

from page_voice import BUTTON_SECONDS, QUIET, ResidentBrowser

APP = 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
# The title of the page that asks whether a person is there.
CHECK = re.compile(r'^\s*(just a moment|请稍候|請稍候)', re.I)
CHECKS_IN_A_ROW = 2
FRESH_SECONDS = 30 * 60

local = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def find_chrome():
    for path in (Path('/') / APP, Path.home() / APP):
        if path.exists():
            return str(path)
    found = shutil.which('google-chrome')
    if not found:
        raise RuntimeError('Google Chrome was not found.')
    return found


class PlainChrome:
    def __init__(self, profile, find=find_chrome, extra=()):
        self.profile = profile
        self.record = profile / 'dsh-chrome.json'  # lets a later run find a Chrome that a crash left behind
        self.find = find
        self.extra = extra
        self.child = None
        self.port = 0

    @property
    def address(self):
        return f'http://127.0.0.1:{self.port}'

    async def _ask(self, path, port=None):
        def read():
            with local.open(f'http://127.0.0.1:{port or self.port}{path}', timeout=3) as answer:
                return json.load(answer)
        return await asyncio.to_thread(read)

    async def tabs(self):
        """The open tabs as (address, title), without touching the pages. Empty when the window or Chrome is gone."""
        if not self.port:
            return []
        try:
            return [(tab['url'], tab['title']) for tab in await self._ask('/json/list') if tab.get('type') == 'page']
        except (OSError, ValueError):
            return []

    async def left_behind(self):
        """The pid of a Chrome on this profile that another run started, if it is still that Chrome."""
        try:
            saved = json.loads(self.record.read_text(encoding='utf-8'))
            answer = await self._ask('/json/version', saved['port'])
            return int(saved['pid']) if answer['webSocketDebuggerUrl'] == saved['id'] else None
        except (OSError, ValueError, KeyError, TypeError):
            return None

    async def start(self, url, args=()):
        other = await self.left_behind()
        if other:
            await self._end(other, lambda: not _exists(other))
        self.profile.mkdir(mode=0o700, exist_ok=True)
        with socket.socket() as probe:
            probe.bind(('127.0.0.1', 0))
            self.port = probe.getsockname()[1]
        self.child = subprocess.Popen(
            [self.find(), f'--user-data-dir={self.profile}', f'--remote-debugging-port={self.port}', '--no-first-run',
             '--no-default-browser-check', '--hide-crash-restore-bubble', '--accept-lang=en-US', '--window-size=1280,900',
             *args, *self.extra, url],
            stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        for _ in range(75):
            await asyncio.sleep(0.2)
            if await self.tabs():
                version = await self._ask('/json/version')
                self.record.write_text(json.dumps({'pid': self.child.pid, 'port': self.port, 'id': version['webSocketDebuggerUrl']}), encoding='utf-8')
                return
            if self.child.poll() is not None:
                break
        await self.quit()
        raise RuntimeError('Chrome did not start.')

    async def quit(self):
        """End the Chrome this object started, the way a user would, so the sign-in is saved."""
        child, self.child, self.port = self.child, None, 0
        if child and child.poll() is None:
            await self._end(child.pid, lambda: child.poll() is not None)

    async def _end(self, pid, gone):
        for how, seconds in ((signal.SIGTERM, 8), (signal.SIGKILL, 2)):
            try:
                os.kill(pid, how)
            except ProcessLookupError:
                return
            end = time.monotonic() + seconds
            while time.monotonic() < end:
                if gone():
                    return
                await asyncio.sleep(0.1)


def _exists(pid):
    try:
        os.kill(pid, 0)
        return True
    except ProcessLookupError:
        return False


def left_alone(tabs, before, site):
    """Has the user finished? The site's page is open and quiet, no check is showing, and no sign-in page is open."""
    host = urlsplit(site.url).netloc
    if tabs != before or any(urlsplit(url).netloc not in (host, '') for url, _ in tabs if url.startswith('http')):
        return False
    return any(site.owns(url) for url, _ in tabs) and not any(CHECK.match(title) for _, title in tabs)


class Visit:
    """Attached to the running Chrome for a while. Leaving it does not close anything."""

    def __init__(self, chrome, site):
        self.chrome = chrome
        self.site = site
        self.playwright = self.browser = self.context = None

    async def enter(self):
        from playwright.async_api import async_playwright

        for name in ('no_proxy', 'NO_PROXY'):  # a system-wide proxy cannot reach this computer's own Chrome
            os.environ[name] = ','.join(filter(None, dict.fromkeys([*os.environ.get(name, '').split(','), '127.0.0.1'])))
        self.playwright = await async_playwright().start()
        self.browser = await self.playwright.chromium.connect_over_cdp(self.chrome.address, timeout=10000)
        self.context = self.browser.contexts[0]

    async def page(self, seconds):
        """The tab with the site's call button."""
        end = time.monotonic() + seconds
        while True:
            for tab in self.context.pages:
                if self.site.owns(tab.url) and await self.site.start(tab):
                    return tab
            if time.monotonic() > end:
                return None
            await asyncio.sleep(0.3)

    async def leave(self):
        browser, playwright, self.browser, self.playwright, self.context = self.browser, self.playwright, None, None, None
        try:
            if browser:
                await browser.close()
        except Exception:
            pass  # Chrome is already gone
        finally:
            if playwright:
                await playwright.stop()


class VisitedBrowser(ResidentBrowser):
    """ResidentBrowser for such a site: always a window, minimized, and nobody attached while the user is needed."""

    def __init__(self, site, chrome=None):
        super().__init__(site)
        self.chrome = chrome or PlainChrome(site.profile)
        self.visit = None
        self.seen = None
        self.checks = 0  # how often in a row the check came back once the gateway had joined
        self.hidden = False

    async def _leave(self):
        visit, self.visit, self.context, self.page = self.visit, None, None, None
        if visit:
            await visit.leave()

    async def _shut(self):
        await self._leave()
        await self.chrome.quit()

    async def _join(self, seconds=5):
        """Attach once the call button is there, and load the page again so that the audio script is in it from the start."""
        visit = self.visit = Visit(self.chrome, self.site)
        await visit.enter()
        page = await visit.page(seconds)
        if not page:
            await self._leave()
            return False
        self.context = visit.context
        await self._equip(page)
        if await self._has_button():
            self.checks = 0
            await self._minimize()
            self._note('window')
        else:
            await self._hand_over()
        return True

    async def _has_button(self):
        end = time.monotonic() + BUTTON_SECONDS
        while time.monotonic() < end:
            if any(CHECK.match(title) for _, title in await self.chrome.tabs()):
                return False  # do not stay attached while the site asks for a person
            if await self.site.start(self.page):
                self.checked = time.monotonic()
                return True
            await asyncio.sleep(0.3)
        return False

    async def release(self, voice, failed=False):
        await super().release(voice, failed)
        self.checked = 0.0  # the page was loaded again, so have keep() see whether the site still lets us in

    async def _hand_over(self):
        """The site wants the user: show the window and let go of it."""
        await self._window('normal')
        await self._leave()
        self.seen = await self.chrome.tabs()
        if any(CHECK.match(title) for _, title in self.seen):
            self.checks += 1
        if self.checks >= CHECKS_IN_A_ROW:
            # It asks again as soon as the gateway joins. That is its answer; asking the user forever would not change it.
            await self._shut()
            return self._note('blocked')
        self._note('signin')

    async def _look(self):
        """One look at the tab list, and joining if the user is done."""
        tabs, before = await self.chrome.tabs(), self.seen
        self.seen = tabs
        return left_alone(tabs, before, self.site) and await self._join()

    async def _bring_up(self):
        self.site.load()
        await self.chrome.start(self.site.url, QUIET)
        end = time.monotonic() + BUTTON_SECONDS
        while time.monotonic() < end:
            if await self._look():
                return
            await asyncio.sleep(1)
        self._note('signin')

    async def _tend(self):
        if self._setup_running():
            if not self.voice:
                await self._shut()
                self._note('setup')
                self.seen, self.checks = None, 0
            return
        if self.state == 'blocked' or (self.voice and self._alive()):
            return
        if self._alive():
            if time.monotonic() - self.checked < FRESH_SECONDS:
                return
            if await self._has_button():  # still signed in; no need to load it again
                return
            await self._load()
            if not await self._has_button():
                await self._hand_over()
            return
        if self.state == 'signin':
            # A window the user closed stays closed until they run the setup.
            await self._look()
            return
        await self._shut()
        try:
            await self._bring_up()
        except BaseException:
            await self._shut()
            raise
