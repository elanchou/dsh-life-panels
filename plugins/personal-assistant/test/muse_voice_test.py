"""The Muse bridge against a stand-in page in a real (headless) Chromium: teaching, dialing, sound both ways,
hanging up, and staying out of sight.

Needs `playwright` and its Chromium. Telegram is replaced by small fakes. Run: python -m unittest test/muse_voice_test.py
"""
import array
import asyncio
import http.server
import json
import math
import os
import sys
import tempfile
import threading
import types
import unittest
import wave
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'worker'))
import dot_voice as dv
import muse_voice as mv
import page_voice as pv
import plain_chrome as pc

RATE = 48000
FRAME = RATE // 100
PAGE = """<!doctype html><title>Voice page</title><main><p id=log>ready</p><div id=bar></div></main><iframe id=far hidden></iframe><script>
const sound = new URLSearchParams(location.search).get('sound') || 'rtc'; let stop = null; let calls = 0;
function draw(on) { const b = document.createElement('button'); b.setAttribute('aria-label', on ? 'End call' : 'Start voice call'); b.innerHTML = '<i>' + (on ? '00:01' : 'call') + '</i>'; b.onclick = on ? () => { stop(); draw(false); } : begin; document.getElementById('bar').replaceChildren(b); }
async function begin() {
  calls++; const mic = await navigator.mediaDevices.getUserMedia({ audio: true }); document.getElementById('log').textContent = 'call ' + calls;
  if (sound === 'audio') { const c = new AudioContext(); c.createMediaStreamSource(mic).connect(c.destination); stop = () => c.close(); return draw(true); }
  const a = new RTCPeerConnection(), b = new (document.getElementById('far').contentWindow.RTCPeerConnection)(); // b stands for the far end
  a.onicecandidate = (e) => b.addIceCandidate(e.candidate); b.onicecandidate = (e) => a.addIceCandidate(e.candidate);
  a.ontrack = (e) => { const el = new Audio(); el.srcObject = e.streams[0]; el.play(); };
  // The far end plays what it hears and says it back, through its own audio context.
  const F = document.getElementById('far').contentWindow; const c = new F.AudioContext(); const back = c.createMediaStreamDestination(); b.addTrack(back.stream.getTracks()[0], back.stream);
  if (sound === 'two') { const quiet = c.createMediaStreamDestination(); b.addTrack(quiet.stream.getTracks()[0], quiet.stream); a.addTransceiver('audio'); }
  b.ontrack = (e) => { if (!e.streams[0]) return; const el = new F.Audio(); el.srcObject = e.streams[0]; el.play(); c.createMediaStreamSource(e.streams[0]).connect(back); }; mic.getTracks().forEach((t) => a.addTrack(t, mic));
  await a.setLocalDescription(await a.createOffer()); await b.setRemoteDescription(a.localDescription); await b.setLocalDescription(await b.createAnswer()); await a.setRemoteDescription(b.localDescription);
  stop = () => { a.close(); b.close(); }; draw(true);
}
if (!new URLSearchParams(location.search).get('picky') || navigator.userAgent === 'Windowed') draw(false);</script>"""


OFFLINE = ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']  # these tests never leave this computer
opened = []


async def launch(playwright, site, *, hidden, setup=False):
    """Bundled Chromium in place of Chrome. A visible window needs a display; without one only its user agent is imitated."""
    opened.append('hidden' if hidden else 'window')
    screen = not hidden and bool(os.environ.get('DISPLAY'))
    return await playwright.chromium.launch_persistent_context(
        tempfile.mkdtemp(prefix='muse-test-'), headless=not screen, executable_path=os.environ.get('LUCY_TEST_CHROME') or None,
        args=['--mute-audio', '--autoplay-policy=no-user-gesture-required', *OFFLINE], **({} if hidden else {'user_agent': 'Windowed'}),
    )


