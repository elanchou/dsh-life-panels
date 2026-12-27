# Voice calls (personal-assistant)

Connects Telegram voice calls to Muse or ChatGPT Dot. That is all this DeepSeek Harness (DSH) plugin does.

```
You <-> Telegram call <-> gateway (py-tgcalls) <-> Muse or Dot in a background Chrome on this Mac
```

- **You call.** Call your second Telegram account; you are talking to Muse or Dot. Hanging up on either side ends the call.
- **It calls you.** Press **Call me**, or have an ElansStack reminder or price alert phone you. macOS reads the reminder out first, then Muse or Dot joins.
- Only your own Telegram account is put through, because Muse and Dot are signed in as you.

## Requirements

- A Mac with Google Chrome, awake and running DSH with the Web GUI, and Python 3.10+.
- A spare Telegram **user** account and its `api_id` / `api_hash` from <https://my.telegram.org>.

> The gateway signs in as a normal Telegram user, not a bot, because bots cannot place or answer calls. Telegram may restrict accounts used this way. Use a dedicated account, never your main one.

## Install

1. Install the bundle from this directory (Plugin Manager, or `install_bundle` with the absolute path). In the [dsh-life-panels](../../README.md) repository run `node scripts/build.mjs` first; it writes `client.js` from `src/client.js`. With ElansStack installed, the page is its "语音通话 / Voice calls" tab instead of a sidebar icon of its own.
2. Store these in the DSH credential store or the environment. The names can be changed through the `*Env` settings.

   | Name | Value |
   |---|---|
   | `DSH_VOICE_BRIDGE_TOKEN` | any long random string, shared by DSH and the gateway |
   | `TG_API_ID` | Telegram api_id |
   | `TG_API_HASH` | Telegram api_hash |

3. In the page's settings choose Muse or Dot and enter your own numeric Telegram user id.
4. The gateway installs its Python packages on the first start. Then sign the spare account in once, in a terminal:

   ```
   ~/.dsh/personal-assistant/worker/.venv/bin/python ~/.dsh/personal-assistant/worker/telegram_gateway.py --login
   ```

   The login is saved as `~/.dsh/personal-assistant/worker/<telegramSession>.session`; keep that file private. In Telegram's privacy settings, both accounts must allow calls from each other.
5. Press **Set up Muse** or **Set up Dot** on the page, once:
   - **Muse:** sign in and open the page that can place a call, press "开始记录" in the bar at the top, then press the page's call button, wait for the call to connect, and press its hang-up button. The address and the two buttons are remembered in `muse-target.json`; if the page changes its layout, do the setup again.
   - **Dot:** pass ChatGPT's human check if it shows one, sign in and open your Dot. The window closes by itself.

## Where the web page runs

You do not need to keep Chrome open. The gateway runs its own copy of Chrome in the background, without a window, with a profile of its own (`muse-chrome`, `dot-chrome`) that keeps the sign-in. A window appears only

- during the setup, and when the sign-in has expired;
- minimized, if the site does not work in a Chrome without a window. For Dot this is always so.

ChatGPT checks whether a person is there. That check is yours to answer: Dot opens in an ordinary Chrome that nothing is attached to, and the gateway joins only once you are signed in and the check is gone. If ChatGPT asks again each time the gateway joins, the page says so and stops opening windows; use Muse then. A VPN or proxy often makes the check appear more often. While Dot runs, its Chrome can be controlled by other programs on this Mac through a local port, as with any Chrome started for debugging. Calls press the buttons for you, which OpenAI may not allow for your account; that is your decision.

The page cannot be shown inside DSH itself. In a browser, DSH could only use an iframe, and a page cannot press buttons in another site's iframe; most sign-in pages refuse to load in one at all. DSH Desktop has a real web view, but it denies the microphone and forgets sign-ins when the app restarts.

## Settings

| Setting | Default | Meaning |
|---|---|---|
| `incomingVoice` | `muse` | Who you talk to: `muse` or `dot` |
| `myTelegramId` | empty | Your Telegram user id. Empty rejects every call |
| `ringTimeoutSeconds` | `45` | How long your phone rings |
| `retries` | `1` | Extra attempts after a missed or busy call, 2 minutes apart |
| `autoStart` | `true` | Start the gateway with the plugin |
| `telegramSession` | `dsh-voice` | Name of the Telegram login file |
| `pythonPath` | empty | Python 3.10+ when it is not on PATH |

## Upgrading from version 1

Version 2 dropped the LiveKit voice agent, the task board and calls about tasks. Your Telegram login is kept, and your account is taken from the old **Call back** or **Allowed callers** setting. `tasks.json` and the agent's `worker/node_modules` in `~/.dsh/personal-assistant` are no longer used and can be deleted. The plugin id and its address still say `livekit-telegram`, so that installed copies keep working.

## Development

`node --test` runs the tests of the DSH half. `test/muse_voice_test.py` runs the bridge against a stand-in page in a real Chromium; it needs `pip install playwright` and `python -m playwright install chromium`.
