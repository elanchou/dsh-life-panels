"""Muse on the web as the voice of a Telegram call.

Which page to open and which buttons to press is learned once with --setup, by watching the user press them, so nothing
about the page is hard-coded here. page_voice.py runs the calls.
"""

import asyncio
import json
import os
import re
import sys
import tempfile
import wave
from pathlib import Path
from urllib.parse import urlsplit

from page_voice import open_for_setup

HERE = Path(__file__).parent
KEYS = ('testid', 'label', 'text', 'css')


def origin_of(url):
    parts = urlsplit(url)
    local = parts.hostname in ('127.0.0.1', 'localhost')
    if not parts.netloc or not (parts.scheme == 'https' or (parts.scheme == 'http' and local)):
        raise ValueError('The Muse page must be an https page.')
    return f'{parts.scheme}://{parts.netloc}'


def make_target(url, start, end):
    """What is stored after setup. A trait both buttons share cannot tell them apart, so it is left out."""
    origin_of(url)
    pair = []
    for own, other in ((start, end), (end, start)):
        pair.append({k: own[k] for k in KEYS if own.get(k) and own.get(k) != other.get(k)})
    if not all(pair):
        raise ValueError('The dial and hang-up buttons look the same to the bridge.')
    return {'url': url, 'start': pair[0], 'end': pair[1]}


def locators(page, hint):
    """Ways to find a taught button, the most lasting one first. The position on the page is the last resort."""
    if hint.get('testid'):
        yield page.locator(f'[data-testid={json.dumps(hint["testid"], ensure_ascii=False)}]')
    if hint.get('label'):
        yield page.locator(f'[aria-label={json.dumps(hint["label"], ensure_ascii=False)}]')
    if hint.get('text'):
        words = r'\s+'.join(re.escape(word) for word in hint['text'].split())
        yield page.locator('button,[role=button],[role=switch],a').filter(has_text=re.compile(rf'^\s*{words}\s*$'))
    if hint.get('css') and not (hint.get('label') or hint.get('text')):
        yield page.locator(hint['css'])


async def visible(page, hint):
    for locator in locators(page, hint):
        found = locator.filter(visible=True).first
        if await found.count():
            return found
    return None


class Muse:
    name = 'Muse'
    profile = HERE / 'muse-chrome'
    target = HERE / 'muse-target.json'
    setup_pid = HERE / 'muse-setup.pid'
    browser_options = {'no_viewport': True}
    url = ''
    taught = None

    def load(self):
        if not self.target.is_file():
            raise RuntimeError('Muse is not set up. Run muse_voice.py --setup.')
        self.taught = json.loads(self.target.read_text(encoding='utf-8'))
        self.url = self.taught['url']

    def script(self):
        site = json.dumps({'origin': origin_of(self.url), 'path': '/', 'pageSound': True})
        return '{ const LUCY_SITE = %s;\n%s\n}' % (site, (HERE / 'dot_audio.js').read_text(encoding='utf-8'))

    def owns(self, url):
        return url.startswith(origin_of(self.url) + '/')

    async def start(self, page):
        return await visible(page, self.taught['start'])

    async def end(self, page):
        return await visible(page, self.taught['end'])


# ---- Reading a message out before the page joins: macOS speech, so no cloud voice is needed ----

SAY = '/usr/bin/say'
SAY_VOICES = {'zh': ['Tingting', 'Ting-Ting'], 'en': ['Samantha']}


def read_pcm(path, rate=48000):
    with wave.open(str(path), 'rb') as clip:
        if (clip.getnchannels(), clip.getsampwidth(), clip.getframerate()) != (1, 2, rate):
            return b''
        return clip.readframes(clip.getnframes())


async def speech(text):
    """The text as 48 kHz mono PCM, or nothing when this computer cannot speak it."""
    if not text or not os.path.exists(SAY):
        return b''
    voices = SAY_VOICES['zh' if re.search('[\u4e00-\u9fff]', text) else 'en']
    with tempfile.TemporaryDirectory() as folder:
        out = Path(folder) / 'say.wav'
        for voice in [*(['-v', name] for name in voices), []]:
            process = await asyncio.create_subprocess_exec(
                SAY, *voice, '--file-format=WAVE', '--data-format=LEI16@48000', '-o', str(out), '-f', '-',
                stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.DEVNULL, stderr=asyncio.subprocess.DEVNULL,
            )
            try:
                await asyncio.wait_for(process.communicate(text.encode('utf-8')), timeout=30)
            except asyncio.TimeoutError:
                process.kill()
                await process.wait()
                return b''
            if process.returncode == 0 and out.exists():
                return read_pcm(out)
    return b''


# ---- One-time setup ----

async def teach(context, url=None):
    """Let the user press both buttons once; returns the target to store."""
    state = {'at': 'open'}
    hints = {}
    done = asyncio.get_running_loop().create_future()

    def on_teach(source, message):
        if source['frame'] != source['page'].main_frame:
            return None
        step = message.get('step')
        if step == 'at' and message.get('at') in ('open', 'start'):
            state['at'] = message['at']
            hints.clear()
        elif step in ('start', 'end') and step == state['at']:
            hints[step] = {k: str(message.get('hint', {}).get(k) or '')[:500] for k in KEYS}
            hints.setdefault('url', message.get('url', ''))
            state['at'] = 'end' if step == 'start' else 'done'
            if step == 'end' and not done.done():
                try:
                    done.set_result(make_target(hints['url'], hints['start'], hints['end']))
                except ValueError as error:
                    done.set_exception(error)
        return state['at']

    await context.expose_binding('lucyTeach', on_teach)
    await context.add_init_script(path=HERE / 'muse_teach.js')
    page = context.pages[0] if context.pages else await context.new_page()
    await page.bring_to_front()
    if url:
        await page.goto(url, wait_until='domcontentloaded')
    while not done.done():
        if not context.pages:
            raise RuntimeError('The Chrome window was closed before setup finished.')
        await asyncio.wait({done}, timeout=1)
    return done.result()


async def setup(url=None):
    from playwright.async_api import async_playwright

    if url:
        origin_of(url)
    muse = Muse()
    muse.setup_pid.write_text(str(os.getpid()))
    try:
        async with async_playwright() as playwright:
            context = await open_for_setup(playwright, muse)
            try:
                print('在打开的 Chrome 里登录 Muse，打开能打电话的页面，然后按页面顶部的提示点两下。', flush=True)
                target = await teach(context, url)
                muse.target.touch(mode=0o600)
                muse.target.write_text(json.dumps(target, ensure_ascii=False, indent=2), encoding='utf-8')
                print('设置好了。以后它在后台运行，不需要开着窗口。', flush=True)
                await asyncio.sleep(1.5)
            finally:
                await context.close()
    finally:
        muse.setup_pid.unlink(missing_ok=True)


if __name__ == '__main__':
    if len(sys.argv) not in (2, 3) or sys.argv[1] != '--setup':
        raise SystemExit('Usage: python muse_voice.py --setup [https://page-with-the-dial-button]')
    try:
        asyncio.run(setup(sys.argv[2] if len(sys.argv) == 3 else None))
    except (RuntimeError, ValueError) as problem:
        raise SystemExit(str(problem)) from problem