# The site's question whether a person is there. Once answered, it sets a cookie and loads the page that was asked for.
CHECK = """<!doctype html><title>Just a moment...</title><h1>Verify you are human</h1><script>
setInterval(async () => { const r = await fetch('/answer?bridge=' + (typeof lucyDotAudio + typeof lucyDotOutput)); if (r.status === 200) location.reload(); }, 150);</script>"""


def find_test_chrome():
    if os.environ.get('LUCY_TEST_CHROME'):
        return os.environ['LUCY_TEST_CHROME']
    from playwright.sync_api import sync_playwright
    with sync_playwright() as playwright:
        return playwright.chromium.executable_path


def plain(profile, chrome=None):
    extra = ['--no-sandbox', *OFFLINE, *([] if os.environ.get('DISPLAY') else ['--headless=new'])]
    return pc.PlainChrome(profile, lambda: chrome, extra)


def tone(frame, hz=440):
    return array.array('h', [int(12000 * math.sin(2 * math.pi * hz * (frame * FRAME + i) / RATE)) for i in range(FRAME)]).tobytes()


def strength(pcm, hz, window=RATE // 50):
    """How much of the sound is this tone, from 0 to 1; in 20 ms pieces, so a late packet does not count as noise."""
    x = array.array('h', pcm[:len(pcm) // 2 * 2])
    pieces = [purity(x[i:i + window], hz) for i in range(0, len(x) - window + 1, window)]
    return sum(pieces) / len(pieces) if pieces else 0.0


def purity(x, hz):
    if not any(x):
        return 0.0
    re = sum(v * math.cos(2 * math.pi * hz * i / RATE) for i, v in enumerate(x))
    im = sum(v * math.sin(2 * math.pi * hz * i / RATE) for i, v in enumerate(x))
    return min(1.0, 2 * (re * re + im * im) / (len(x) * sum(v * v for v in x)))


async def until(check, seconds=15):
    for _ in range(int(seconds * 20)):
        if check():
            return
        await asyncio.sleep(0.05)
    raise AssertionError('timed out')


class Bridge(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        class Handler(http.server.BaseHTTPRequestHandler):
            def do_GET(self):
                self.send_response(200)
                self.send_header('content-type', 'text/html; charset=utf-8')
                self.end_headers()
                self.wfile.write(PAGE.encode() if handler.signed_in else b'<!doctype html><title>Sign in</title><h1>Sign in</h1>')

            def log_message(self, *_):
                pass

        handler = self.handler = types.SimpleNamespace(signed_in=True)
        opened.clear()
        self.server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.url = f'http://127.0.0.1:{self.server.server_port}/voice'
        folder = Path(tempfile.mkdtemp(prefix='muse-state-'))
        self.state = folder / 'voice-state.json'
        for owner, name, value in ((mv.Muse, 'target', folder / 'muse-target.json'), (mv.Muse, 'setup_pid', folder / 'muse-setup.pid'),
                                   (pv, 'STATE', self.state), (pv, 'BUTTON_SECONDS', 1.5)):
            patch = mock.patch.object(owner, name, value)
            patch.start()
            self.addCleanup(patch.stop)

    async def asyncTearDown(self):
        self.server.shutdown()

    def save(self, sound='rtc'):
        mv.Muse.target.write_text(json.dumps(mv.make_target(f'{self.url}?sound={sound}', {'label': 'Start voice call', 'text': 'call', 'css': '#bar > button'}, {'label': 'End call', 'css': '#bar > button'})))

    async def speak(self, send, seconds=2.0):
        loop = asyncio.get_running_loop()
        begin = loop.time()
        for i in range(int(seconds * 100)):
            send(tone(i))
            await asyncio.sleep(max(0, begin + (i + 1) / 100 - loop.time()))

    async def talk(self, voice, heard, seconds=2.0):
        """Send a tone at the pace of a phone call and return the last half of what came back."""
        pump = asyncio.create_task(voice.pump())
        await self.speak(voice.send, seconds)
        pump.cancel()
        await asyncio.gather(pump, return_exceptions=True)
        return b''.join(heard)[-RATE:]

    async def test_two_calls_share_the_resident_window(self):
        for sound in ('rtc', 'two', 'audio'):
            with self.subTest(sound=sound):
                self.save(sound)
                browser = pv.ResidentBrowser(mv.Muse(), launch)
                try:
                    pages = []
                    for _ in range(2):
                        heard = []
                        voice = pv.PageVoice(browser, heard.append)
                        await voice.connect()
                        pages.append(voice.page)
                        self.assertGreater(strength(await self.talk(voice, heard), 440), 0.8)
                        self.assertLess(len(b''.join(heard)) / 2 / RATE, 2.5, 'two seconds of talk are not sent twice')
                        with self.assertRaisesRegex(RuntimeError, 'already on a call'):
                            await pv.PageVoice(browser, heard.append).connect()
                        await voice.close()
                        await voice.releasing
                        self.assertEqual(await voice.page.inner_text('#log'), 'ready', 'the page is fresh for the next call')
                    self.assertIs(pages[0], pages[1])
                finally:
                    await browser.shutdown()

    async def test_hanging_up_on_the_page_ends_the_call_and_a_closed_window_comes_back(self):
        self.save()
        browser = pv.ResidentBrowser(mv.Muse(), launch)
        try:
            voice = pv.PageVoice(browser, lambda _: None)
            await voice.connect()
            closed = asyncio.create_task(voice.wait_closed())
            await asyncio.sleep(1.2)
            self.assertFalse(closed.done())
            await voice.page.get_by_label('End call').click()
            await asyncio.wait_for(closed, 5)
            await voice.close()
            await voice.releasing
            await browser.page.close()
            again = pv.PageVoice(browser, lambda _: None)
            await again.connect()
            await again.close()
            await again.releasing
        finally:
            await browser.shutdown()

    async def test_a_missing_setup_and_a_running_setup_are_explained(self):
        browser = pv.ResidentBrowser(mv.Muse(), launch)
        with self.assertRaisesRegex(RuntimeError, 'not set up'):
            await pv.PageVoice(browser, print).connect()
        self.save()
        try:
            await browser._tend()
            self.assertEqual((browser.state, opened), ('hidden', ['hidden']))
            mv.Muse.setup_pid.write_text(str(os.getpid()))
            await browser._tend()
            self.assertIsNone(browser.page, 'setup gets the Chrome profile')
            with self.assertRaisesRegex(RuntimeError, 'setup is still running'):
                await pv.PageVoice(browser, print).connect()
        finally:
            await browser.shutdown()
        self.assertFalse(self.state.exists())

    async def test_a_call_that_does_not_start_frees_the_page_and_has_it_checked(self):
        self.save()
        browser = pv.ResidentBrowser(mv.Muse(), launch)
        try:
            await browser._tend()
            await browser.page.evaluate('() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error("no")); }')
            with mock.patch.object(pv, 'DIAL_TIMEOUT', 1):
                voice = pv.PageVoice(browser, print)
                with self.assertRaisesRegex(RuntimeError, 'did not pick up'):
                    await voice.connect()
            await voice.close()
            await voice.releasing
            self.assertEqual((browser.voice, browser.checked), (None, 0.0))
        finally:
            await browser.shutdown()

    async def test_a_window_appears_only_for_signing_in(self):
        self.save()
        self.handler.signed_in = False
        browser = pv.ResidentBrowser(mv.Muse(), launch)
        try:
            await browser._tend()
            self.assertEqual((browser.state, opened), ('signin', ['hidden', 'window']))
            self.assertEqual(json.loads(self.state.read_text()), {'voice': 'muse', 'state': 'signin'})
            with self.assertRaisesRegex(RuntimeError, 'sign in'):
                await pv.PageVoice(browser, print).connect()
            await browser.context.close()  # the user closes it without signing in: it must not pop up again
            await browser._tend()
            await browser._tend()
            self.assertEqual(opened, ['hidden', 'window', 'hidden'])
            browser.asked, browser.retry_at = False, 0.0  # what running the setup does
            await browser._tend()
            self.assertEqual(opened[3:], ['hidden', 'window'])
            self.handler.signed_in = True
            await browser.page.reload()
            await browser._tend()
            self.assertEqual((browser.state, opened[5:]), ('hidden', ['hidden']), 'after signing in the window goes away')
            self.handler.signed_in = False
            browser.checked = -pv.FRESH_SECONDS * 9
            await browser._tend()
            self.assertEqual(browser.state, 'signin', 'an expired sign-in is noticed before the next call')
        finally:
            await browser.shutdown()

    async def test_a_site_that_refuses_hidden_browsers_keeps_a_minimized_window(self):
        self.save('rtc&picky=1')
        browser = pv.ResidentBrowser(mv.Muse(), launch)
        try:
            await browser._tend()
            self.assertEqual((browser.state, opened), ('window', ['hidden', 'window']))
            heard = []
            voice = pv.PageVoice(browser, heard.append)
            await voice.connect()
            self.assertGreater(strength(await self.talk(voice, heard), 440), 0.8)
            await voice.close()
            await voice.releasing
            await browser.context.close()
            await browser._tend()
            self.assertEqual(opened[2:], ['window'], 'it does not try without a window again')
        finally:
            await browser.shutdown()

    async def test_dot_uses_its_own_buttons_and_only_its_own_address(self):
        from playwright.async_api import async_playwright

        dot = dv.Dot()
        with mock.patch.object(dv.Dot, 'target', Path(tempfile.mkdtemp()) / 'dot-url'):
            with self.assertRaisesRegex(RuntimeError, 'one-time'):
                dot.load()
            dot.target.write_text('https://chatgpt.com/dots/abc\n')
            dot.load()
            self.assertEqual(dot.url, 'https://chatgpt.com/dots/abc')
        self.assertTrue(dot.owns('https://chatgpt.com/dots/abc'))
        self.assertFalse(dot.owns('https://chatgpt.com.evil.test/dots/abc'))
        async with async_playwright() as playwright:
            context = await launch(playwright, dot, hidden=True)
            page = await context.new_page()
            body = PAGE.replace('Start voice call', 'Start call')
            await page.route('**/*', lambda route: route.fulfill(body=body, content_type='text/html'))
            await page.add_init_script(script=dot.script())
            await page.goto('https://chatgpt.com/dots/abc')
            self.assertIsNotNone(await dot.start(page))
            self.assertIsNone(await dot.end(page))
            await page.evaluate('window.lucyDotOutput = async () => {}; window.lucyDotAudio.arm()')
            await (await dot.start(page)).click()
            await pv.wait_for(dot.end, page)
            self.assertTrue(await page.evaluate('window.lucyDotAudio.microphoneOpened()'))
            await page.goto('https://chatgpt.com/other')
            self.assertIsNone(await dot.start(page))
            await context.close()

    async def checked_site(self):
        """A Dot site that asks for a person until the check is answered, and remembers the answer in a cookie."""
        site = types.SimpleNamespace(answered=False, forget=False, loads=[], bridge=set(), body=PAGE.replace('Start voice call', 'Start call'))

        class Handler(http.server.BaseHTTPRequestHandler):
            def do_GET(self):
                person = 'person=yes' in (self.headers.get('cookie') or '')
                status, body, cookie = 200, 'ok', ''
                if self.path.startswith('/answer'):
                    site.bridge.add(self.path.split('=')[1])
                    status = 200 if site.answered else 403
                    cookie = 'person=yes; Max-Age=9999; Path=/' if site.answered else ''
                elif self.path.startswith('/dots/'):
                    site.loads.append('dot' if person else 'check')
                    body = site.body if person else CHECK
                    if person and site.forget:
                        cookie = 'person=; Max-Age=0; Path=/'
                self.send_response(status)
                self.send_header('content-type', 'text/html; charset=utf-8')
                if cookie:
                    self.send_header('set-cookie', cookie)
                self.end_headers()
                self.wfile.write(body.encode())

            def log_message(self, *_):
                pass

        server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.shutdown)
        folder = Path(tempfile.mkdtemp(prefix='dot-state-'))
        for owner, name, value in ((dv, 'ORIGIN', f'http://127.0.0.1:{server.server_port}'), (dv.Dot, 'target', folder / 'dot-url'),
                                   (dv.Dot, 'setup_pid', folder / 'dot-setup.pid'), (dv.Dot, 'profile', folder / 'chrome'), (pc, 'BUTTON_SECONDS', 4)):
            patch = mock.patch.object(owner, name, value)
            patch.start()
            self.addCleanup(patch.stop)
        self.chrome = await asyncio.to_thread(find_test_chrome)
        site.joined = []
        enter = pc.Visit.enter

        async def counted(visit):
            site.joined.append(site.loads[-1])
            await enter(visit)
        patch = mock.patch.object(pc.Visit, 'enter', counted)
        patch.start()
        self.addCleanup(patch.stop)
        return site

    async def tend_until(self, browser, state, turns=15):
        for _ in range(turns):
            await browser._tend()
            if browser.state == state:
                return
            await asyncio.sleep(0.3)
        self.fail(f'{browser.state} instead of {state}')

    async def test_dot_setup_leaves_the_check_to_the_user_and_the_gateway_is_not_asked_again(self):
        site = await self.checked_site()
        site.body = '<!doctype html><title>Dots</title><h1>Pick one</h1>'
        setup = asyncio.create_task(dv.setup(plain(dv.Dot.profile, self.chrome)))
        await until(lambda: site.bridge)
        await asyncio.sleep(2.5)
        self.assertEqual((site.loads, setup.done()), (['check'], False), 'the check is not reloaded or answered for the user')
        site.answered = True
        await until(lambda: 'dot' in site.loads)
        self.assertNotIn('check', site.joined, 'nothing attaches to Chrome while it asks')
        self.assertEqual(site.bridge, {'undefinedundefined'}, 'nothing of the bridge is in the page while it asks')
        await asyncio.sleep(3)
        self.assertFalse(setup.done(), 'a page without a call button is not a Dot to call')
        site.body = PAGE.replace('Start voice call', 'Start call')
        other = plain(dv.Dot.profile, self.chrome)
        other.port = json.loads((dv.Dot.profile / 'dsh-chrome.json').read_text())['port']
        visit = pc.Visit(other, dv.Dot())
        await visit.enter()
        await visit.context.pages[0].goto(dv.ORIGIN + '/dots/abc')  # the user opens a Dot
        await visit.leave()
        await asyncio.wait_for(setup, 20)
        self.assertEqual(dv.Dot.target.read_text().strip(), dv.ORIGIN + '/dots/abc')
        self.assertFalse(dv.Dot.setup_pid.exists())
        self.assertEqual(await other.tabs(), [], 'its Chrome is closed')

        site.loads.clear()
        browser = pc.VisitedBrowser(dv.Dot(), plain(dv.Dot.profile, self.chrome))
        try:
            await self.tend_until(browser, 'window')
            for _ in range(2):
                heard = []
                voice = pv.PageVoice(browser, heard.append)
                await voice.connect()
                self.assertGreater(strength(await self.talk(voice, heard), 440), 0.8)
                await voice.close()
                await voice.releasing
                await self.tend_until(browser, 'window')
            self.assertEqual(site.loads, ['dot'] * 4, 'opened, joined, and once after each call; never a check')
        finally:
            await browser.shutdown()

    async def test_dot_asks_the_user_when_the_check_comes_back_and_stops_when_it_never_ends(self):
        site = await self.checked_site()
        dv.Dot.target.write_text(dv.ORIGIN + '/dots/abc\n')
        browser = pc.VisitedBrowser(dv.Dot(), plain(dv.Dot.profile, self.chrome))
        try:
            await browser._tend()
            await browser._tend()
            self.assertEqual((browser.state, browser.visit, site.joined), ('signin', None, []), 'nothing attaches while the user is needed')
            with self.assertRaisesRegex(RuntimeError, 'sign in'):
                await pv.PageVoice(browser, print).connect()
            site.answered = True
            await self.tend_until(browser, 'window')
            self.assertEqual(site.bridge, {'undefinedundefined'})

            site.forget = True  # from now on every load brings the check back
            await browser.page.goto(dv.ORIGIN + '/dots/abc')
            browser.checked = 0.0
            with mock.patch.object(pc, 'FRESH_SECONDS', -1):
                await browser.page.reload()
                await self.tend_until(browser, 'blocked', 40)
            self.assertEqual(await browser.chrome.tabs(), [], 'the user is not asked for ever')
            loads = len(site.loads)
            await browser._tend()
            self.assertEqual(len(site.loads), loads)
            with self.assertRaisesRegex(RuntimeError, 'human check'):
                await pv.PageVoice(browser, print).connect()
            dv.Dot.setup_pid.write_text(str(os.getpid()))
            await browser._tend()
            self.assertEqual((browser.state, browser.checks), ('setup', 0), 'the setup starts afresh')
        finally:
            await browser.shutdown()

    async def test_a_window_the_user_closed_stays_closed_and_a_lost_chrome_is_replaced(self):
        site = await self.checked_site()
        dv.Dot.target.write_text(dv.ORIGIN + '/dots/abc\n')
        lost = plain(dv.Dot.profile, self.chrome)
        site.answered = True
        await lost.start(dv.ORIGIN + '/dots/abc')
        browser = pc.VisitedBrowser(dv.Dot(), plain(dv.Dot.profile, self.chrome))
        try:
            await self.tend_until(browser, 'window')
            self.assertIsNotNone(lost.child.poll(), 'a Chrome left by a crash does not block the profile')
            await browser.chrome.quit()  # the user quits it: the next call must still find a page
            await asyncio.sleep(0.5)
            await self.tend_until(browser, 'window')
            self.assertTrue(browser._alive())
            await browser._hand_over()
            await browser.chrome.quit()
            loads = len(site.loads)
            for _ in range(3):
                await browser._tend()
            self.assertEqual((browser.state, len(site.loads)), ('signin', loads))
        finally:
            await browser.shutdown()

    async def test_setup_learns_both_buttons_from_two_clicks(self):
        from playwright.async_api import async_playwright

        async with async_playwright() as playwright:
            context = await playwright.chromium.launch_persistent_context(
                tempfile.mkdtemp(prefix='muse-teach-'), headless=True, executable_path=os.environ.get('LUCY_TEST_CHROME') or None,
                args=['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', *OFFLINE], viewport={'width': 1000, 'height': 700})
            task = asyncio.create_task(mv.teach(context, self.url))
            try:
                page = context.pages[0]
                dial = page.get_by_label('Start voice call')
                await dial.wait_for()
                await page.locator('#log').click()  # before recording starts, clicks mean nothing
                await page.get_by_text('开始记录').click()
                await page.reload()
                await dial.click()
                await page.get_by_label('End call').click()
                target = await asyncio.wait_for(task, 10)
            finally:
                task.cancel()
                await context.close()
        self.assertEqual(target['url'], self.url)
        self.assertEqual((target['start']['label'], target['end']['label']), ('Start voice call', 'End call'))
        self.assertNotIn('css', target['start'], 'both buttons sit in the same place, so the place is no help')
        self.assertNotIn('text', target['end'], 'a running timer is not a name')

    async def test_buttons_that_cannot_be_told_apart_and_plain_http_are_refused(self):
        with self.assertRaisesRegex(ValueError, 'look the same'):
            mv.make_target('https://x.test/', {'css': 'button'}, {'css': 'button'})
        with self.assertRaisesRegex(ValueError, 'https'):
            mv.make_target('http://x.test/', {'label': 'a'}, {'label': 'b'})

    async def test_an_outgoing_call_reads_the_message_then_connects(self):
        self.save()
        sent, calls, told = [], [], []

        class Phone:
            def __init__(self, _):
                self.on_update = lambda *_: (lambda f: f)

            async def play(self, *_):
                calls.append('ring')

            async def record(self, *_):
                calls.append('record')

            async def send_frame(self, _chat, _device, chunk):
                sent.append(chunk)

            async def leave_call(self, _chat):
                calls.append('leave')

        fake = lambda name, **attrs: mock.patch.dict(sys.modules, {name: types.SimpleNamespace(__name__=name, **attrs)})
        any_ = lambda *_, **__: mock.MagicMock()
        errors = {n: type(n, (Exception,), {}) for n in ('CallBusy', 'CallDeclined', 'CallDiscarded', 'TimedOutAnswer')}
        user = types.SimpleNamespace(get_users=mock.AsyncMock())
        env = {'INCOMING_VOICE': 'muse', 'DSH_VOICE_BRIDGE_TOKEN': 't', 'TG_API_ID': '1', 'TG_API_HASH': 'h'}
        types_ = {n: mock.MagicMock() for n in ('CallConfig', 'ChatUpdate', 'Device', 'Direction', 'ExternalMedia', 'MediaStream', 'RecordStream', 'StreamFrames')}
        with mock.patch.dict(os.environ, env), fake('aiohttp', ClientSession=any_, ClientTimeout=any_), fake('pyrogram', Client=lambda *_, **__: user), \
                fake('pytgcalls', PyTgCalls=Phone, idle=any_, filters=mock.MagicMock()), fake('pytgcalls.filters'), fake('pytgcalls.exceptions', **errors), \
                fake('pytgcalls.types', **types_), fake('pytgcalls.types.raw', AudioParameters=any_):
            sys.modules.pop('telegram_gateway', None)
            import telegram_gateway as gateway

        async def bridge(path, body):
            told.append((path, body.get('outcome')))
            return {'allowed': True, 'speech': '你好。'} if path == 'call/start' else {}

        gateway.page_browser = pv.ResidentBrowser(mv.Muse(), launch)
        message = b''.join(tone(i, 1000) for i in range(80))
        with mock.patch.object(gateway, 'bridge', bridge), mock.patch.object(gateway, 'speech', mock.AsyncMock(return_value=message)) as spoken:
            try:
                await gateway.place_call({'id': 'j', 'userId': '42'})
                session = gateway.sessions[42]
                spoken.assert_awaited_once_with('你好。')
                self.assertEqual(calls, ['ring', 'record'])
                self.assertIn(('outbound/report', 'answered'), told)
                await until(lambda: session.page and session.page.ready)
                self.assertGreater(strength(b''.join(f for f in sent if any(f))[:RATE], 1000), 0.8, 'the message comes first, complete')
                self.assertGreaterEqual(sum(1 for f in sent if any(f)), 79)
                sent.clear()
                await self.speak(session.push_caller_audio)
                self.assertGreater(strength(b''.join(sent)[-RATE:], 440), 0.8, 'then Muse is on the line')
                await session.close()
                await session.page.releasing
                self.assertIn('leave', calls)
                self.assertEqual(gateway.sessions, {})
            finally:
                await gateway.page_browser.shutdown()

    async def test_speech_uses_the_language_and_falls_back_to_the_default_voice(self):
        folder = Path(tempfile.mkdtemp(prefix='muse-say-'))
        script = folder / 'say'
        script.write_text(f'#!{sys.executable}\nimport sys, wave\na = sys.argv\nopen({str(folder / "log")!r}, "a").write(" ".join(a[1:3]) + "|" + sys.stdin.read() + "\\n")\nif "-v" in a: sys.exit(1)\nw = wave.open(a[a.index("-o") + 1], "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(48000); w.writeframes(b"\\1\\0" * 480); w.close()\n')
        script.chmod(0o755)
        with mock.patch.object(mv, 'SAY', str(script)):
            self.assertEqual(len(await mv.speech('-v 你好')), 960)
        self.assertEqual([line.split('|')[1] for line in (folder / 'log').read_text().splitlines()], ['-v 你好'] * 3)
        with mock.patch.object(mv, 'SAY', '/nowhere/say'):
            self.assertEqual(await mv.speech('hi'), b'')


if __name__ == '__main__':
    unittest.main()
