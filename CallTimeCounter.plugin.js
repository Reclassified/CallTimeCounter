/**
 * @name CallTimeCounter
 * @author Reclassified,QWERT, KingGamingYT
 * @description Shows how much time you are in a voice chat.
 * @version 1.1.0
 * @source https://github.com/Reclassified/CallTimeCounter
 * @updateUrl https://raw.githubusercontent.com/Reclassified/CallTimeCounter/refs/heads/main/CallTimeCounter.plugin.js
 */

const PLUGIN = "CallTimeCounter";
const { Webpack, DOM, Logger } = BdApi;

// Only depends on one store + DOM lookups by partial class name, so Discord's
// component/class-hash reshuffles don't break the whole plugin on load.
const getVoiceStore = () =>
    Webpack.getStore?.("SelectedChannelStore") ??
    Webpack.getByKeys?.("getVoiceChannelId", "getChannelId");

const TIMER_CLASS = "ctc-voiceTimer";

const CSS = `
    .${TIMER_CLASS} {
        margin-top: 4px;
        font-size: 12px;
        line-height: 16px;
        color: var(--text-muted, var(--text-secondary));
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }
    /* Let the voice panel grow to fit the extra line */
    [class*="rtcConnectionStatus"],
    section[class*="panels"] [class*="connection_"],
    section[class*="panels"] [class*="inner_"] {
        height: fit-content !important;
    }
`;

function format(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const pad = n => String(n).padStart(2, "0");
    return `${pad(h)}:${pad(m)}:${pad(s)}`; // hours keep counting past 24
}

// Find the block under "Voice Connected" that holds the status + channel name.
function findPanelContainer() {
    const status = document.querySelector(
        'section[class*="panels"] [class*="rtcConnectionStatus"], [class*="rtcConnectionStatus"]'
    );
    if (!status) return null;
    // The status element sits next to the channel link; their shared parent is the info block.
    return status.parentElement ?? null;
}

module.exports = class CallTimeCounter {
    start() {
        this.store = getVoiceStore();
        if (!this.store) {
            Logger.error(PLUGIN, "Could not find SelectedChannelStore — Discord changed something.");
            BdApi.UI?.showToast?.(`${PLUGIN}: couldn't find voice store`, { type: "error" });
            return;
        }

        DOM.addStyle(PLUGIN, CSS);

        this.channelId = this.store.getVoiceChannelId();
        this.startTime = this.channelId ? Date.now() : null;
        this.warned = false;

        this.interval = setInterval(() => this.tick(), 1000);
        this.tick();
    }

    tick() {
        const current = this.store.getVoiceChannelId();

        // Joined, left, or moved channels -> reset.
        if (current !== this.channelId) {
            this.channelId = current;
            this.startTime = current ? Date.now() : null;
        }

        const existing = document.querySelector(`.${TIMER_CLASS}`);

        if (!this.startTime) {
            existing?.remove();
            return;
        }

        const container = findPanelContainer();
        if (!container) {
            if (!this.warned) {
                Logger.warn(PLUGIN, "In a call but couldn't find the voice panel in the DOM.");
                this.warned = true;
            }
            return;
        }

        let el = existing;
        if (!el || el.parentElement !== container) {
            existing?.remove();
            el = document.createElement("div");
            el.className = TIMER_CLASS;
            container.appendChild(el);
        }

        el.textContent = `Time elapsed: ${format(Date.now() - this.startTime)}`;
    }

    stop() {
        clearInterval(this.interval);
        this.interval = null;
        document.querySelectorAll(`.${TIMER_CLASS}`).forEach(e => e.remove());
        DOM.removeStyle(PLUGIN);
    }
};
