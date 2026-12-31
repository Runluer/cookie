const CookieAssistant2 = {};

//Game functions this mod wraps. They are kept here rather than in closures,
//because other mods may rebuild those functions from their source text.
CookieAssistant2.original = {};

CookieAssistant2.name = 'Cookie Assistant 2.0';
CookieAssistant2.version = '0.12.0';

//Public Gist file holding just the latest published version, for example "0.9.23".
//The publish workflow bumps it once a Workshop publish has finished: https://gist.github.com/CheeseonToast/c238325ba5d5fdefd1f58fea3c5e589a
//Empty turns the update check off.
CookieAssistant2.versionUrl = 'https://gist.githubusercontent.com/CheeseonToast/c238325ba5d5fdefd1f58fea3c5e589a/raw';
CookieAssistant2.workshopUrl = 'https://steamcommunity.com/sharedfiles/filedetails/?id=3813871278';
CookieAssistant2.changelogUrl = 'https://steamcommunity.com/sharedfiles/filedetails/changelog/3813871278';
CookieAssistant2.bugReportsUrl = 'https://steamcommunity.com/workshop/filedetails/discussion/3813871278/594069369071523986/';
//How often to check the Gist while the game is open
CookieAssistant2.updateCheckInterval = 10 * 60 * 1000;

//The last game errors, for bug reports. The same error again adds to its count, because errors in the
//game loop come every frame. Started as soon as this file loads, so it misses only what came before.
CookieAssistant2.errorLog = [];
CookieAssistant2.errorLogSize = 20;

//Takes the game's folder out of file paths, and the user name out of any other path,
//so a report shows "mods/workshop/CCSE/main.js" and never "C:/Users/<name>/...".
CookieAssistant2.CleanPaths = function (text) {
    text = String(text || '');
    let app = location.href.replace(/[?#].*$/, '').replace(/[^\/]*\/[^\/]*$/, '');
    let decoded = app;
    try {
        decoded = decodeURI(app);
    } catch (e) {
    }
    let bare = decoded.replace(/^file:\/\/\/?/, '');
    for (const base of [app, decoded, bare, bare.replace(/\//g, '\\')]) {
        if (base.length > 1) {
            text = text.split(base).join('');
        }
    }
    return text.replace(/([\\\/](?:Users|home)[\\\/])[^\\\/\s'"]+/gi, '$1~');
}

CookieAssistant2.LogError = function (message, file, line) {
    message = CookieAssistant2.CleanPaths(message).slice(0, 200);
    file = CookieAssistant2.CleanPaths(file).slice(0, 200);
    line = line || 0;
    let log = CookieAssistant2.errorLog;
    let entry = log.find(e => e.message === message && e.file === file && e.line === line);
    if (entry) {
        entry.count++;
        return;
    }
    log.push({message: message, file: file, line: line, second: Math.round(performance.now() / 1000), count: 1});
    if (log.length > CookieAssistant2.errorLogSize) {
        log.shift();
    }
}

//Listeners, not window.onerror, so the error handlers of other mods stay as they are
window.addEventListener('error', e => CookieAssistant2.LogError(e.message, e.filename, e.lineno));
window.addEventListener('unhandledrejection', e => {
    let reason = e.reason;
    CookieAssistant2.LogError('Unhandled promise rejection: ' + (reason && reason.message ? reason.message : String(reason)), '', 0);
});

//Text written by this mod. The English text is the key; content/lang.js holds the other languages.
//Falls back to the English text when the current language has no translation.
CookieAssistant2.loc = function (text, params) {
    let key = 'CookieAssistant2: ' + text;
    return locStrings[key] ? loc(key, params) : parseLoc(text, params);
}

//Text of a mode button. Modes with gameText reuse the game's own translation.
CookieAssistant2.modeText = function (mode) {
    return mode.gameText ? loc(mode.gameText) : CookieAssistant2.loc(mode.desc, mode.amount);
}


CookieAssistant2.launch = function () {
    CookieAssistant2.defaultConfig = function () {
        return {
            //Enable/disable flag for each function
            flags:
                {
                    autoClickBigCookie: 0,
                    autoClickGoldenCookie: 0,
                    autoClickReindeer: 0,
                    autoClickFortuneNews: 0,
                    autoClickWrinklers: 0,
                    autoSpellOnBuff: 0,
                    autoBuyElderPledge: 0,
                    autoBuyUpgrades: 0,
                    autoBuyBuildings: 0,
                    autoSwitchSeason: 0,
                    autoTrainDragon: 0,
                    autoSetSpirits: 0,
                    autoHarvestSugarLump: 0,
                    autoSellBuilding: 0,
                    autoToggleGoldenSwitch: 0,
                    autoChocolateEgg: 0,
                    autoHireBrokers: 0,
                    grimoireDecimals: 0, //Display only: the Grimoire's magic bar shows two decimal places
                },
            //Set once the "no longer needs CCSE" notice has been shown (new installs never need it)
            ccseNoticeShown: 1,
            //Version that last ran, so an update can say what changed (new installs start on the current one)
            lastVersion: CookieAssistant2.version,
            //Newer version the player pressed "Restart now" for. If the game comes back on an older version, the update did not arrive.
            restartedFor: '',
            //Newer version that the "did not update" popup was shown for, so it shows only once
            notUpdatedShownFor: '',
            //Help text under each feature in the menu. When off, small "i" icons show it on hover instead.
            showHelp: 1,
            //Hover tips on buttons, settings and inputs. Only offered while help is off; the "i" icons always keep theirs.
            showTips: 1,
            //Sections of the menu the player has collapsed, by section id
            collapsed: {},
            //Execution interval of each function
            intervals:
                {
                    autoClickBigCookie: 1,
                    autoClickGoldenCookie: 1,
                    autoClickReindeer: 100,
                    autoClickFortuneNews: 100,
                    autoClickWrinklers: 60000,
                    autoSpellOnBuff: 1000,
                    autoBuyElderPledge: 1000,
                    autoBuyUpgrades: 1000,
                    autoBuyBuildings: 1000,
                    autoSwitchSeason: 1000,
                    autoTrainDragon: 1000,
                    autoSetSpirits: 10000,
                    autoHarvestSugarLump: 60000,
                    autoSellBuilding: 2500,
                    stackDevastation: 250, //Used by the Godzamok Assistant instead of autoSellBuilding while Stack Devastation is on
                    autoToggleGoldenSwitch: 500,
                    autoHireBrokers: 1000,
                },
            //Special settings for each function CheckConfig. I don't go deeper than this because there is a limit.
            particular:
                {
                    dragon:
                        {
                            aura1: 0,
                            aura2: 0,
                            buyBack: 1, //Buy the buildings a sacrifice needs, and buy back the ones it took
                        },
                    spell:
                        {
                            mode: 0, //mp condition
                            mode2: 0, //buff count condition
                        },
                    upgrades:
                        {
                            mode: 0,
                        },
                    buildings:
                        {
                            mode: 0,
                            amount: 1, //Custom amount for "Buy" mode. Values below 1 are treated as 1.
                            skip: [], //Ids of the buildings AutoBuy never buys
                            max: {}, //The most AutoBuy buys up to, by building id. A building that is not in here has no max.
                        },
                    spirits:
                        {
                            slot1: 0,
                            slot2: 1,
                            slot3: 2,
                        },
                    golden:
                        {
                            mode: 0,
                        },
                    bigCookie:
                        {
                            isMute: 1,
                            mode: 0,
                        },
                    sell:
                        {
                            isAfterSell: [], //Retains flag indicating whether it is sold or not (so that it will work even if you drop the game while it is running)
                            target: [],
                            amount: [],
                            activate_mode: [],
                            after_mode: [],
                            sell_mode: [],
                            sold: [], //How many each config actually sold, so buy-back puts back the same number
                            stack: 0, //Keep selling and buying back while Devastation is active: each sale adds to the same Devastation
                            once: 0, //Sell once per run of the "When" buffs: no new sale until they have ended
                            //Simple setup: one list of buildings sold under one rule, instead of a config per building
                            simple: 1,
                            simpleTargets: [], //Ids of the buildings to sell
                            simpleWhen: 0, //One of CookieAssistant2.simpleSellWhen
                            simpleBuyBack: 1,
                            simpleKeepOne: 0, //Sell all but one of each building
                            simpleAfterSell: [], //Same as isAfterSell and sold, by building id
                            simpleSold: [],
                        },
                    wrinkler:
                        {
                            mode: 0,
                            when: 0, //When to pop
                            amount: 3600, //For the "eaten" condition: seconds of cookie production a wrinkler must have eaten
                        },
                    goldenSwitch:
                        {
                            enable: 0,
                            disable: 0,
                        },
                    season:
                        {
                            order: [4, 1, 2, 3], //The seasons to cycle through, in order, by their index in modes.season
                            afterComplete: -1, //Season to stay in once all upgrades are bought: -1 for the last one in order, or an index in modes.season
                            hadCovenant: null, //Whether Elder Covenant was owned before Halloween revoked it, so it can be put back: null when nothing is to put back
                        },
                }
        };
    }

    //Building buy/sell sounds are muted while auto-sell is on
    CookieAssistant2.isQuietTrade = false;
    CookieAssistant2.QuietTrade = function (func, building, args) {
        let wasQuiet = CookieAssistant2.isQuietTrade;
        CookieAssistant2.isQuietTrade = !!CookieAssistant2.config.flags.autoSellBuilding;
        try {
            return func.apply(building, args);
        } finally {
            CookieAssistant2.isQuietTrade = wasQuiet;
        }
    }

    //Magic cut (not rounded) to two decimal places, so 99.999 never shows as the 100.00 that a spell may need
    CookieAssistant2.MagicText = function (magic) {
        return (Math.floor(magic * 100 + 1e-9) / 100).toFixed(2);
    }

    CookieAssistant2.DrawGrimoireDecimals = function () {
        if (!CookieAssistant2.config.flags.grimoireDecimals || Game.drawT % 5 !== 0) {
            return;
        }
        let tower = Game.ObjectsById[7];
        let grimoire = tower.minigame;
        if (!tower.minigameLoaded || !grimoire || !grimoire.magicBarTextL || !tower.onMinigame || tower.muted || Game.onMenu) {
            return;
        }
        //The game's text is "magic/max", then " (+x/s)" while the bar is not full
        let text = grimoire.magicBarTextL.innerHTML;
        let rest = text.indexOf(' ') === -1 ? '' : text.slice(text.indexOf(' '));
        grimoire.magicBarTextL.innerHTML = CookieAssistant2.MagicText(grimoire.magic) + '/' + CookieAssistant2.MagicText(grimoire.magicM) + rest;
    }

    CookieAssistant2.init = function () {
        CookieAssistant2.isLoaded = 1;
        CookieAssistant2.restoreDefaultConfig(1);
        CookieAssistant2.ReplaceGameMenu();

        //Large cookie SE mute
        CookieAssistant2.original.playCookieClickSound = Game.playCookieClickSound;
        Game.playCookieClickSound = function () {
            if (!CookieAssistant2.config.particular.bigCookie.isMute) {
                CookieAssistant2.original.playCookieClickSound.apply(this, arguments);
            }
        };

        //SE mute for building purchases and sales while auto-sell is on
        CookieAssistant2.original.PlaySound = PlaySound;
        PlaySound = function (url) {
            if (CookieAssistant2.isQuietTrade && /^snd\/(buy|sell)[1-4]\.mp3$/.test(url)) {
                return 0;
            }
            return CookieAssistant2.original.PlaySound.apply(this, arguments);
        };
        CookieAssistant2.original.buy = {};
        CookieAssistant2.original.sell = {};
        for (const objectName of Object.keys(Game.Objects)) {
            CookieAssistant2.original.buy[objectName] = Game.Objects[objectName].buy;
            Game.Objects[objectName].buy = function () {
                return CookieAssistant2.QuietTrade(CookieAssistant2.original.buy[this.name], this, arguments);
            };
            CookieAssistant2.original.sell[objectName] = Game.Objects[objectName].sell;
            Game.Objects[objectName].sell = function () {
                return CookieAssistant2.QuietTrade(CookieAssistant2.original.sell[this.name], this, arguments);
            };
        }

        //ChocolateEgg automatic purchase
        CookieAssistant2.original.Ascend = Game.Ascend;
        Game.Ascend = function (bypass) {
            if (bypass) {
                CookieAssistant2.OnPreAscend();
            }
            CookieAssistant2.original.Ascend.apply(this, arguments);
        };

        //Two decimal places in the Grimoire's magic bar. The game writes the bar text every 5 draw frames,
        //and the draw hook runs after it on the same frame, so only the magic part of the game's text is replaced.
        Game.registerHook('draw', CookieAssistant2.DrawGrimoireDecimals);

        //Sections of the menu whose interval boxes are showing, by section id. Not saved: they start hidden.
        CookieAssistant2.showIntervals = {};
        //Settings drawn by the menu as a choice button, by their path, for the handlers of those buttons
        CookieAssistant2.menuChoices = {};
        CookieAssistant2.isAfterSpellcast = false;

        CookieAssistant2.intervalHandles =
            {
                autoClickBigCookie: null,
                autoClickGoldenCookie: null,
                autoClickReindeer: null,
                autoClickFortuneNews: null,
                autoClickWrinklers: null,
                autoSpellOnBuff: null,
                autoBuyElderPledge: null,
                autoBuyUpgrades: null,
                autoBuyBuildings: null,
                autoSwitchSeason: null,
                autoTrainDragon: null,
                autoSetSpirits: null,
                autoHarvestSugarLump: null,
                autoSellBuilding: null,
                autoToggleGoldenSwitch: null,
            }

        CookieAssistant2.modes =
            {
                spell:
                    {
                        0:
                            {
                                desc: "Magic Meter is minimum to cast",
                            },
                        1:
                            {
                                desc: "Magic Meter is full",
                            }
                    },
                spell_buff:
                    {
                        0:
                            {
                                count: 1,
                                desc: "Have one buff",
                            },
                        1:
                            {
                                count: 2,
                                desc: "Have two or more buffs",
                            }
                    },
                upgrades:
                    {
                        0:
                            {
                                desc: "All Upgrades (includes Researches)",
                            },
                        1:
                            {
                                desc: "All Upgrades except Researches",
                            },
                        2:
                            {
                                desc: `All Upgrades that don't cause "Grandmapocalypse"`,
                            },
                    },
                buildings:
                    {
                        0:
                            {
                                amount: 10,
                                desc: "Buy every %1",
                            },
                        1:
                            {
                                amount: 50,
                                desc: "Buy every %1",
                            },
                        2:
                            {
                                amount: 100,
                                desc: "Buy every %1",
                            },
                        3:
                            {
                                isCustom: true, //Amount comes from the input box
                                gameText: "Buy",
                            },
                        4:
                            {
                                isMax: true, //As many as can be afforded
                                desc: "Max",
                            }
                    },
                golden:
                    {
                        0:
                            {
                                desc: "Golden Cookie including Wrath Cookie"
                            },
                        1:
                            {
                                desc: "Ignore Wrath Cookie"
                            }
                    },
                sell_buildings: //Conditions for triggering automatic building sale
                    {
                        0:
                            {
                                desc: "Have one buff",
                            },
                        1:
                            {
                                desc: "Have two or more buffs",
                            },
                        2:
                            {
                                desc: "Have click buff",
                            },
                        3:
                            {
                                desc: "Have two or more buffs including click buff",
                            },
                        4:
                            {
                                desc: "After auto-spell cast",
                            },
                        5:
                            {
                                desc: "Always"
                            },
                        6:
                            {
                                desc: "Have three or more buffs",
                            },
                        7:
                            {
                                desc: "Have three or more buffs including click buff",
                            },
                    },
                sell_buildings_mode:
                    {
                        0:
                            {
                                desc: "All",
                            },
                        1:
                            {
                                desc: "Set",
                            },
                        2:
                            {
                                desc: "Percentage",
                            },
                    },
                sell_buildings_after: //Behavior after automatic building sale
                    {
                        0:
                            {
                                desc: "Buy back the amount sold",
                            },
                        1:
                            {
                                desc: "Spell cast if can, and buy back",
                            },
                        2:
                            {
                                desc: "Do nothing",
                            },
                    },
                wrinkler:
                    {
                        0:
                            {
                                desc: "All Type",
                            },
                        1:
                            {
                                desc: "Except Shiny Wrinkler"
                            },
                    },
                wrinkler_when:
                    {
                        0:
                            {
                                desc: "As soon as they feed",
                            },
                        1:
                            {
                                isEaten: true, //Amount comes from the input box
                                desc: "Once they have eaten enough",
                            },
                    },
                bigCookie:
                    {
                        0:
                            {
                                desc: "Always",
                            },
                        1:
                            {
                                desc: "Have any click buff"
                            },
                        2:
                            {
                                desc: "Have one buff"
                            },
                        3:
                            {
                                desc: "Have two or more buffs"
                            }
                    },
                goldenSwitch_enable:
                    {
                        0:
                            {
                                desc: "Have one buff"
                            },
                        1:
                            {
                                desc: "Have two or more buffs"
                            },
                        2:
                            {
                                desc: "Have click buff",
                            },
                        3:
                            {
                                desc: "Have two or more buffs including click buff",
                            },
                    },
                goldenSwitch_disable:
                    {
                        0:
                            {
                                desc: "No buffs"
                            },
                        1:
                            {
                                desc: "No click buffs"
                            },
                    },
                season:
                    {
                        0:
                            {
                                desc: "None",
                                season: "",
                            },
                        1:
                            {
                                gameText: "Christmas",
                                season: "christmas",
                            },
                        2:
                            {
                                gameText: "Easter",
                                season: "easter",
                            },
                        3:
                            {
                                gameText: "Halloween",
                                season: "halloween",
                            },
                        4:
                            {
                                gameText: "Valentine's day",
                                season: "valentines",
                            },
                        5:
                            {
                                gameText: "Business day",
                                season: "fools",
                            },
                    },
            }

        CookieAssistant2.actions =
            {
                autoClickBigCookie: () => {
                    CookieAssistant2.intervalHandles.autoClickBigCookie = setInterval(
                        () => {
                            //Do not run for the first second because the BGM will be strange.
                            if (Game.T < Game.fps) {
                                return;
                            }
                            //Stops working during reincarnation
                            if (Game.OnAscend) {
                                return;
                            }

                            let buffCount = 0;
                            let clickBuffCount = 0;
                            for (let i in Game.buffs) {
                                switch (Game.buffs[i].type.name) {
                                    case "dragonflight":
                                    case "click frenzy":
                                        clickBuffCount++;
                                        buffCount++;
                                        break;
                                    case "dragon harvest":
                                    case "frenzy":
                                    case "blood frenzy": //elder frenzy (x666)
                                    case "sugar frenzy":
                                    case "building buff":
                                    case "devastation":
                                        buffCount++;
                                        break;
                                    case "cursed finger":
                                    default:
                                        break;
                                }
                            }
                            let mode = CookieAssistant2.config.particular.bigCookie.mode;
                            let isMode0 = mode === 0;
                            let isMode1 = mode === 1 && clickBuffCount >= 1;
                            let isMode2 = mode === 2 && buffCount >= 1;
                            let isMode3 = mode === 3 && buffCount >= 2;
                            if (isMode0 || isMode1 || isMode2 || isMode3) {
                                bigCookie.click(); //Look into why this works
                                Game.lastClick = 0;
                            }
                        },
                        CookieAssistant2.config.intervals.autoClickBigCookie
                    )
                },
                autoClickGoldenCookie: () => {
                    CookieAssistant2.intervalHandles.autoClickGoldenCookie = setInterval(
                        () => {
                            Game.shimmers
                                .filter(shimmer => shimmer.type === "golden")
                                .filter(shimmer => !(CookieAssistant2.config.particular.golden.mode === 1 && shimmer.wrath !== 0))
                                .forEach(shimmer => shimmer.pop())
                        },
                        CookieAssistant2.config.intervals.autoClickGoldenCookie
                    )
                },
                autoClickReindeer: () => {
                    CookieAssistant2.intervalHandles.autoClickReindeer = setInterval(
                        () => {
                            Game.shimmers
                                .filter(shimmer => shimmer.type === "reindeer")
                                .forEach(shimmer => shimmer.pop())
                        },
                        CookieAssistant2.config.intervals.autoClickReindeer
                    )
                },
                autoClickFortuneNews: () => {
                    CookieAssistant2.intervalHandles.autoClickFortuneNews = setInterval(
                        () => {
                            if (Game.TickerEffect && Game.TickerEffect.type === 'fortune') {
                                Game.tickerL.click();
                            }
                        },
                        CookieAssistant2.config.intervals.autoClickFortuneNews
                    )
                },
                autoSpellOnBuff: () => {
                    CookieAssistant2.intervalHandles.autoSpellOnBuff = setInterval(
                        () => {
                            //The Grimoire is missing until Wizard towers have a level, and loads after the mod
                            let grimoire = Game.ObjectsById[7].minigame;
                            if (grimoire === undefined || !Game.ObjectsById[7].minigameLoaded) {
                                return;
                            }
                            let buffCount = 0;
                            for (let i in Game.buffs) {
                                switch (Game.buffs[i].type.name) {
                                    case "frenzy":
                                    case "blood frenzy": //elder frenzy (x666)
                                    case "dragon harvest":
                                    case "click frenzy":
                                    case "dragonflight":
                                    case "sugar frenzy":
                                    case "building buff":
                                        buffCount++;
                                        break;
                                    case "cursed finger": //Although it is a positive buff, it is ignored because the buffs are incompatible with each other.
                                    case "devastation": //Since Devastation wants to be triggered by the MOD side, it ignores anything that is caused spontaneously by the user.
                                    default:
                                        break;
                                }
                            }
                            let spell = grimoire.spells['hand of fate'];
                            let cost;
                            switch (CookieAssistant2.config.particular.spell.mode) {
                                case 0: //Minimum MP required
                                    cost = grimoire.getSpellCost(spell); //Includes the Supreme Intellect aura
                                    break;
                                case 1: //Full MP recovery
                                default:
                                    cost = grimoire.magicM;
                                    break;
                            }
                            if (cost <= Math.floor(grimoire.magic) && buffCount >= CookieAssistant2.modes.spell_buff[CookieAssistant2.config.particular.spell.mode2].count) {
                                grimoire.castSpell(spell);
                                CookieAssistant2.isAfterSpellcast = true;
                                setTimeout(() => {
                                    if (CookieAssistant2.isAfterSpellcast) {
                                        CookieAssistant2.isAfterSpellcast = false;
                                    }
                                }, 3000);
                            }
                        },
                        CookieAssistant2.config.intervals.autoSpellOnBuff
                    )
                },
                autoClickWrinklers: () => {
                    CookieAssistant2.intervalHandles.autoClickWrinklers = setInterval(
                        () => {
                            let wrinklerConfig = CookieAssistant2.config.particular.wrinkler;
                            //Cookies a wrinkler must have eaten first. Uses production without buffs, so a frenzy doesn't move the goal.
                            let minSucked = 0;
                            if (CookieAssistant2.modes.wrinkler_when[wrinklerConfig.when].isEaten) {
                                minSucked = Game.unbuffedCps * wrinklerConfig.amount;
                            }
                            Game.wrinklers.forEach(wrinkler => {
                                if (wrinkler.close === 1) {
                                    if (wrinklerConfig.mode === 1 && wrinkler.type === 1) {
                                        return;
                                    }
                                    if (wrinkler.sucked < minSucked) {
                                        return;
                                    }
                                    wrinkler.hp = 0;
                                }
                            });
                        },
                        CookieAssistant2.config.intervals.autoClickWrinklers
                    )
                },
                autoBuyElderPledge: () => {
                    CookieAssistant2.intervalHandles.autoBuyElderPledge = setInterval(
                        () => {
                            if (!CookieAssistant2.IsPledgePaused() && Game.UpgradesInStore.indexOf(Game.Upgrades["Elder Pledge"]) !== -1) {
                                Game.Upgrades["Elder Pledge"].buy();
                            }
                            //If you're automatically purchasing ElderPledge, you'll probably want to buy a sacrificial rolling pin as well, so check it out here.
                            if (Game.UpgradesInStore.indexOf(Game.Upgrades["Sacrificial rolling pins"]) !== -1) {
                                Game.Upgrades["Sacrificial rolling pins"].buy(1);
                            }
                        },
                        CookieAssistant2.config.intervals.autoBuyElderPledge
                    )
                },
                autoBuyUpgrades: () => {
                    CookieAssistant2.intervalHandles.autoBuyUpgrades = setInterval(
                        () => {
                            for (let i in Game.UpgradesInStore) {
                                let upgrade = Game.UpgradesInStore[i];
                                //Ignore upgrades in the vault
                                if (upgrade.isVaulted()) {
                                    continue;
                                }
                                //Never spend sugar lumps (game 2.058 lets upgrades cost them through priceLumps; older versions don't have it)
                                if (upgrade.priceLumps > 0) {
                                    continue;
                                }
                                //Purchased excluding switches (ElderPledge is also treated as Toggle, so you don't have to think about it)
                                //Sacrifice rolling pins are also bought here without permission.
                                if (upgrade.pool !== "toggle") {
                                    //When in mode excluding research
                                    if (CookieAssistant2.config.particular.upgrades.mode === 1 && upgrade.pool === "tech") {
                                        continue;
                                    }
                                    //When you're in a mode where you don't want to enter the old apocalypse
                                    if (CookieAssistant2.config.particular.upgrades.mode === 2 && upgrade.name === "One mind") {
                                        continue;
                                    }
                                    //When chocolate egg mode is on
                                    if (CookieAssistant2.config.flags.autoChocolateEgg && upgrade.name === "Chocolate egg") {
                                        continue;
                                    }
                                    upgrade.buy(1);
                                }
                            }
                        },
                        CookieAssistant2.config.intervals.autoBuyUpgrades
                    );
                },
                autoSwitchSeason: () => {
                    CookieAssistant2.intervalHandles.autoSwitchSeason = setInterval(
                        () => {
                            let winterSantaRate = Game.GetHowManySantaDrops() / Game.santaDrops.length;
                            let winterReindeerRate = Game.GetHowManyReindeerDrops() / Game.reindeerDrops.length;
                            let halloweenRate = Game.GetHowManyHalloweenDrops() / Game.halloweenDrops.length;
                            let easterRate = Game.GetHowManyEggs() / Game.easterEggs.length;
                            let valentinesRate = Game.GetHowManyHeartDrops() / Game.heartDrops.length;

                            if (Game.season !== "halloween") {
                                CookieAssistant2.RestoreCovenant();
                            }
                            if (Game.season !== CookieAssistant2.noticedSeason) {
                                CookieAssistant2.noticedSeason = Game.season;
                                CookieAssistant2.NotifySeasonNeeds();
                            }

                            if (Game.season === "") {
                                CookieAssistant2.SwitchNextSeason();
                            } else if (Game.season === "valentines") {
                                if (valentinesRate >= 1) {
                                    CookieAssistant2.SwitchNextSeason();
                                }
                            } else if (Game.season === "christmas") {
                                if (winterSantaRate < 1 || Game.santaLevel < 14) {
                                    Game.specialTab = "santa";
                                    Game.ToggleSpecialMenu(true);
                                    Game.UpgradeSanta();
                                    Game.ToggleSpecialMenu(false);
                                }
                                if (winterReindeerRate >= 1 && winterSantaRate >= 1 && Game.santaLevel >= 14) {
                                    CookieAssistant2.SwitchNextSeason();
                                }
                            } else if (Game.season === "easter") {
                                if (easterRate >= 1 || (Game.GetHowManyEggs() === Game.easterEggs.length - 1 && !Game.Has("Chocolate egg"))) {
                                    CookieAssistant2.SwitchNextSeason();
                                }
                            } else if (Game.season === "halloween") {
                                //Elder Pledge auto-buy pauses by itself until the Halloween cookies are collected (IsPledgePaused).
                                if (halloweenRate >= 1) {
                                    //Put Elder Covenant back if it was owned before, then move on
                                    CookieAssistant2.RestoreCovenant();
                                    CookieAssistant2.SwitchNextSeason();
                                    return;
                                }
                                let season = CookieAssistant2.config.particular.season;
                                if (season.hadCovenant === null) {
                                    season.hadCovenant = Game.Has("Elder Covenant") ? 1 : 0;
                                }
                                //If there is time left for the Elder Oath, activate the Elder Oath (to reset the Elder Oath time)
                                if (Game.pledgeT >= 1 && Game.UpgradesInStore.indexOf(Game.Upgrades["Elder Covenant"]) !== -1) {
                                    Game.Upgrades["Elder Covenant"].buy();
                                }
                                //If you can cancel the Elder Covenant, do it (because it is necessary to spawn Wrinkler)
                                if (Game.UpgradesInStore.indexOf(Game.Upgrades["Revoke Elder Covenant"]) !== -1) {
                                    Game.Upgrades["Revoke Elder Covenant"].buy();
                                }
                            }
                        },
                        CookieAssistant2.config.intervals.autoSwitchSeason
                    )
                },
                autoBuyBuildings: () => {
                    CookieAssistant2.intervalHandles.autoBuyBuildings = setInterval(
                        () => {
                            if (Game.AscendTimer > 0 || Game.OnAscend) {
                                return;
                            }
                            //The Godzamok Assistant buys back what it sold first, so AutoBuy doesn't spend those cookies
                            if (CookieAssistant2.IsBuyBackPending()) {
                                return;
                            }
                            let buildingsConfig = CookieAssistant2.config.particular.buildings;
                            let buildingsMode = CookieAssistant2.modes.buildings[buildingsConfig.mode];
                            let amountPerPurchase;
                            if (buildingsMode.isCustom) {
                                amountPerPurchase = parseInt(buildingsConfig.amount);
                            } else {
                                amountPerPurchase = buildingsMode.amount;
                            }
                            //A custom amount of 0, below 0 or not a number can't be bought, so fall back to buying 1 at a time.
                            if (!(amountPerPurchase >= 1)) {
                                amountPerPurchase = 1;
                            }
                            if (buildingsMode.isMax) {
                                CookieAssistant2.BuyMaxBuildings();
                                return;
                            }
                            let skip = buildingsConfig.skip;
                            for (const objectName in Game.Objects) {
                                if (skip.includes(Game.Objects[objectName].id)) {
                                    continue;
                                }
                                let amount = Game.Objects[objectName].amount % amountPerPurchase === 0 ? amountPerPurchase : amountPerPurchase - Game.Objects[objectName].amount % amountPerPurchase;
                                amount = Math.min(amount, CookieAssistant2.GetRoomToMax(Game.Objects[objectName]));
                                if (amount <= 0) {
                                    continue;
                                }
                                if (Game.cookies >= Game.Objects[objectName].getSumPrice(amount)) {
                                    //If you are in sell mode, force it into buy mode.
                                    if (Game.buyMode < 0) {
                                        Game.buyMode = 1;
                                    }
                                    Game.Objects[objectName].buy(amount);
                                }
                            }
                        },
                        CookieAssistant2.config.intervals.autoBuyBuildings
                    );
                },
                autoTrainDragon: () => {
                    CookieAssistant2.intervalHandles.autoTrainDragon = setInterval(
                        () => {
                            //No dragon without the egg (not bought yet, or a Born Again run). The game's UpgradeDragon
                            //does not check for it, so training now would spend cookies and buildings on a dragon you don't have.
                            if (!Game.Has("A crumbly egg")) {
                                return;
                            }
                            Math.seedrandom(Game.seed + '/dragonTime');
                            let drops = ['Dragon scale', 'Dragon claw', 'Dragon fang', 'Dragon teddy bear'];
                            drops = shuffle(drops);
                            Math.seedrandom();
                            let currentDrop = drops[Math.floor((new Date().getMinutes() / 60) * drops.length)];

                            let buyBack = CookieAssistant2.config.particular.dragon.buyBack;
                            if (buyBack) {
                                CookieAssistant2.BuyDragonSacrifice();
                            }
                            let canTrain = Game.dragonLevel < Game.dragonLevels.length - 1 && Game.dragonLevels[Game.dragonLevel].cost();
                            let canPet = Game.dragonLevel >= 8 && Game.Has("Pet the dragon") && !Game.Has(currentDrop) && !Game.HasUnlocked(currentDrop);

                            if (canTrain || canPet) {
                                Game.specialTab = "dragon";
                                Game.ToggleSpecialMenu(true);
                                //Nurturing
                                if (canTrain) {
                                    let owned = {};
                                    for (const objectName in Game.Objects) {
                                        owned[objectName] = Game.Objects[objectName].amount;
                                    }
                                    Game.UpgradeDragon();
                                    if (Game.dragonLevel === Game.dragonLevels.length - 1) {
                                        Game.SetDragonAura(CookieAssistant2.config.particular.dragon.aura1, 0);
                                        Game.ConfirmPrompt();
                                        Game.SetDragonAura(CookieAssistant2.config.particular.dragon.aura2, 1);
                                        Game.ConfirmPrompt();
                                    }
                                    //Buy back what training and setting auras sacrificed
                                    if (buyBack) {
                                        for (const objectName in Game.Objects) {
                                            CookieAssistant2.BuyBuildingsUpTo(Game.Objects[objectName], owned[objectName]);
                                        }
                                    }
                                }
                                //Stroke
                                if (canPet) {
                                    Game.ClickSpecialPic();
                                }
                                Game.ToggleSpecialMenu(false);
                            }
                        },
                        CookieAssistant2.config.intervals.autoTrainDragon
                    );
                },
                autoSetSpirits: () => {
                    CookieAssistant2.intervalHandles.autoSetSpirits = setInterval(
                        () => {
                            if (Game.Objects['Temple'].minigame === undefined || !Game.Objects['Temple'].minigameLoaded) {
                                return;
                            }
                            let pantheon = Game.Objects['Temple'].minigame;
                            if (pantheon.slot[0] === -1) {
                                pantheon.dragGod(pantheon.godsById[CookieAssistant2.config.particular.spirits.slot1]);
                                pantheon.hoverSlot(0);
                                pantheon.dropGod();
                                pantheon.hoverSlot(-1);
                            }
                            if (pantheon.slot[1] === -1) {
                                pantheon.dragGod(pantheon.godsById[CookieAssistant2.config.particular.spirits.slot2]);
                                pantheon.hoverSlot(1);
                                pantheon.dropGod();
                                pantheon.hoverSlot(-1);
                            }
                            if (pantheon.slot[2] === -1) {
                                pantheon.dragGod(pantheon.godsById[CookieAssistant2.config.particular.spirits.slot3]);
                                pantheon.hoverSlot(2);
                                pantheon.dropGod();
                                pantheon.hoverSlot(-1);
                            }
                        },
                        CookieAssistant2.config.intervals.autoSetSpirits
                    );
                },
                autoHarvestSugarLump: () => {
                    CookieAssistant2.intervalHandles.autoHarvestSugarLump = setInterval(
                        () => {
                            //Check if sugar balls are unlocked
                            if (!Game.canLumps()) {
                                return;
                            }
                            let age = Date.now() - Game.lumpT;
                            if (age > Game.lumpRipeAge && age < Game.lumpOverripeAge) {
                                Game.clickLump();
                            }
                        },
                        CookieAssistant2.config.intervals.autoHarvestSugarLump
                    );
                },
                autoSellBuilding: () => {
                    CookieAssistant2.intervalHandles.autoSellBuilding = setInterval(
                        () => {
                            let hasSold = false;
                            //Checked once per pass: the first config's sale starts Devastation, and the rest must still sell with it
                            let stack = CookieAssistant2.config.particular.sell.stack;
                            let canSell = stack || !Game.hasBuff('Devastation');
                            //The simple setup doesn't sell for nothing; buy-backs still go through
                            if (CookieAssistant2.config.particular.sell.simple && !CookieAssistant2.HasGodzamok()) {
                                canSell = false;
                            }
                            let once = CookieAssistant2.config.particular.sell.once;
                            for (const sellConfig of CookieAssistant2.GetSellConfigs()) {
                                let key = CookieAssistant2.SellKey(sellConfig);
                                let waiting = CookieAssistant2.sellWaiting[key];
                                //The buffs that set off the last sale have ended, or a new one has started, so it may sell again.
                                //Without the new-buff check, overlapping buffs (Click Frenzy during Frenzy) never sold again.
                                if (waiting && (!CookieAssistant2.IsSellWhenMet(sellConfig.activate_mode)
                                    || CookieAssistant2.GetWhenBuffs().some(buff => !waiting.includes(buff)))) {
                                    delete CookieAssistant2.sellWaiting[key];
                                }
                                //While waiting, stacking may still carry on through the Devastation of the first sale
                                let canSellThis = canSell && !(once && CookieAssistant2.sellWaiting[key] && !(stack && Game.hasBuff('Devastation')));
                                if (CookieAssistant2.sellBuildings(sellConfig, canSellThis)) {
                                    hasSold = true;
                                    //"Always" has no end to wait for
                                    if (once && sellConfig.activate_mode !== 5) {
                                        CookieAssistant2.sellWaiting[key] = CookieAssistant2.GetWhenBuffs();
                                    }
                                    //Stacking buys back at once, so the buildings are there to sell again on the next check
                                    if (stack && sellConfig.after_mode !== 2) {
                                        CookieAssistant2.sellBuildings(sellConfig, canSellThis);
                                    }
                                }
                            }
                            //Cleared after every config has had its turn, so all "After auto-spell cast" configs fire
                            if (hasSold) {
                                CookieAssistant2.isAfterSpellcast = false;
                            }
                        },
                        CookieAssistant2.config.particular.sell.stack ? CookieAssistant2.config.intervals.stackDevastation : CookieAssistant2.config.intervals.autoSellBuilding
                    );
                },
                autoToggleGoldenSwitch: () => {
                    CookieAssistant2.intervalHandles.autoToggleGoldenSwitch = setInterval(
                        () => {
                            let off = Game.UpgradesInStore.find(x => x.name === "Golden switch [off]");
                            let on = Game.UpgradesInStore.find(x => x.name === "Golden switch [on]");
                            let enableMode = CookieAssistant2.config.particular.goldenSwitch.enable;
                            let disableMode = CookieAssistant2.config.particular.goldenSwitch.disable;
                            let buffCount = 0;
                            let clickBuffCount = 0;
                            for (let i in Game.buffs) {
                                switch (Game.buffs[i].type.name) {
                                    case "dragonflight":
                                    case "click frenzy":
                                        clickBuffCount++;
                                        buffCount++;
                                        break;
                                    case "dragon harvest":
                                    case "frenzy":
                                    case "blood frenzy": //elder frenzy (x666)
                                    case "sugar frenzy":
                                    case "building buff":
                                    case "devastation":
                                        buffCount++;
                                        break;
                                    case "cursed finger":
                                    default:
                                        break;
                                }
                            }
                            //When the switch is OFF
                            if (off !== undefined) {
                                let isMode0 = enableMode === 0 && buffCount >= 1;
                                let isMode1 = enableMode === 1 && buffCount >= 2;
                                let isMode2 = enableMode === 2 && clickBuffCount >= 1;
                                let isMode3 = enableMode === 3 && buffCount >= 2 && clickBuffCount >= 1;

                                if (isMode0 || isMode1 || isMode2 || isMode3) {
                                    off.buy();
                                }
                            }
                            //When the switch is on
                            if (on !== undefined) {
                                let isMode0 = disableMode === 0 && buffCount === 0;
                                let isMode1 = disableMode === 1 && clickBuffCount === 0;

                                if (isMode0 || isMode1) {
                                    on.buy();
                                }
                            }
                        },
                        CookieAssistant2.config.intervals.autoToggleGoldenSwitch
                    );
                },
                autoHireBrokers: () => {
                    CookieAssistant2.intervalHandles.autoHireBrokers = setInterval(
                        () => {
                            let market = Game.Objects["Bank"].minigame;
                            if (market === undefined || !Game.Objects["Bank"].minigameLoaded) {
                                return;
                            }
                            //Hire
                            if (market.brokers < market.getMaxBrokers() && Game.cookies >= market.getBrokerPrice()) {
                                l('bankBrokersBuy').click();
                            }
                            //Upgrade
                            let currentOffice = market.offices[market.officeLevel];
                            if (currentOffice.cost && Game.Objects['Cursor'].amount >= currentOffice.cost[0] && Game.Objects['Cursor'].level >= currentOffice.cost[1]) {
                                l('bankOfficeUpgrade').click();
                            }
                        },
                        CookieAssistant2.config.intervals.autoHireBrokers
                    );
                },
            }

        Game.Notify(CookieAssistant2.loc("%1 loaded!", CookieAssistant2.name), '', '', 1, 1);
        //The game loads the save just after the mods start, and the check reads restartedFor from it
        setTimeout(CookieAssistant2.CheckForUpdate, 3000);
        setInterval(CookieAssistant2.CheckForUpdate, CookieAssistant2.updateCheckInterval);
    }

    //True when version a is newer than version b, comparing each number as a number
    CookieAssistant2.IsNewerVersion = function (a, b) {
        let pattern = /^(\d+)\.(\d+)\.(\d+)$/;
        let a_result = typeof a === 'string' ? a.trim().match(pattern) : null;
        let b_result = typeof b === 'string' ? b.trim().match(pattern) : null;
        if (!a_result || !b_result) {
            return false;
        }
        for (let i = 1; i <= 3; i++) {
            let a_part = parseInt(a_result[i], 10);
            let b_part = parseInt(b_result[i], 10);
            if (a_part !== b_part) {
                return a_part > b_part;
            }
        }
        return false;
    }

    //Reads the latest version from the Gist and shows a popup once per newer version.
    //Any failure (offline, blocked, a bad file) just skips this check.
    CookieAssistant2.CheckForUpdate = function () {
        if (!CookieAssistant2.versionUrl) {
            return;
        }
        fetch(CookieAssistant2.versionUrl + '?t=' + Date.now(), {cache: 'no-store'})
            .then(response => response.ok ? response.text() : '')
            .then(text => {
                //The first version number in the file, so a label line around it does no harm
                let match = text.match(/\d+\.\d+\.\d+/);
                let online = match ? match[0] : '';
                let config = CookieAssistant2.config;
                //Forget versions this game now runs, so a later update starts clean
                for (const key of ['restartedFor', 'notUpdatedShownFor']) {
                    if (config[key] && !CookieAssistant2.IsNewerVersion(config[key], CookieAssistant2.version)) {
                        config[key] = '';
                    }
                }
                let known = CookieAssistant2.notifiedVersion || CookieAssistant2.version;
                if (!CookieAssistant2.IsNewerVersion(online, known) || config.notUpdatedShownFor === online) {
                    return;
                }
                //Don't replace a prompt the player has open or interrupt an ascension; the next check tries again
                if (Game.promptOn || Game.OnAscend || Game.AscendTimer > 0) {
                    return;
                }
                CookieAssistant2.notifiedVersion = online;
                //A restart cannot help when the game loads a local copy, or when a restart already did not
                let localFolder = CookieAssistant2.LocalModFolder();
                if (localFolder || config.restartedFor === online) {
                    config.restartedFor = '';
                    config.notUpdatedShownFor = online;
                    CookieAssistant2.ShowNotUpdatedPrompt(online, localFolder);
                } else {
                    CookieAssistant2.ShowUpdatePrompt(online);
                }
            })
            .catch(() => {});
    }

    //A popup in the middle of the screen that stays until the player picks a button.
    //Restart saves first, then reloads the game the same way its own language setting does;
    //the game syncs Workshop mods every time it loads, which downloads the update.
    CookieAssistant2.ShowUpdatePrompt = function (online) {
        let t = CookieAssistant2.loc;
        Game.Prompt('<id CookieAssistant2Update><h3>' + t("Version %1 of %2 is out", [online, CookieAssistant2.name]) + '</h3>'
            + '<div class="block">' + t("Restart the game to get it. Your game is saved first.") + '</div>',
            [
                [t("Restart now"), `CookieAssistant2.config.restartedFor='${online}';Game.ClosePrompt();Game.toSave=true;Game.toReload=true;`],
                [t("See what's new"), `Steam.openLink('${CookieAssistant2.changelogUrl}');`],
                t("Later")
            ]);
    }

    //The folder under mods/local that the game loaded this mod from, or '' when it is the Workshop copy.
    //The game loads mods/local first and skips a Workshop mod with the same ID, so that copy never updates.
    CookieAssistant2.LocalModFolder = function () {
        let mod = typeof Steam !== 'undefined' && Steam.mods && Steam.mods['cookieassistant2'];
        if (!mod || typeof mod.dir !== 'string' || !/[\\/]mods[\\/]local[\\/]/.test(mod.dir)) {
            return '';
        }
        return 'mods/local/' + mod.path;
    }

    //Shown once per version instead of the update popup when restarting did not or cannot get the update
    CookieAssistant2.ShowNotUpdatedPrompt = function (online, localFolder) {
        let t = CookieAssistant2.loc;
        let fix = localFolder
            ? t("The game loads the copy in %1 instead of the Workshop version, so this copy does not update. Delete that folder, then restart the game.", localFolder)
            : t("Steam did not give the game the new files. Make sure Steam is online, then restart the game. If it still does not update, tell us in the Bug Reports discussion.");
        Game.Prompt('<id CookieAssistant2NotUpdated><h3>' + t("%1 did not update", CookieAssistant2.name) + '</h3>'
            + '<div class="block">' + t("The game runs version %1, but version %2 is out.", [CookieAssistant2.version, online]) + '</div>'
            + '<div class="block">' + fix + '</div>',
            [
                [t("Bug Reports"), `Steam.openLink('${CookieAssistant2.bugReportsUrl}');`],
                t("OK")
            ]);
    }

    //Settings an older version may have changed without the player meaning it to. After an update from before
    //a notice's version, the update popup asks the player to check that setting, if applies() says the
    //setting looks affected. Add one only when such a problem is found; text is a function so it can use loc.
    //"Open settings" expands section (an id from CookieAssistant2.sections) and scrolls to target, the id of the setting's button.
    CookieAssistant2.settingNotices = [
        {
            version: '0.9.29',
            applies: config => !config.flags.autoBuyElderPledge && !!config.flags.autoSwitchSeason,
            text: () => {
                let names = CookieAssistant2.FeatureNames();
                return CookieAssistant2.loc("%1 is off. Before 0.9.28, %2 turned it off during Halloween and never turned it back on. Turn it back on if you want it.", [names.autoBuyElderPledge, names.autoSwitchSeason]);
            },
            section: 'basic',
            target: 'CookieAssistant2_autoBuyElderPledge',
        },
    ];

    //Shown once after an update: a popup listing the settings to check, or a notice when there are none
    CookieAssistant2.ShowUpdatedNotice = function (lastVersion) {
        let t = CookieAssistant2.loc;
        let title = t("%1 updated to %2", [CookieAssistant2.name, CookieAssistant2.version]);
        let notices = CookieAssistant2.settingNotices.filter(notice =>
            (lastVersion === undefined || CookieAssistant2.IsNewerVersion(notice.version, lastVersion))
            && !CookieAssistant2.IsNewerVersion(notice.version, CookieAssistant2.version)
            && notice.applies(CookieAssistant2.config));
        if (notices.length === 0) {
            Game.Notify(title, `<a ${Game.clickStr}="Steam.openLink('${CookieAssistant2.changelogUrl}');">` + t("See what's new") + '</a>', '', 0);
            return;
        }
        let first = notices[0];
        Game.Prompt('<id CookieAssistant2Updated><h3>' + title + '</h3>'
            + '<div class="block" style="text-align:left;">' + t("This update fixes a problem that may have changed a setting without you meaning it to. Please check:")
            + notices.map(notice => '<div style="margin:6px 0 0 8px;">&bull; ' + notice.text() + '</div>').join('')
            + '</div>',
            [
                [t("Open settings"), `Game.ClosePrompt();CookieAssistant2.OpenSettingsAt('${first.section}', '${first.target}');`],
                [t("See what's new"), `Steam.openLink('${CookieAssistant2.changelogUrl}');`],
                t("OK")
            ]);
    }

    //Opens the Options menu and scrolls to a setting's button, expanding the mod's block and the setting's section
    CookieAssistant2.OpenSettingsAt = function (section, id) {
        CookieAssistant2.config.collapsed.menu = 0;
        CookieAssistant2.config.collapsed[section] = 0;
        //ShowMenu closes the menu when it is already open
        if (Game.onMenu === 'prefs') {
            Game.UpdateMenu();
        } else {
            Game.ShowMenu('prefs');
        }
        let element = document.getElementById(id);
        if (element) {
            element.scrollIntoView({block: 'center'});
        }
    }

    //Buys as many of each building as can be afforded, most expensive building first,
    //so the cheap ones don't use up the cookies.
    //True while a Godzamok Assistant config has sold buildings and is about to buy them back
    CookieAssistant2.IsBuyBackPending = function () {
        if (!CookieAssistant2.config.flags.autoSellBuilding) {
            return false;
        }
        return CookieAssistant2.GetSellConfigs().some(sellConfig => sellConfig.state.isAfterSell[sellConfig.index] && sellConfig.after_mode !== 2);
    }

    //"When" choices of the simple setup, as keys of modes.sell_buildings
    CookieAssistant2.simpleSellWhen = [0, 2, 3, 7, 5];

    CookieAssistant2.HasGodzamok = function () {
        let temple = Game.Objects['Temple'];
        return !!(temple.minigameLoaded && temple.minigame && temple.minigame.slot.includes(2));
    }

    //What the Godzamok Assistant sells, one entry per building, whichever setup is in use.
    //state holds the isAfterSell and sold lists the entry's index points into.
    CookieAssistant2.GetSellConfigs = function () {
        let sell = CookieAssistant2.config.particular.sell;
        if (sell.simple) {
            let state = {isAfterSell: sell.simpleAfterSell, sold: sell.simpleSold};
            return sell.simpleTargets.filter(target => Game.ObjectsById[target]).map(target => ({
                state: state,
                index: target,
                target: target,
                amount: 0,
                activate_mode: sell.simpleWhen,
                after_mode: sell.simpleBuyBack ? 0 : 2,
                sell_mode: sell.simpleKeepOne ? 3 : 0, //3 is all but one, which only the simple setup has
            }));
        }
        return sell.isAfterSell.map((isAfterSell, i) => ({
            state: sell,
            index: i,
            target: sell.target[i],
            amount: sell.amount[i],
            activate_mode: sell.activate_mode[i],
            after_mode: sell.after_mode[i],
            sell_mode: sell.sell_mode[i],
        }));
    }

    //Buys back anything sold and not yet bought back, before a change of settings would lose track of it
    CookieAssistant2.FinishBuyBacks = function () {
        for (const sellConfig of CookieAssistant2.GetSellConfigs()) {
            if (sellConfig.state.isAfterSell[sellConfig.index]) {
                CookieAssistant2.sellBuildings(sellConfig, false);
            }
        }
    }

    //Fills the simple setup from the configs of the other one: their buildings, and the first config's rule
    CookieAssistant2.CarryOverSellConfigs = function () {
        let sell = CookieAssistant2.config.particular.sell;
        if (sell.simpleTargets.length > 0 || sell.isAfterSell.length === 0) {
            return;
        }
        sell.simpleTargets = [...new Set(sell.target)].sort((a, b) => a - b);
        //Rules the simple setup doesn't have become the closest one it does
        let when = {1: 3, 4: 0, 6: 3}[sell.activate_mode[0]];
        sell.simpleWhen = when === undefined ? sell.activate_mode[0] : when;
        sell.simpleBuyBack = sell.after_mode[0] === 2 ? 0 : 1;
    }

    //How many more of a building AutoBuy may buy before it reaches the building's max
    CookieAssistant2.GetRoomToMax = function (building) {
        let max = CookieAssistant2.config.particular.buildings.max[building.id];
        return max === undefined ? Infinity : Math.max(max - building.amount, 0);
    }

    CookieAssistant2.BuyMaxBuildings = function () {
        for (let i = Game.ObjectsById.length - 1; i >= 0; i--) {
            let building = Game.ObjectsById[i];
            if (CookieAssistant2.config.particular.buildings.skip.includes(building.id)) {
                continue;
            }
            let room = CookieAssistant2.GetRoomToMax(building);
            if (room === 0 || Game.cookies < building.getPrice()) {
                continue;
            }
            if (Game.buyMode < 0) {
                Game.buyMode = 1;
            }
            //The game stops by itself at the last one that can be afforded
            building.buy(Math.min(room, 1000));
        }
    }

    //Buys a building until there are this many of it, or as close as the cookies allow
    CookieAssistant2.BuyBuildingsUpTo = function (building, target) {
        let amount = target - building.amount;
        if (amount <= 0 || Game.cookies < building.getPrice()) {
            return;
        }
        if (Game.buyMode < 0) {
            Game.buyMode = 1;
        }
        building.buy(amount);
    }

    //Buildings the dragon's next training step sacrifices, as [building, amount] pairs.
    //Mirrors Game.dragonLevels: 100 of one building per aura, then 50 and 200 of every building.
    CookieAssistant2.GetDragonSacrifice = function () {
        let level = Game.dragonLevel;
        let last = Game.dragonLevels.length - 1;
        if (level >= 5 && level < last - 2) {
            let building = Game.ObjectsById[level - 5];
            return building ? [[building, 100]] : [];
        }
        if (level === last - 2 || level === last - 1) {
            return Game.ObjectsById.map(building => [building, level === last - 2 ? 50 : 200]);
        }
        return [];
    }

    //Buys the buildings the dragon's next training step needs, when all of them can be afforded
    CookieAssistant2.BuyDragonSacrifice = function () {
        let missing = CookieAssistant2.GetDragonSacrifice().filter(([building, amount]) => building.amount < amount);
        let price = 0;
        for (const [building, amount] of missing) {
            price += building.getSumPrice(amount - building.amount);
        }
        if (missing.length === 0 || Game.cookies < price) {
            return;
        }
        for (const [building, amount] of missing) {
            CookieAssistant2.BuyBuildingsUpTo(building, amount);
        }
    }

    //The active buffs that the "When" rules count, as the game's buff objects.
    //The game keeps the same object when a running buff gets more time, so a new object is a new buff.
    CookieAssistant2.GetWhenBuffs = function () {
        let buffs = [];
        for (let i in Game.buffs) {
            switch (Game.buffs[i].type.name) {
                case "dragonflight":
                case "click frenzy":
                case "dragon harvest":
                case "frenzy":
                case "blood frenzy": //elder frenzy (x666)
                case "sugar frenzy":
                case "building buff":
                    buffs.push(Game.buffs[i]);
                    break;
                case "devastation":
                case "cursed finger":
                default:
                    break;
            }
        }
        return buffs;
    }

    //True when the buffs a sell config's "When" rule (a key of modes.sell_buildings) asks for are active
    CookieAssistant2.IsSellWhenMet = function (activate_mode) {
        let buffs = CookieAssistant2.GetWhenBuffs();
        let buffCount = buffs.length;
        let clickBuffCount = buffs.filter(buff => buff.type.name === "dragonflight" || buff.type.name === "click frenzy").length;

        let isMode0 = activate_mode === 0 && buffCount >= 1;
        let isMode1 = activate_mode === 1 && buffCount >= 2;
        let isMode2 = activate_mode === 2 && clickBuffCount >= 1;
        let isMode3 = activate_mode === 3 && buffCount >= 2 && clickBuffCount >= 1;
        let isMode4 = activate_mode === 4 && CookieAssistant2.isAfterSpellcast;
        let isMode5 = activate_mode === 5;
        let isMode6 = activate_mode === 6 && buffCount >= 3;
        let isMode7 = activate_mode === 7 && buffCount >= 3 && clickBuffCount >= 1;
        return isMode0 || isMode1 || isMode2 || isMode3 || isMode4 || isMode5 || isMode6 || isMode7;
    }

    //Sell configs that sold under "Once per buff", by SellKey: the buffs from GetWhenBuffs at the time of the sale.
    //Not saved: after a reload, buffs still running may sell once more.
    CookieAssistant2.sellWaiting = {};

    CookieAssistant2.SellKey = function (sellConfig) {
        return (CookieAssistant2.config.particular.sell.simple ? 'simple' : 'custom') + sellConfig.index;
    }

    CookieAssistant2.sellBuildings = function (sellConfig, canSell) {
        let {state, index, target, activate_mode, after_mode, sell_mode} = sellConfig;
        let objectName = Game.ObjectsById[target].name;
        let amount = parseInt(sellConfig.amount);
        //Only the Set and Percentage modes have an amount box; the others ignore the amount
        if ((sell_mode === 1 || sell_mode === 2) && !(amount > 0)) {
            return;
        }
        if (state.isAfterSell[index]) {
            //Buy back what was actually sold. Saves from before this was recorded fall back to the amount setting.
            let sold = parseInt(state.sold[index]);
            if (sold > 0) {
                amount = sold;
            }
            state.sold[index] = 0;
            if (after_mode === 2)//Do nothing
            {
                state.isAfterSell[index] = 0;
                return false;
            }
            if (after_mode === 1)//Spell cast and buy back
            {
                let grimoire = Game.ObjectsById[7].minigame;
                if (grimoire === undefined || !Game.ObjectsById[7].minigameLoaded) {
                    Game.Notify(CookieAssistant2.name, CookieAssistant2.loc("You have not unlocked the Grimoire yet, so failed to spell cast."), "", 3);
                    state.isAfterSell[index] = 0;
                    return false;
                }
                //The game updates the max magic only every 5 ticks, so right after the sale it still counts the sold
                //Wizard towers and the spell looks too costly. Update it now, and cap the magic as the game does.
                grimoire.computeMagicM();
                grimoire.magic = Math.min(grimoire.magic, grimoire.magicM);
                let spell = grimoire.spells['hand of fate'];
                if (grimoire.getSpellCost(spell) <= Math.floor(grimoire.magic)) {
                    grimoire.castSpell(spell);
                }
            }
            //Nothing known to buy back (the game reads "buy 0" as "buy the bulk amount")
            if (!(amount > 0)) {
                state.isAfterSell[index] = 0;
                return false;
            }
            //Buys back as many as the cookies allow, rather than none when all of them can't be afforded
            let building = Game.Objects[objectName];
            let before = building.amount;
            CookieAssistant2.BuyBuildingsUpTo(building, before + amount);
            //Not while stacking: it would repeat on every check, and AutoBuy or the next buy-back makes up the difference
            if (building.amount - before < amount && !CookieAssistant2.config.particular.sell.stack) {
                Game.Notify(CookieAssistant2.name, CookieAssistant2.loc("Not have enough cookies to buy back"));
            }
            state.isAfterSell[index] = 0;
            return false;
        }


        //Don't sell again while Godzamok's Devastation from an earlier sale is still running
        if (!canSell) {
            return false;
        }

        if (CookieAssistant2.IsSellWhenMet(activate_mode)) {
            let building = Game.Objects[objectName];
            let toSell = 0;
            // Sell All
            if (sell_mode === 0) {
                toSell = parseInt(building.amount);
            }
            // Sell All but one
            if (sell_mode === 3) {
                toSell = parseInt(building.amount) - 1;
            }
            // Sell Set Amount
            if (sell_mode === 1) {
                if (building.amount < amount) {
                    Game.Notify(CookieAssistant2.name, CookieAssistant2.loc("Could not sell buildings due to not enough."));
                    return false;
                }
                toSell = amount;
            }
            // Sell Percentage
            if (sell_mode === 2) {
                let buildings = parseInt(building.amount);
                toSell = parseInt(((amount / 100) * buildings).toPrecision());
            }
            //The game reads "sell 0" as "sell the bulk amount", so nothing to sell means no sale
            if (!(toSell > 0)) {
                return false;
            }
            let before = building.amount;
            building.sell(toSell);
            state.sold[index] = before - building.amount;
            state.isAfterSell[index] = 1;
            return true;
        }
    }

    CookieAssistant2.restoreDefaultConfig = function (mode) {
        CookieAssistant2.config = CookieAssistant2.defaultConfig();
        if (mode === 2) {
            CookieAssistant2.save(CookieAssistant2.config);
        }
    }

    //True while the season switcher is collecting Halloween cookies, which needs wrinklers, so Elder Pledge must not be bought
    CookieAssistant2.IsPledgePaused = function () {
        return !!CookieAssistant2.config.flags.autoSwitchSeason && Game.season === "halloween"
            && Game.GetHowManyHalloweenDrops() < Game.halloweenDrops.length;
    }

    //Buys Elder Covenant back if it was owned before Halloween revoked it
    CookieAssistant2.RestoreCovenant = function () {
        let season = CookieAssistant2.config.particular.season;
        if (season.hadCovenant === null) {
            return;
        }
        let covenant = Game.Upgrades["Elder Covenant"];
        if (season.hadCovenant && !Game.Has("Elder Covenant")) {
            if (Game.UpgradesInStore.indexOf(covenant) === -1 || !covenant.canBuy()) {
                return; //Try again next time
            }
            covenant.buy(1);
        }
        season.hadCovenant = null;
    }

    //Shows a notice when the season just entered cannot finish because an assist it needs is off
    CookieAssistant2.noticedSeason = null;
    CookieAssistant2.NotifySeasonNeeds = function () {
        let flags = CookieAssistant2.config.flags;
        let t = CookieAssistant2.loc;
        let names = CookieAssistant2.FeatureNames();
        let isCompletes = {
            valentines: Game.GetHowManyHeartDrops() >= Game.heartDrops.length,
            christmas: Game.GetHowManySantaDrops() >= Game.santaDrops.length && Game.GetHowManyReindeerDrops() >= Game.reindeerDrops.length,
            easter: Game.GetHowManyEggs() >= Game.easterEggs.length,
            halloween: Game.GetHowManyHalloweenDrops() >= Game.halloweenDrops.length,
        };
        if (isCompletes[Game.season] !== false) {
            return;
        }
        let missing = [];
        if (!flags.autoBuyUpgrades) {
            missing.push(names.autoBuyUpgrades);
        }
        if (Game.season === "christmas" && !flags.autoClickReindeer) {
            missing.push(names.autoClickReindeer);
        }
        if (Game.season === "halloween" && !flags.autoClickWrinklers) {
            missing.push(names.autoClickWrinklers);
        }
        let lines = [];
        if (missing.length > 0) {
            lines.push(t("To collect everything this season, turn on: %1.", missing.join(', ')));
        }
        if (Game.season === "halloween" && CookieAssistant2.config.particular.upgrades.mode === 2 && !Game.Has("One mind")) {
            lines.push(t("Halloween cookies come from wrinklers, which need the Grandmapocalypse, but AutoBuy Upgrades is set to skip it."));
        }
        if (lines.length > 0) {
            let seasonInfo = Game.seasons[Game.season];
            Game.Notify(names.autoSwitchSeason + ': ' + loc(seasonInfo.name), lines.join('<br>'), Game.Upgrades[seasonInfo.trigger].icon, 0);
        }
    }

    //The seasons that have upgrades to collect, by their index in modes.season, in the default order
    CookieAssistant2.cycleSeasons = [4, 1, 2, 3];

    CookieAssistant2.SwitchNextSeason = function () {
        let particular = CookieAssistant2.config.particular.season;
        let modes = CookieAssistant2.modes.season;
        let isCompletes = {
            valentines: (Game.GetHowManyHeartDrops() / Game.heartDrops.length) >= 1,
            christmas: ((Game.GetHowManySantaDrops() / Game.santaDrops.length) >= 1) && ((Game.GetHowManyReindeerDrops() / Game.reindeerDrops.length) >= 1) && Game.santaLevel >= 14,
            easter: (Game.GetHowManyEggs() / Game.easterEggs.length) >= 1,
            halloween: (Game.GetHowManyHalloweenDrops() / Game.halloweenDrops.length) >= 1,
        };

        if (CookieAssistant2.config.flags.autoChocolateEgg && !isCompletes.easter) {
            isCompletes.easter = Game.GetHowManyEggs() === Game.easterEggs.length - 1 && !Game.Has("Chocolate egg");
        }

        let seasons = particular.order.map(index => modes[index].season);
        let targetSeason = "";
        let afterCompleteSeason = particular.afterComplete === -1 ? seasons[seasons.length - 1] : modes[particular.afterComplete].season;

        for (let season of seasons) {
            if (!isCompletes[season]) {
                targetSeason = season;
                break;
            }
        }
        if (targetSeason === "" && afterCompleteSeason !== "") {
            targetSeason = afterCompleteSeason;
        }
        //All seasons have been upgraded and are currently in some season.
        if (Game.season !== "" && targetSeason === "") {
            //Season ends
            Game.seasonT = -1;
        }
        if (targetSeason !== "" && targetSeason !== Game.season) {
            if (Game.UpgradesInStore.indexOf(Game.Upgrades[Game.seasons[targetSeason].trigger]) !== -1) {
                Game.Upgrades[Game.seasons[targetSeason].trigger].buy(1);
            }
        }
    }

    CookieAssistant2.OnPreAscend = function () {
        if (CookieAssistant2.config.flags.autoChocolateEgg) {
            CookieAssistant2.BuyChocolateEgg();
        }
    }

    CookieAssistant2.BuyChocolateEgg = function () {
        let egg = Game.UpgradesInStore.find(x => x.name === "Chocolate egg");
        if (egg === undefined) {
            Game.Notify(CookieAssistant2.name, CookieAssistant2.loc("Failed to buy Chocolate Egg."));
            return;
        }
        if (Game.dragonLevel >= 8 && !Game.hasAura("Earth Shatterer")) {
            Game.SetDragonAura(5, 0);
            Game.ConfirmPrompt();
        }
        for (let objectName in Game.Objects) {
            let building = Game.Objects[objectName];
            if (building.amount > 0) {
                building.sell(building.amount);
            }
        }
        egg.buy();
    }

    //Check the config
    //Prevent new items from becoming undefined during update and execution at 1ms cycle
    CookieAssistant2.CheckConfig = function () {
        let defaultConfig = CookieAssistant2.defaultConfig();
        for (const [key, value] of Object.entries(defaultConfig.flags)) {
            if (CookieAssistant2.config.flags[key] === undefined) {
                CookieAssistant2.config.flags[key] = value;
            }
        }
        for (const [key, value] of Object.entries(defaultConfig.intervals)) {
            let ms = CookieAssistant2.ParseInterval(CookieAssistant2.config.intervals[key]);
            CookieAssistant2.config.intervals[key] = ms === null ? value : ms;
        }
        if (CookieAssistant2.config.showHelp === undefined) {
            CookieAssistant2.config.showHelp = defaultConfig.showHelp;
        }
        if (CookieAssistant2.config.showTips === undefined) {
            CookieAssistant2.config.showTips = defaultConfig.showTips;
        }
        if (typeof CookieAssistant2.config.collapsed !== 'object' || CookieAssistant2.config.collapsed === null) {
            CookieAssistant2.config.collapsed = defaultConfig.collapsed;
        }
        if (CookieAssistant2.config.particular === undefined) {
            CookieAssistant2.config.particular = defaultConfig.particular;
        }

        for (const [key, value] of Object.entries(defaultConfig.particular)) {
            if (CookieAssistant2.config.particular[key] === undefined) {
                CookieAssistant2.config.particular[key] = value;
            }
            for (const [key_p, value_p] of Object.entries(defaultConfig.particular[key])) {
                if (CookieAssistant2.config.particular[key][key_p] === undefined) {
                    CookieAssistant2.config.particular[key][key_p] = value_p;
                }
            }
        }

        //The season order must hold each season with upgrades once. Saves from before the order setting
        //had a season to stay in instead: that season goes last in the order, which is then where it stays.
        let season = CookieAssistant2.config.particular.season;
        let order = Array.isArray(season.order) ? season.order : [];
        if (order.length !== CookieAssistant2.cycleSeasons.length || !CookieAssistant2.cycleSeasons.every(index => order.includes(index))) {
            season.order = CookieAssistant2.cycleSeasons.slice();
        }
        if (season.afterComplete !== -1 && CookieAssistant2.modes.season[season.afterComplete] === undefined) {
            season.afterComplete = -1;
        }
        if (season.order.includes(season.afterComplete)) {
            season.order = season.order.filter(index => index !== season.afterComplete).concat(season.afterComplete);
            season.afterComplete = -1;
        }

        let buildings = CookieAssistant2.config.particular.buildings;
        buildings.skip = Array.isArray(buildings.skip) ? buildings.skip.filter(id => Game.ObjectsById[id]) : [];
        //Anything that is not a building with a whole number of at least 1 would stop AutoBuy, so leave it out
        let max = {};
        for (const [id, value] of Object.entries(buildings.max || {})) {
            if (Game.ObjectsById[id] && Number.isInteger(value) && value >= 1) {
                max[id] = value;
            }
        }
        buildings.max = max;
    }


    //Add options & statistics
    CookieAssistant2.ReplaceGameMenu = function () {
        //No early return here: Buff Timer Tweaked (without CCSE) inserts its own code before the last line
        CookieAssistant2.original.UpdateMenu = Game.UpdateMenu;
        Game.UpdateMenu = function () {
            //The game redraws the Options menu every 5 seconds. That would take the focus and the typed text
            //out of a box in the menu, so wait until the player has finished typing.
            if (Game.onMenu == 'prefs' && CookieAssistant2.IsTypingInMenu()) {
                return;
            }
            CookieAssistant2.original.UpdateMenu.apply(this, arguments);
            if (Game.onMenu == 'prefs') {
                CookieAssistant2.AppendOptionsMenu();
            } else if (Game.onMenu == 'stats') {
                CookieAssistant2.AppendStatsVersionNumber();
            }
        };
    }

    //True while a text box in the menu has the focus
    CookieAssistant2.IsTypingInMenu = function () {
        let element = document.activeElement;
        let menu = l('menu');
        return !!element && !!menu && menu.contains(element)
            && (element.tagName == 'TEXTAREA' || (element.tagName == 'INPUT' && element.type == 'text'));
    }

    //Ids of the menu's sections, in order
    CookieAssistant2.sections = ['basic', 'advanced', 'ascension', 'godzamok', 'misc'];
    //A setting with this many choices or more opens a list to pick from; shorter ones step through their choices
    CookieAssistant2.pickerMinChoices = 4;

    //Collapsible block at the bottom of the Options menu. Whether it is collapsed is saved with the sections, as 'menu'.
    CookieAssistant2.AppendOptionsMenu = function () {
        let menu = l('menu');
        if (!menu) {
            return;
        }
        let block = document.createElement('div');
        block.className = 'block';
        block.style.padding = '0px';
        block.style.margin = '8px 4px';
        let subsection = document.createElement('div');
        subsection.className = 'subsection';
        subsection.style.padding = '0px';
        block.appendChild(subsection);

        let title = document.createElement('div');
        title.className = 'title';
        title.textContent = CookieAssistant2.name + ' ';
        let toggle = document.createElement('span');
        toggle.style.cssText = 'cursor:pointer;display:inline-block;height:14px;width:14px;border-radius:7px;text-align:center;background-color:#C0C0C0;color:black;font-size:13px;vertical-align:middle;';
        toggle.textContent = CookieAssistant2.config.collapsed.menu ? '+' : '-';
        toggle.addEventListener('click', function () {
            CookieAssistant2.config.collapsed.menu = CookieAssistant2.config.collapsed.menu ? 0 : 1;
            Game.UpdateMenu();
        });
        title.appendChild(toggle);
        subsection.appendChild(title);

        if (!CookieAssistant2.config.collapsed.menu) {
            let body = document.createElement('div');
            body.innerHTML = CookieAssistant2.getMenuString();
            subsection.appendChild(body);
        }

        //Insert before the menu's trailing padding element, as CCSE did
        let padding = menu.lastChild;
        if (padding) {
            menu.insertBefore(block, padding);
        } else {
            menu.appendChild(block);
        }
    }

    CookieAssistant2.AppendStatsVersionNumber = function () {
        let general = l('statsGeneral');
        if (!general) {
            return;
        }
        let div = document.createElement('div');
        div.className = 'listing';
        div.innerHTML = '<b>' + CookieAssistant2.name + ':</b> ' + CookieAssistant2.version;
        general.parentNode.appendChild(div);
    }

    //HTML builders for the Options menu (same markup CCSE's MenuHelper produced)
    CookieAssistant2.MenuHelper = {
        ActionButton: (action, text, tip) =>
            '<a class="smallFancyButton option" ' + CookieAssistant2.MenuHelper.Tip(tip) +
            ` ${Game.clickStr}="${action} PlaySound('snd/tick.mp3');">${text}</a>`,

        //Starts a section: a header that expands and collapses it when clicked, then the opening of its body.
        //hasIntervals adds a button to the header that shows and hides the section's interval boxes.
        //Close the body with SectionEnd.
        Section: (id, text, hasIntervals) => {
            let m = CookieAssistant2.MenuHelper;
            let isCollapsed = !!CookieAssistant2.config.collapsed[id];
            let tip = m.Tip(CookieAssistant2.loc(isCollapsed ? "Click to expand this section." : "Click to collapse this section."));
            let str = '<div class="listing optionHeader" style="display:flex;align-items:center;padding: 5px 16px; opacity: 0.7; font-size: 17px; font-family: Kavoon, Georgia, serif;">'
                + `<span style="flex:1;cursor:pointer;" ${tip} ${Game.clickStr}="CookieAssistant2.ToggleSection('${id}'); PlaySound('snd/tick.mp3');">`
                + `<span style="${m.roundIconStyle}font:13px/14px Tahoma,Arial,sans-serif;margin-right:8px;">${isCollapsed ? '+' : '-'}</span>${text}</span>`;
            if (hasIntervals && !isCollapsed) {
                let intervalsTip = m.Tip(CookieAssistant2.loc("Shows or hides how often each feature in this section runs, so you can change it."));
                str += `<a class="option${CookieAssistant2.showIntervals[id] ? '' : ' off'}" style="font:12px Tahoma,Arial,sans-serif;" ${intervalsTip} ${Game.clickStr}="CookieAssistant2.ToggleIntervals('${id}'); PlaySound('snd/tick.mp3');">${CookieAssistant2.loc("Intervals")}</a>`;
            }
            return str + '</div>'
                + `<div${isCollapsed ? ' style="display:none;"' : ''}>`;
        },

        SectionEnd: () => '</div>',

        //Small grey circle used for the + and - of sections and for the "i" icons
        roundIconStyle: 'cursor:pointer;display:inline-block;height:14px;width:14px;border-radius:7px;text-align:center;background-color:#C0C0C0;color:black;vertical-align:middle;',

        InputBox: (id, width, value, onChange, tip) =>
            `<input type="text" id="${id}" class="option" style="width:${width}px;" value="${value}" onChange="${onChange}" ${CookieAssistant2.MenuHelper.Tip(tip)}>`,

        //label is shown followed by the game's own ON or OFF. help is the feature's explanation, shown on hover and as help text.
        ToggleButton: (config, prefName, button, label, help) => {
            let callback = `CookieAssistant2.Toggle('${prefName}'); PlaySound('snd/tick.mp3');`;
            let className = `smallFancyButton prefButton option${config[prefName] ? '' : ' off'}`;
            return `<a id="${button}" class="${className}" ${CookieAssistant2.MenuHelper.Tip(help)} ${Game.clickStr}="${callback}">${label} ${loc(config[prefName] ? 'ON' : 'OFF')}</a>`
                + CookieAssistant2.MenuHelper.Info(help);
        },

        //A feature's interval box, shown while its section's intervals are showing
        Interval: (section, prefName) => !CookieAssistant2.showIntervals[section]
            ? ''
            : '<span style="white-space:nowrap;"><label>' + CookieAssistant2.loc("Click interval(ms)") + '</label>'
                + CookieAssistant2.MenuHelper.InputBox('CookieAssistant2_Interval_' + prefName, 40, CookieAssistant2.config.intervals[prefName], `CookieAssistant2.ChangeInterval('${prefName}', this.value)`,
                    CookieAssistant2.loc("How often this feature runs, in milliseconds (1000 = 1 second). Lower is faster."))
                + '</span>',

        //Button showing a setting's current choice. path is the setting's place under config.particular, such as 'dragon.aura1',
        //and choices its possible values: {value, text, icon} or {value, text, building}. A click steps through a short list, and a right-click steps back;
        //a long list opens to pick from, with title and tip above it.
        Choice: (path, title, choices, tip) => {
            CookieAssistant2.menuChoices[path] = {title: title, choices: choices, tip: tip};
            let t = CookieAssistant2.loc;
            let current = choices.find(choice => choice.value === CookieAssistant2.GetSetting(path)) || choices[0];
            let isList = choices.length >= CookieAssistant2.pickerMinChoices;
            let hint = isList ? t("Click to choose from a list.") : t("Click to change.") + (choices.length > 2 ? ' ' + t("Right-click to go back.") : '');
            return `<a class="option" ${CookieAssistant2.MenuHelper.Tip(tip, hint)} ${Game.clickStr}="CookieAssistant2.${isList ? 'OpenPicker' : 'StepChoice'}('${path}', 1);" oncontextmenu="CookieAssistant2.StepChoice('${path}', -1); return false;">${CookieAssistant2.ChoiceIcon(current, 'margin-right:-10px;')}${current.text}</a>`;
        },

        //Settings of a feature that is off are dimmed. They can still be changed.
        dimStyle: 'opacity:0.5;',
        Dim: (isDim, html) => isDim && html ? `<span style="${CookieAssistant2.MenuHelper.dimStyle}">${html}</span>` : html,

        //Hover tooltip attributes, using the game's own tooltip. hint is a fainter second line saying what a click does.
        //Hidden while help and hover tips are both off, unless always is set (the "i" icons, which exist only to show their tip).
        Tip: (text, hint, always) => {
            if (!text || (!always && !CookieAssistant2.config.showHelp && !CookieAssistant2.config.showTips)) {
                return '';
            }
            let html = '<div style="min-width:200px;max-width:320px;text-align:center;font-size:11px;padding:2px;">' + text;
            if (hint) {
                html += '<div style="opacity:0.6;margin-top:4px;">' + hint + '</div>';
            }
            html += '</div>';
            return Game.getTooltip(html, 'this');
        },

        //Help text under a feature, shown while help is on
        Help: (text) => CookieAssistant2.config.showHelp
            ? `<div style="font-size:11px;opacity:0.65;margin:2px 0 4px 12px;line-height:1.35;">${text}</div>`
            : '',

        //Small "i" icon that shows the help text on hover, shown while help is off
        Info: (text) => !text || CookieAssistant2.config.showHelp
            ? ''
            : '<span style="cursor:help;display:inline-block;height:14px;width:14px;border-radius:7px;text-align:center;background-color:#C0C0C0;color:black;font:italic bold 11px/14px Georgia,serif;vertical-align:middle;margin:0px 6px 0px 2px;" '
                + CookieAssistant2.MenuHelper.Tip(text, '', true) + '>i</span>',
    }

    //Name of each feature: its toggle button, the title of the lists its settings open, and in notices
    CookieAssistant2.FeatureNames = function () {
        let t = CookieAssistant2.loc;
        return {
            autoClickBigCookie: t("AutoClick Big Cookie"),
            autoClickGoldenCookie: t("AutoClick %1", loc("Golden cookie")),
            autoClickWrinklers: t("AutoClick %1", loc("wrinkler")),
            autoBuyUpgrades: t("AutoBuy %1", loc("Upgrades")),
            autoBuyBuildings: t("AutoBuy %1", loc("Buildings")),
            autoBuyElderPledge: t("AutoBuy %1", loc("[Upgrade name 74]Elder Pledge")),
            autoClickReindeer: t("AutoClick %1", loc("Reindeer")),
            autoClickFortuneNews: t("AutoClick News"),
            autoHarvestSugarLump: t("AutoHarvest %1", loc("sugar lump")),
            autoSpellOnBuff: t("AutoSpellCast %1", loc("Force the Hand of Fate")),
            autoSwitchSeason: t("AutoSwitch Seasons"),
            autoTrainDragon: t("AutoTrain Dragon"),
            autoSetSpirits: t("AutoSet Spirits"),
            autoToggleGoldenSwitch: t("AutoToggle %1", loc("[Upgrade name 327]Golden switch")),
            autoHireBrokers: t("AutoHire Brokers"),
            autoChocolateEgg: t("AutoBuy %1", loc("[Upgrade name 227]Chocolate egg")),
            autoSellBuilding: t("AutoSell Buildings"),
            grimoireDecimals: t("%1 decimals", loc("Grimoire")),
        };
    }

    CookieAssistant2.getMenuString = function () {
        let m = CookieAssistant2.MenuHelper;
        let t = CookieAssistant2.loc;
        let flags = CookieAssistant2.config.flags;
        let particular = CookieAssistant2.config.particular;
        let modes = CookieAssistant2.modes;
        CookieAssistant2.menuChoices = {};
        let label = (text) => '<label>' + text + '</label>';
        let buildingName = CookieAssistant2.BuildingName;
        //Choices of a setting that holds one of a list of modes. values limits them to some of the modes.
        let modeChoices = (list, values) => (values || Object.keys(list).map(Number))
            .map(value => ({value: value, text: CookieAssistant2.modeText(list[value])}));

        //Sentences shared by a feature's help text and the tip of the setting they describe
        let wrinklerWhenTip = t("Wrinklers can be popped as soon as they feed, or left to eat a set amount first so they give back more.");
        let maxTip = t("Max buys as many as you can afford, starting with the most expensive building.");
        let buildingMaxTip = t("Each building can have a max, so your cookies go to the others once it is reached.");
        let sacrificeTip = t("It can also buy the buildings a training step needs, when you can afford them all, and buy back the ones sacrificed.");

        //Name of each feature: its toggle button, and the title of the lists its settings open
        let names = CookieAssistant2.FeatureNames();

        //What each feature does: the toggle button's tooltip, and the help text under it
        let help = {
            autoClickBigCookie: t("Clicks the big cookie for you, many times a second. Mode picks whether it always clicks or only while buffs are active."),
            autoClickGoldenCookie: t("Clicks golden cookies as soon as they appear. Mode can leave wrath cookies alone, since they can have bad effects."),
            autoClickWrinklers: t("Pops wrinklers once they are feeding on the big cookie, giving you back the cookies they ate. Mode can keep shiny wrinklers safe.") + ' ' + wrinklerWhenTip,
            autoBuyUpgrades: t("Buys every upgrade you can afford. Mode can skip research, or skip the upgrade that starts the Grandmapocalypse. Switches and vaulted upgrades are never bought."),
            autoBuyBuildings: t("Buys buildings whenever you can afford them, in steps of the amount set by Mode.") + ' ' + maxTip + ' '
                + buildingMaxTip + ' '
                + t("Skipped buildings stay at the number you have. The Godzamok Assistant and dragon training still buy back what they sell."),
            autoBuyElderPledge: t("Buys Elder Pledge whenever it is in the store, which calms the grandmas for a while."),
            autoClickReindeer: t("Clicks reindeer during the Christmas season."),
            autoClickFortuneNews: t("Clicks fortunes when they appear in the news ticker."),
            autoHarvestSugarLump: t("Harvests sugar lumps as soon as they are ripe."),
            autoSpellOnBuff: t("Casts this spell when your magic and your active buffs meet the conditions you pick. Needs the Wizard tower minigame."),
            autoSwitchSeason: t("Switches seasons in the order you pick until you own every seasonal upgrade, then stays in the last one, or in the season you pick under \"When done\". It also upgrades Santa, and pauses the Elder Pledge assist while it collects Halloween cookies, so wrinklers can appear."),
            autoTrainDragon: t("Trains the dragon whenever you can afford the next level, sets the two auras you pick once it is fully trained, and pets it for its drops.") + ' ' + sacrificeTip,
            autoSetSpirits: t("Puts the spirits you pick into any empty Pantheon slot. Spirits you slot yourself are left alone."),
            autoToggleGoldenSwitch: t("Turns the Golden switch on when your buffs match \"Enable when\", and off again when they match \"Disable when\"."),
            autoHireBrokers: t("Hires stockbrokers and upgrades your office in the Stock Market whenever you can."),
            autoChocolateEgg: t("Saves the Chocolate egg until you ascend. Then it sells all your buildings and buys the egg, so the egg gives you as many cookies as possible."),
            autoSellBuildingSimple: t("Sells the buildings you pick when the buffs you choose are active, to trigger Godzamok's bonus, and can buy them back afterwards. Needs Godzamok in the Pantheon."),
            autoSellBuilding: t("Sells buildings when the buffs you pick are active, to trigger Godzamok's bonus, and can buy them back afterwards. Add a config for each building you want to sell. Needs Godzamok in the Pantheon."),
        };

        //A feature's row: its toggle, then its settings, dimmed while the feature is off, then its help text.
        //section is the id of the section the row is in, which decides whether the interval box shows.
        let feature = (section, key, settings, featureHelp) => {
            featureHelp = featureHelp || help[key];
            settings = (settings || '') + m.Interval(section, key);
            return '<div class="listing">'
                + m.ToggleButton(flags, key, 'CookieAssistant2_' + key, names[key], featureHelp)
                + m.Dim(!flags[key], settings)
                + (settings ? '<br />' : '')
                + m.Help(featureHelp)
                + '</div>';
        };

        //Help on/off
        let helpCallback = "CookieAssistant2.ToggleHelp(); PlaySound('snd/tick.mp3');";
        let helpText = t("Shows a short explanation under each feature. When it is off, hover the i icons to read them. Hover any button for a tip.");
        let str = '<div class="listing">'
            + `<a id="CookieAssistant2_showHelp" class="smallFancyButton prefButton option${CookieAssistant2.config.showHelp ? '' : ' off'}" ${m.Tip(helpText)} ${Game.clickStr}="${helpCallback}">${t("Help")} ${loc(CookieAssistant2.config.showHelp ? 'ON' : 'OFF')}</a>`
            + m.Info(helpText);
        if (!CookieAssistant2.config.showHelp) {
            let tipsCallback = "CookieAssistant2.ToggleTips(); PlaySound('snd/tick.mp3');";
            let tipsText = t("Shows a tip when you hover a button, setting or box. The i icons still work when this is off.");
            str += `<a id="CookieAssistant2_showTips" class="smallFancyButton prefButton option${CookieAssistant2.config.showTips ? '' : ' off'}" ${m.Tip(tipsText)} ${Game.clickStr}="${tipsCallback}">${t("Hover tips")} ${loc(CookieAssistant2.config.showTips ? 'ON' : 'OFF')}</a>`;
        }
        let isAnyOpen = CookieAssistant2.sections.some(id => !CookieAssistant2.config.collapsed[id]);
        str += m.ActionButton(`CookieAssistant2.CollapseAllSections(${isAnyOpen ? 1 : 0});`, isAnyOpen ? t("Collapse all") : t("Expand all"), isAnyOpen ? t("Collapses every section.") : t("Expands every section."))
            + m.Help(helpText)
            + '</div>';

        str += m.Section('basic', t("Basic Assists"), true);

        //Big Cookie click
        str += feature('basic', 'autoClickBigCookie',
            label(t("Mode"))
            + m.Choice('bigCookie.mode', names.autoClickBigCookie, modeChoices(modes.bigCookie), t("When to click the big cookie."))
            + label(t("Clicking sound"))
            + m.Choice('bigCookie.isMute', names.autoClickBigCookie, [{value: 1, text: t("Muted")}, {value: 0, text: t("Enabled")}], t("Mutes or plays the big cookie's click sound while the mod clicks.")));

        //Golden Cookie click
        str += feature('basic', 'autoClickGoldenCookie',
            label(t("Mode"))
            + m.Choice('golden.mode', names.autoClickGoldenCookie, modeChoices(modes.golden), t("Which golden cookies to click.")));

        //Destroy Wrinklers
        let wrinklerSettings = label(t("Mode"))
            + m.Choice('wrinkler.mode', names.autoClickWrinklers, modeChoices(modes.wrinkler), t("Which wrinklers to pop."))
            + label(t("Pop when"))
            + m.Choice('wrinkler.when', names.autoClickWrinklers, modeChoices(modes.wrinkler_when), wrinklerWhenTip);
        if (modes.wrinkler_when[particular.wrinkler.when].isEaten) {
            wrinklerSettings += label(t("Seconds of production"))
                + m.InputBox("CookieAssistant2_Amount_autoClickWrinklers", 60, particular.wrinkler.amount, "CookieAssistant2.ChangeWrinklerAmount(this)", t("A wrinkler is popped once it has eaten this many seconds' worth of your cookies per second, not counting buffs. 3600 is one hour of production."));
        }
        str += feature('basic', 'autoClickWrinklers', wrinklerSettings);

        //Upgrade automatic purchase
        str += feature('basic', 'autoBuyUpgrades',
            label(t("Mode"))
            + m.Choice('upgrades.mode', names.autoBuyUpgrades, modeChoices(modes.upgrades), t("Which upgrades to buy.")));

        //building automatic purchase
        let buildingsSettings = label(t("Mode"))
            + m.Choice('buildings.mode', names.autoBuyBuildings, modeChoices(modes.buildings), t("Buys each building up to the next multiple of this number, or a custom amount with Buy.") + ' ' + maxTip);
        if (modes.buildings[particular.buildings.mode].isCustom) {
            buildingsSettings += label(t("Amount"))
                + m.InputBox("CookieAssistant2_Amount_autoBuyBuildings", 40, particular.buildings.amount, "CookieAssistant2.ChangeBuyAmount(this)", t("How many of each building to buy at a time."));
        }
        //The buildings to buy, as a sentence: all, none, all but one or two by name, or some
        let skipped = Game.ObjectsById.filter(building => particular.buildings.skip.includes(building.id));
        let bought = Game.ObjectsById.length - skipped.length;
        let buySummary = skipped.length === 0 ? t("All buildings")
            : bought === 0 ? t("No buildings")
            : skipped.length <= 2 ? t("All except %1", skipped.map(buildingName).join(', '))
            : t("Some buildings");
        buildingsSettings += label(loc("Buildings"))
            + `<a id="CookieAssistant2_buySkip" class="option" ${m.Tip(t("Which buildings to buy. Skipped buildings stay at the number you have.") + ' ' + buildingMaxTip, t("Click to choose from a list."))} ${Game.clickStr}="CookieAssistant2.OpenBuySkipPicker();">${buySummary}</a>`;
        if (bought === 0) {
            buildingsSettings += label(t("(every building is skipped, so nothing is bought)"));
        }
        str += feature('basic', 'autoBuyBuildings', buildingsSettings);

        //ElderPledge automatic purchase
        str += feature('basic', 'autoBuyElderPledge',
            label(t("This feature will also automatically purchase \"%1\".", loc("[Upgrade name 87]Sacrificial rolling pins")))
            + (CookieAssistant2.IsPledgePaused() ? label(t("(paused for Halloween)")) : ''));

        //reindeer click
        str += feature('basic', 'autoClickReindeer');

        //FortuneNewsClick
        str += feature('basic', 'autoClickFortuneNews');

        //Automatic sugar ball harvesting
        str += feature('basic', 'autoHarvestSugarLump');

        str += "<br>"
        str += m.SectionEnd();
        str += m.Section('advanced', t("Advanced Assists"), true);

        //Auto cast Force the Hand of Fate
        str += feature('advanced', 'autoSpellOnBuff',
            label(t("Mode"))
            + m.Choice('spell.mode', names.autoSpellOnBuff, modeChoices(modes.spell), t("How much magic you need before the spell is cast."))
            + label(t("and"))
            + m.Choice('spell.mode2', names.autoSpellOnBuff, modeChoices(modes.spell_buff), t("How many buffs must be active before the spell is cast.")));

        //Automatic season switching
        let seasonChoices = modeChoices(modes.season, CookieAssistant2.cycleSeasons);
        let orderTip = t("The order to switch seasons in. A season you own every upgrade of is skipped. Picking a season that is already in the order swaps the two.");
        let seasonSettings = label(t("Order"));
        particular.season.order.forEach((index, place) => {
            seasonSettings += m.Choice('season.order.' + place, names.autoSwitchSeason, seasonChoices, orderTip);
        });
        seasonSettings += label(t("When done"))
            + m.Choice('season.afterComplete', names.autoSwitchSeason,
                [{value: -1, text: t("Stay in the last one")}].concat(modeChoices(modes.season, [0, 5])),
                t("What to do once you own every seasonal upgrade: stay in the last season of the order, end the season, or switch to Business day."));
        str += feature('advanced', 'autoSwitchSeason', seasonSettings);

        //Dragon automatic training
        let auraTip = t("The aura to set once the dragon is fully trained.");
        let auraChoices = Object.keys(Game.dragonAuras).map(Number)
            .map(id => ({value: id, text: Game.dragonAuras[id].dname, icon: Game.dragonAuras[id].pic}));
        str += feature('advanced', 'autoTrainDragon',
            label(t("Aura %1", 1))
            + m.Choice('dragon.aura1', t("Aura %1", 1), auraChoices, auraTip)
            + label(t("Aura %1", 2))
            + m.Choice('dragon.aura2', t("Aura %1", 2), auraChoices, auraTip)
            + label(t("Sacrifices"))
            + m.Choice('dragon.buyBack', names.autoTrainDragon, [{value: 1, text: t("Buy and buy back")}, {value: 0, text: t("Do nothing")}], sacrificeTip));

        //Pantheon slot automatic set
        let spiritSettings;
        if (Game.Objects['Temple'].minigame !== undefined && Game.Objects['Temple'].minigameLoaded) {
            let spiritTip = t("The spirit to put in this slot when it is empty.");
            let spiritChoices = Game.Objects['Temple'].minigame.godsById.map(god => ({value: god.id, text: god.name, icon: god.icon}));
            spiritSettings = label(loc("Diamond slot"))
                + m.Choice('spirits.slot1', loc("Diamond slot"), spiritChoices, spiritTip)
                + label(loc("Ruby slot"))
                + m.Choice('spirits.slot2', loc("Ruby slot"), spiritChoices, spiritTip)
                + label(loc("Jade slot"))
                + m.Choice('spirits.slot3', loc("Jade slot"), spiritChoices, spiritTip);
        } else {
            spiritSettings = '<label>⚠️' + t("You have not unlocked the Pantheon yet. This feature will not be available until it is unlocked.") + '</label>';
        }
        str += feature('advanced', 'autoSetSpirits', spiritSettings);

        //Golden switch automatic switching
        str += feature('advanced', 'autoToggleGoldenSwitch',
            label(t("Enable when"))
            + m.Choice('goldenSwitch.enable', names.autoToggleGoldenSwitch, modeChoices(modes.goldenSwitch_enable), t("The buffs needed to turn the Golden switch on."))
            + label(t("Disable when"))
            + m.Choice('goldenSwitch.disable', names.autoToggleGoldenSwitch, modeChoices(modes.goldenSwitch_disable), t("When to turn the Golden switch off again.")));

        //broker auto hire
        str += feature('advanced', 'autoHireBrokers');

        str += "<br>"
        str += m.SectionEnd();

        str += m.Section('ascension', t("Ascension Assists"));
        //ChocolateEgg
        str += feature('ascension', 'autoChocolateEgg');
        str += "<br>"
        str += m.SectionEnd();

        str += m.Section('godzamok', t("Godzamok Assistant"), true);
        //building automatic sale
        let isSimpleSell = !!particular.sell.simple;
        let sellHelp = isSimpleSell ? help.autoSellBuildingSimple : help.autoSellBuilding;
        let sellSettings = m.Interval('godzamok', 'autoSellBuilding');
        str += '<div class="listing">' + m.ToggleButton(flags, 'autoSellBuilding', 'CookieAssistant2_autoSellBuilding', names.autoSellBuilding, sellHelp)
            + m.Dim(!flags.autoSellBuilding, sellSettings)
            + (m.Help(sellHelp) || '<br>');
        //Everything below belongs to the toggle above, so it is dimmed with it
        str += flags.autoSellBuilding ? '<div>' : `<div style="${m.dimStyle}">`;
        let setupTip = t("Simple sells the buildings you pick under one rule. Custom has a config for each building, with its own amount and rule. The first time you switch to Simple, it takes its buildings and rule from your configs.");
        let setupCallback = "CookieAssistant2.ToggleSellSetup(); PlaySound('snd/tick.mp3');";
        str += label(t("Setup"))
            + `<a id="CookieAssistant2_sellSetup" class="option" ${m.Tip(setupTip, t("Click to change."))} ${Game.clickStr}="${setupCallback}" oncontextmenu="${setupCallback} return false;">` + (isSimpleSell ? t("Simple") : t("Custom")) + '</a><br>';
        let stackCallback = "CookieAssistant2.ToggleStack(); PlaySound('snd/tick.mp3');";
        let stackText = t("Keeps selling and buying back on every check while Devastation is active, instead of once. Each sale adds to the same Devastation, so clicks get much stronger, but every round costs cookies. Works best with a short interval, such as 250.");
        str += `<a id="CookieAssistant2_stackDevastation" class="smallFancyButton prefButton option${particular.sell.stack ? '' : ' off'}" ${m.Tip(stackText)} ${Game.clickStr}="${stackCallback}">${t("Stack Devastation")} ${loc(particular.sell.stack ? 'ON' : 'OFF')}</a>`
            + m.Info(stackText)
            + m.Interval('godzamok', 'stackDevastation');
        str += m.Help(stackText) || '<br>';
        let onceText = t("Sells only once for each buff picked under When, instead of again each time Devastation wears off. It sells again when a new buff starts. With Stack Devastation, it stacks through the first Devastation only. No effect when selling Always.");
        str += `<a id="CookieAssistant2_sellOnce" class="smallFancyButton prefButton option${particular.sell.once ? '' : ' off'}" ${m.Tip(onceText)} ${Game.clickStr}="CookieAssistant2.ToggleSellOption('once'); PlaySound('snd/tick.mp3');">${t("Once per buff")} ${loc(particular.sell.once ? 'ON' : 'OFF')}</a>`
            + m.Info(onceText);
        str += m.Help(onceText) || '<br>';
        let whenTip = t("The buffs needed before selling.");
        if (isSimpleSell) {
            let sellOption = (key, label, tip) => `<a class="smallFancyButton prefButton option${particular.sell[key] ? '' : ' off'}" ${m.Tip(tip)} ${Game.clickStr}="CookieAssistant2.ToggleSellOption('${key}'); PlaySound('snd/tick.mp3');">${label} ${loc(particular.sell[key] ? 'ON' : 'OFF')}</a>`;
            str += label(t("Sell"));
            let pickTip = m.Tip(t("Click a building to sell it, or to stop selling it."));
            for (const building of Game.ObjectsById) {
                str += `<a class="option${particular.sell.simpleTargets.includes(building.id) ? '' : ' off'}" ${pickTip} ${Game.clickStr}="CookieAssistant2.ToggleSellTarget(${building.id}); PlaySound('snd/tick.mp3');">${buildingName(building)}</a>`;
            }
            str += '<br>'
                + label(t("When"))
                + m.Choice('sell.simpleWhen', names.autoSellBuilding, modeChoices(modes.sell_buildings, CookieAssistant2.simpleSellWhen), whenTip)
                + sellOption('simpleBuyBack', t("Buy back"), t("Buys back the buildings it sold."))
                + sellOption('simpleKeepOne', t("Keep one of each"), t("Leaves one of each building instead of selling them all."))
                + '<br>';
        } else {
            //The game's building icons are not the Business Day ones
            let buildingChoices = Game.ObjectsById.map(building => ({value: building.id, text: buildingName(building), building: building}));
            str += '<a class="option" ' + m.Tip(t("Adds a config: one building to sell, and when.")) + ' ' + Game.clickStr + '="CookieAssistant2.addSellConfig(); Game.UpdateMenu(); PlaySound(\'snd/tick.mp3\');">' + t("Add Config") + '</a>';
            if (particular.sell.isAfterSell.length > 0) {
                str += '<a class="option" ' + m.Tip(t("Removes the last config in the list.")) + ' ' + Game.clickStr + '="CookieAssistant2.removeSellConfig(); Game.UpdateMenu(); PlaySound(\'snd/tick.mp3\');">' + t("Remove Last") + '</a>';
            }
            str += '<div class="listing">'
                + '<ol style="list-style: inside decimal;">';
            for (let i = 0; i < particular.sell.isAfterSell.length; i++) {
                let configTitle = names.autoSellBuilding + ' ' + (i + 1);
                str += '<li>'
                    + label(t("Mode"))
                    + m.Choice('sell.sell_mode.' + i, configTitle, modeChoices(modes.sell_buildings_mode), t("How many to sell: all of them, a set number, or a percentage."))
                    + label(t("Target"))
                    + m.Choice('sell.target.' + i, configTitle, buildingChoices, t("The building to sell."));
                if (particular.sell.sell_mode[i] === 1) { //Set
                    str += label(t("Amount"))
                        + m.InputBox("CookieAssistant2_Amount_autoSellBuilding_" + i, 40, particular.sell.amount[i], "CookieAssistant2.config.particular.sell.amount[" + i + "] = this.value;", t("How many of this building to sell."))
                }
                if (particular.sell.sell_mode[i] === 2) { //Percentage
                    str += label(t("Percentage"))
                        + m.InputBox("CookieAssistant2_Amount_autoSellBuilding_" + i, 40, particular.sell.amount[i], "if(this.value < 0){this.value = 0}; if(this.value > 100) {this.value = 100}; CookieAssistant2.config.particular.sell.amount[" + i + "] = parseInt(this.value).toPrecision();", t("The percentage of this building to sell, from 0 to 100."))
                }
                str += label(t("When"))
                    + m.Choice('sell.activate_mode.' + i, configTitle, modeChoices(modes.sell_buildings), whenTip)
                    + label(t("Then"))
                    + m.Choice('sell.after_mode.' + i, configTitle, modeChoices(modes.sell_buildings_after), t("What to do after selling."))
                    + '<br></li>';
            }

            str += '</ol>'
                + '</div>';
        }
        str += '</div>'
            + '</div>';

        if (flags.autoSellBuilding) {
            let temple = Game.Objects['Temple'].minigame;
            if (temple === undefined || !Game.Objects['Temple'].minigameLoaded || !temple.slot.includes(2)) {
                str += "<label><b style='color: #ff3705'>⚠️" + (isSimpleSell ? t("Godzamok is not in the Pantheon, so nothing is sold.") : t("Godzamok is not set, so there may be no benefit from enabling this.")) + "</b></label><br />";
            }
        }

        str += "<br />"
        str += m.SectionEnd();
        str += m.Section('misc', t("Misc"));
        let decimalsHelp = t("Shows the magic in the Grimoire's bar with two decimal places, such as 52.37/81.40.");
        str += '<div class="listing">'
            + m.ToggleButton(flags, 'grimoireDecimals', 'CookieAssistant2_grimoireDecimals', names.grimoireDecimals, decimalsHelp)
            + m.Help(decimalsHelp)
            + '</div>';
        str += '<div class="listing">'
            + m.ActionButton("Steam.openLink('https://steamcommunity.com/sharedfiles/filedetails/?id=2596469882');", t("Original Cookie Assistant"), t("Opens the Workshop page of the original Cookie Assistant, which this mod is based on."))
            + m.ActionButton("CookieAssistant2.ConfirmRestoreDefault();", t("Restore Default"), t("Turns every feature off and puts all settings back to their defaults."))
            + m.ActionButton("Steam.openLink(CookieAssistant2.workshopUrl);", t("Get more information"), t("Opens this mod's Workshop page."))
            + '</div>'
        str += '<div class="listing">'
            + m.ActionButton("CookieAssistant2.ReportBug();", t("Report a bug"), t("Makes a report with your save and your mod list, to paste into the Bug Reports discussion."))
            + m.ActionButton("CookieAssistant2.ReadReport();", t("Read a report"), t("Shows everything in a bug report. Paste the report to read it."))
            + '<label>(' + t("you see everything in a report before you post it") + ')</label>'
            + '</div>'
        str += '<div class="listing">'
            + '<label>' + t("Version: %1", CookieAssistant2.version) + '</label>'
            + '</div>'
        str += m.SectionEnd();

        return str;
    }

    //Value of a setting under config.particular, by its path, such as 'dragon.aura1' or 'sell.target.2'
    CookieAssistant2.GetSetting = function (path) {
        return path.split('.').reduce((value, key) => value[key], CookieAssistant2.config.particular);
    }

    CookieAssistant2.SetSetting = function (path, value) {
        let keys = path.split('.');
        let last = keys.pop();
        let parent = keys.reduce((parent, key) => parent[key], CookieAssistant2.config.particular);
        //A season picked for a place in the season order swaps places with the one there, so each season stays in it once
        if (parent === CookieAssistant2.config.particular.season.order) {
            let other = parent.indexOf(value);
            if (other !== -1) {
                parent[other] = parent[last];
            }
        }
        parent[last] = value;
    }

    //Moves a setting to its next choice, or to the one before with direction -1
    CookieAssistant2.StepChoice = function (path, direction) {
        let choices = CookieAssistant2.menuChoices[path].choices;
        let index = choices.findIndex(choice => choice.value === CookieAssistant2.GetSetting(path));
        CookieAssistant2.SetSetting(path, choices[(index + direction + choices.length) % choices.length].value);
        PlaySound('snd/tick.mp3');
        Game.UpdateMenu();
    }

    //Opens the list of a setting's choices, with the current one lit
    CookieAssistant2.OpenPicker = function (path) {
        let setting = CookieAssistant2.menuChoices[path];
        let current = CookieAssistant2.GetSetting(path);
        //Long lists go in two columns, in a wider box
        let isWide = setting.choices.length > 8;
        let str = '<id CookieAssistant2Picker><h3>' + setting.title + '</h3>'
            + '<div class="block" style="text-align:left;">'
            + '<div style="font-size:11px;opacity:0.65;margin:0px 4px 6px;">' + setting.tip + '</div>';
        setting.choices.forEach((choice, index) => {
            str += `<a class="option${choice.value === current ? '' : ' off'}" style="display:inline-block;box-sizing:border-box;text-align:left;${isWide ? 'width:calc(50% - 8px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' : 'width:calc(100% - 8px);'}" ${Game.clickStr}="CookieAssistant2.PickChoice('${path}', ${index});">`
                + CookieAssistant2.ChoiceIcon(choice, 'margin-right:-8px;')
                + choice.text + '</a>';
        });
        str += '</div>';
        Game.tooltip.hide();
        PlaySound('snd/tick.mp3');
        Game.Prompt(str, [loc("Cancel")], 0, isWide ? 'widePrompt' : '');
    }

    //A building's name as the store shows it: Business Day has its own names
    CookieAssistant2.BuildingName = function (building) {
        return Game.season === "fools" ? Game.foolObjects[building.name].name : building.dname;
    }

    //A building's picture at the size of tinyIcon. The game's building icons do not match the Business Day names,
    //so in Business Day it is the store's picture from buildings.png instead.
    CookieAssistant2.BuildingIcon = function (building, css) {
        if (Game.season !== "fools") {
            return tinyIcon([building.iconColumn, 0], css);
        }
        //buildings.png has 64px tiles, drawn at 48px like icons.png. Column 2 holds the Business Day pictures.
        return `<div class="icon tinyIcon" style="vertical-align:middle;display:inline-block;background:url(${Game.resPath}img/buildings.png?v=${Game.version}) -96px -${building.icon * 48}px / 192px auto;transform:scale(0.5);margin:-16px;${css || ''}"></div>`;
    }

    //The picture of a choice in a list or on its button: a building, an icon, or nothing
    CookieAssistant2.ChoiceIcon = function (choice, css) {
        if (choice.building) {
            return CookieAssistant2.BuildingIcon(choice.building, css);
        }
        return choice.icon ? tinyIcon(choice.icon, css) : '';
    }

    //Opens the list of buildings AutoBuy Buildings buys, each with its max. A click buys or skips one at once, so several can be changed before Done.
    CookieAssistant2.OpenBuySkipPicker = function () {
        let t = CookieAssistant2.loc;
        let {skip, max} = CookieAssistant2.config.particular.buildings;
        let maxBox = (id, value, onChange) => `<input type="text" id="${id}" class="option" style="width:40px;box-sizing:content-box;text-align:center;margin:2px 4px;" value="${value}"${onChange ? ` onChange="${onChange}"` : ''}>`;
        let str = '<id CookieAssistant2BuySkip><h3>' + CookieAssistant2.FeatureNames().autoBuyBuildings + '</h3>'
            + '<div class="block" style="text-align:left;">'
            + '<div style="font-size:11px;opacity:0.65;margin:0px 4px 6px;">' + t("Lit buildings are bought. Click a building to skip it, or to buy it again.")
            + ' ' + t("The number is that building's max. Leave it empty for no max.") + '</div>';
        for (const building of Game.ObjectsById) {
            let isSkipped = skip.includes(building.id);
            str += '<div style="display:inline-flex;align-items:center;box-sizing:border-box;width:50%;padding-right:4px;">'
                + `<a id="CookieAssistant2_buySkip_${building.id}" class="option${isSkipped ? ' off' : ''}" style="flex:1;min-width:0;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" ${Game.clickStr}="CookieAssistant2.ToggleBuySkip(${building.id});">`
                + CookieAssistant2.BuildingIcon(building, 'margin-right:-8px;')
                + CookieAssistant2.BuildingName(building) + '</a>'
                + `<span id="CookieAssistant2_buyMaxCell_${building.id}" style="opacity:${isSkipped ? 0.4 : 1};">`
                + maxBox('CookieAssistant2_buyMax_' + building.id, max[building.id] || '', `CookieAssistant2.ChangeBuyMax(${building.id}, this);`)
                + '</span></div>';
        }
        str += '<div style="display:flex;align-items:center;flex-wrap:wrap;margin-top:6px;">'
            + `<a class="option" ${Game.clickStr}="CookieAssistant2.SetBuySkip(0);">${t("Buy all")}</a>`
            + `<a class="option" ${Game.clickStr}="CookieAssistant2.SetBuySkip(1);">${t("Skip all")}</a>`
            + `<span style="margin-left:auto;" ${CookieAssistant2.MenuHelper.Tip(t("Sets the same max for every building. Leave it empty to remove them all."))}>`
            + `<label>${t("Max for all")}</label>`
            + maxBox('CookieAssistant2_buyMaxAll', '')
            + `<a class="option" ${Game.clickStr}="CookieAssistant2.ApplyBuyMaxToAll();">${t("Apply")}</a>`
            + '</span></div></div>';
        Game.tooltip.hide();
        PlaySound('snd/tick.mp3');
        Game.Prompt(str, [[loc("Done"), "Game.ClosePrompt();"]], 0, 'widePrompt');
        //Enter saves the box that is being typed in, instead of closing the list
        for (const building of Game.ObjectsById) {
            CookieAssistant2.KeepEnterInBox(l('CookieAssistant2_buyMax_' + building.id));
        }
        let allBox = l('CookieAssistant2_buyMaxAll');
        CookieAssistant2.KeepEnterInBox(allBox);
        allBox.addEventListener('keyup', e => {
            if (e.keyCode == 13) {
                CookieAssistant2.ApplyBuyMaxToAll();
            }
        });
    }

    //The max typed in a box: a whole number of at least 1, 0 for no max (an empty box or 0), or null if it is neither
    CookieAssistant2.ParseBuyMax = function (value) {
        let max = Number(String(value).replace(/[\s,_]/g, ''));
        return Number.isFinite(max) && max >= 0 ? Math.round(max) : null;
    }

    //Sets a building's max from its box in the list
    CookieAssistant2.ChangeBuyMax = function (id, input) {
        let buildings = CookieAssistant2.config.particular.buildings;
        let max = CookieAssistant2.ParseBuyMax(input.value);
        if (max === null) {
            Game.Notify(CookieAssistant2.name, CookieAssistant2.loc("Please input only positive numbers"));
        } else if (max === 0) {
            delete buildings.max[id];
        } else {
            buildings.max[id] = max;
        }
        input.value = buildings.max[id] || '';
    }

    //Gives every building the max in the "Max for all" box, or none if it is empty
    CookieAssistant2.ApplyBuyMaxToAll = function () {
        let allBox = l('CookieAssistant2_buyMaxAll');
        let max = CookieAssistant2.ParseBuyMax(allBox.value);
        if (max === null) {
            Game.Notify(CookieAssistant2.name, CookieAssistant2.loc("Please input only positive numbers"));
            allBox.value = '';
            return;
        }
        let buildings = CookieAssistant2.config.particular.buildings;
        buildings.max = {};
        for (const building of Game.ObjectsById) {
            if (max > 0) {
                buildings.max[building.id] = max;
            }
            l('CookieAssistant2_buyMax_' + building.id).value = max || '';
        }
        PlaySound('snd/tick.mp3');
    }

    CookieAssistant2.ToggleBuySkip = function (id) {
        let buildings = CookieAssistant2.config.particular.buildings;
        buildings.skip = buildings.skip.includes(id)
            ? buildings.skip.filter(skipId => skipId !== id)
            : buildings.skip.concat(id).sort((a, b) => a - b);
        CookieAssistant2.UpdateBuySkip();
    }

    //Buys every building (0) or skips every building (1)
    CookieAssistant2.SetBuySkip = function (isSkip) {
        CookieAssistant2.config.particular.buildings.skip = isSkip ? Game.ObjectsById.map(building => building.id) : [];
        CookieAssistant2.UpdateBuySkip();
    }

    //Lights the list's buttons to match the setting, and redraws the menu behind it
    CookieAssistant2.UpdateBuySkip = function () {
        let skip = CookieAssistant2.config.particular.buildings.skip;
        for (const building of Game.ObjectsById) {
            let button = l('CookieAssistant2_buySkip_' + building.id);
            if (button) {
                button.classList.toggle('off', skip.includes(building.id));
                l('CookieAssistant2_buyMaxCell_' + building.id).style.opacity = skip.includes(building.id) ? 0.4 : 1;
            }
        }
        PlaySound('snd/tick.mp3');
        Game.UpdateMenu();
    }

    CookieAssistant2.PickChoice = function (path, index) {
        CookieAssistant2.SetSetting(path, CookieAssistant2.menuChoices[path].choices[index].value);
        PlaySound('snd/tick.mp3');
        Game.ClosePrompt();
        Game.UpdateMenu();
    }

    //Shows or hides the interval boxes of a section
    CookieAssistant2.ToggleIntervals = function (id) {
        CookieAssistant2.showIntervals[id] = !CookieAssistant2.showIntervals[id];
        Game.UpdateMenu();
    }

    CookieAssistant2.CollapseAllSections = function (isCollapsed) {
        for (const id of CookieAssistant2.sections) {
            CookieAssistant2.config.collapsed[id] = isCollapsed;
        }
        Game.tooltip.hide();
        Game.UpdateMenu();
    }

    CookieAssistant2.ConfirmRestoreDefault = function () {
        Game.Prompt('<id CookieAssistant2RestoreDefault><h3>' + CookieAssistant2.loc("Restore Default") + '</h3>'
            + '<div class="block">' + CookieAssistant2.loc("Turn every feature off and put all settings back to their defaults?") + '</div>',
            [[loc("Yes"), "Game.ClosePrompt(); CookieAssistant2.restoreDefaultConfig(2); CookieAssistant2.DoAction(); Game.UpdateMenu();"], loc("No")]);
    }

    CookieAssistant2.ToggleHelp = function () {
        CookieAssistant2.config.showHelp = CookieAssistant2.config.showHelp ? 0 : 1;
        Game.UpdateMenu();
    }

    CookieAssistant2.ToggleTips = function () {
        CookieAssistant2.config.showTips = CookieAssistant2.config.showTips ? 0 : 1;
        //The tip under the cursor belongs to the button being replaced, so it would stay open
        Game.tooltip.hide();
        Game.UpdateMenu();
    }

    CookieAssistant2.ToggleStack = function () {
        CookieAssistant2.config.particular.sell.stack = CookieAssistant2.config.particular.sell.stack ? 0 : 1;
        //Restarts the Godzamok Assistant on the interval that goes with the new setting
        CookieAssistant2.DoAction();
        Game.UpdateMenu();
    }

    //Switches the Godzamok Assistant between the simple setup and a config per building
    CookieAssistant2.ToggleSellSetup = function () {
        let sell = CookieAssistant2.config.particular.sell;
        CookieAssistant2.FinishBuyBacks();
        sell.simple = sell.simple ? 0 : 1;
        if (sell.simple) {
            CookieAssistant2.CarryOverSellConfigs();
        }
        Game.tooltip.hide();
        Game.UpdateMenu();
    }

    //Picks or unpicks a building of the simple setup
    CookieAssistant2.ToggleSellTarget = function (id) {
        let sell = CookieAssistant2.config.particular.sell;
        if (sell.simpleTargets.includes(id)) {
            CookieAssistant2.FinishBuyBacks();
            sell.simpleTargets = sell.simpleTargets.filter(target => target !== id);
        } else {
            sell.simpleTargets.push(id);
            sell.simpleTargets.sort((a, b) => a - b);
        }
        Game.UpdateMenu();
    }

    CookieAssistant2.ToggleSellOption = function (key) {
        let sell = CookieAssistant2.config.particular.sell;
        sell[key] = sell[key] ? 0 : 1;
        if (key === 'once') {
            CookieAssistant2.sellWaiting = {};
        }
        Game.UpdateMenu();
    }

    CookieAssistant2.ToggleSection = function (id) {
        CookieAssistant2.config.collapsed[id] = CookieAssistant2.config.collapsed[id] ? 0 : 1;
        Game.UpdateMenu();
    }

    CookieAssistant2.Toggle = function (prefName) {
        CookieAssistant2.config.flags[prefName] = CookieAssistant2.config.flags[prefName] ? 0 : 1;
        if (prefName === 'autoSwitchSeason') {
            CookieAssistant2.noticedSeason = null;
            if (!CookieAssistant2.config.flags.autoSwitchSeason) {
                CookieAssistant2.RestoreCovenant();
            }
        }
        CookieAssistant2.DoAction();
        Game.UpdateMenu();
    }

    //Custom amount for the "Buy" mode of building auto-purchase
    CookieAssistant2.ChangeBuyAmount = function (input) {
        if (isNaN(input.value)) {
            input.value = 1;
            Game.Notify(CookieAssistant2.name, CookieAssistant2.loc("Please input only numbers"));
        }
        if (input.value < 1) {
            input.value = 1;
            Game.Notify(CookieAssistant2.name, CookieAssistant2.loc("Please input only positive numbers"));
        }
        CookieAssistant2.config.particular.buildings.amount = parseInt(input.value).toPrecision();
    }

    //Seconds of production a wrinkler must have eaten before it is popped
    CookieAssistant2.ChangeWrinklerAmount = function (input) {
        let seconds = Number(String(input.value).replace(/[\s,_]/g, ''));
        if (!Number.isFinite(seconds) || seconds < 0) {
            Game.Notify(CookieAssistant2.name, CookieAssistant2.loc("Please input only positive numbers"));
            input.value = CookieAssistant2.config.particular.wrinkler.amount;
            return;
        }
        CookieAssistant2.config.particular.wrinkler.amount = seconds;
    }

    //Intervals are in milliseconds. Anything that isn't a whole number of at least 1
    //(for example "2,500") would make setInterval run as fast as it can, so reject it.
    CookieAssistant2.ParseInterval = function (value) {
        let ms = Number(String(value).replace(/[\s,_]/g, ''));
        return Number.isFinite(ms) && ms >= 1 ? Math.round(ms) : null;
    }

    CookieAssistant2.ChangeInterval = function (prefName, value) {
        let ms = CookieAssistant2.ParseInterval(value);
        if (ms === null) {
            Game.Notify(CookieAssistant2.name, CookieAssistant2.loc("Please input only positive numbers"));
            let input = l('CookieAssistant2_Interval_' + prefName);
            if (input) {
                input.value = CookieAssistant2.config.intervals[prefName];
            }
            return;
        }
        CookieAssistant2.config.intervals[prefName] = ms;
        CookieAssistant2.DoAction();
    }

    CookieAssistant2.DoAction = function () {
        for (const [key, isClick] of Object.entries(CookieAssistant2.config.flags)) {
            if (CookieAssistant2.actions[key] === undefined) {
                continue;
            }
            if (isClick) {
                if (CookieAssistant2.intervalHandles[key] == null) {
                    CookieAssistant2.actions[key]();
                } else {
                    clearInterval(CookieAssistant2.intervalHandles[key]);
                    CookieAssistant2.intervalHandles[key] = null;
                    CookieAssistant2.actions[key]();
                }
            } else if (CookieAssistant2.intervalHandles[key] != null) {
                clearInterval(CookieAssistant2.intervalHandles[key]);
                CookieAssistant2.intervalHandles[key] = null;
            }
        }
    }

    CookieAssistant2.addSellConfig = function () {
        CookieAssistant2.config.particular.sell.isAfterSell.push(0);
        CookieAssistant2.config.particular.sell.target.push(0);
        CookieAssistant2.config.particular.sell.amount.push(0);
        CookieAssistant2.config.particular.sell.activate_mode.push(0);
        CookieAssistant2.config.particular.sell.after_mode.push(0);
        CookieAssistant2.config.particular.sell.sell_mode.push(0);
        CookieAssistant2.config.particular.sell.sold.push(0);
    }

    CookieAssistant2.removeSellConfig = function () {
        CookieAssistant2.config.particular.sell.isAfterSell.pop();
        CookieAssistant2.config.particular.sell.target.pop();
        CookieAssistant2.config.particular.sell.amount.pop();
        CookieAssistant2.config.particular.sell.activate_mode.pop();
        CookieAssistant2.config.particular.sell.after_mode.pop();
        CookieAssistant2.config.particular.sell.sell_mode.pop();
        CookieAssistant2.config.particular.sell.sold.pop();
    }

    //Bug reports. The player copies a report and posts it in the Bug Reports discussion: the mod sends nothing itself.
    //A report is open. It is compressed but not encrypted, and "Read a report" shows everything in one.
    //A post is the player's text, summary lines for people, then "CA2R1:" and the report JSON, deflated and in base64.
    //A longer post is split into parts "CA2R1 1/2:", "CA2R1 2/2:". docs/report-bug-scope.md has the design.
    CookieAssistant2.reportPostSize = 9000;//the longest post tested on Steam (2026-11-01). The real limit is not known.
    CookieAssistant2.reportTextSize = 1000;
    CookieAssistant2.reportUnpackedSize = 1024 * 1024;//a report that unpacks to more than this is refused
    CookieAssistant2.reportTitle = 'Cookie Assistant 2.0 bug report';

    //The report being written. Not saved: a new "Report a bug" starts empty.
    CookieAssistant2.reportDraft = {text: '', withBakeryName: 0};
    CookieAssistant2.reportPosts = [];

    CookieAssistant2.EscapeHtml = function (text) {
        return String(text === undefined || text === null ? '' : text)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    //The player's mods in load order. Paths are left out: they can hold the player's user name.
    CookieAssistant2.ReportMods = function () {
        if (typeof Steam === 'undefined' || !Steam.mods) {
            return Object.keys(Game.mods).map((id, i) => ({order: i + 1, id: id, name: id}));
        }
        let ids = (Steam.modList || []).filter(id => Steam.mods[id]);
        for (const id of Object.keys(Steam.mods)) {
            if (!ids.includes(id)) {
                ids.push(id);
            }
        }
        return ids.map((id, i) => {
            let mod = Steam.mods[id];
            let info = mod.info || {};
            return {
                order: i + 1,
                id: id,
                name: info.Name || id,
                //info.txt holds only 0.9 for this mod
                modVersion: id === 'cookieassistant2' ? CookieAssistant2.version : info.ModVersion,
                gameVersion: info.GameVersion,
                workshop: info.Workshop || '',
                folder: (/[\\/]mods[\\/]local[\\/]/.test(mod.dir || '') ? 'local/' : 'workshop/') + mod.path,
                disabled: !!mod.disabled,
            };
        });
    }

    CookieAssistant2.BuildReport = function (withBakeryName) {
        //WriteSave cancels a save the game was about to make, so ask for it again
        let toSave = Game.toSave;
        let save = Game.WriteSave(2);
        Game.toSave = toSave;
        if (!withBakeryName) {
            //Slot 2 is "start date;legacy start date;last date;bakery name;seed;..."
            let slots = save.split('|');
            let run = (slots[2] || '').split(';');
            if (run.length > 3) {
                run[3] = 'Bakery';
                slots[2] = run.join(';');
                save = slots.join('|');
            }
        }
        return {
            format: 1,
            created: new Date().toISOString(),
            game: {
                version: Game.version,
                beta: Game.beta,
                steam: typeof App !== 'undefined' && !!App,
                language: typeof locId !== 'undefined' ? locId : '',
                userAgent: navigator.userAgent,
                window: [window.innerWidth, window.innerHeight],
            },
            assistant: {version: CookieAssistant2.version},
            mods: CookieAssistant2.ReportMods(),
            brokenMods: (Game.brokenMods || []).slice(),
            errors: CookieAssistant2.errorLog.map(entry => Object.assign({}, entry)),
            save: save,
        };
    }

    CookieAssistant2.PackReport = async function (report) {
        let stream = new Blob([JSON.stringify(report)]).stream().pipeThrough(new CompressionStream('deflate'));
        let bytes = new Uint8Array(await new Response(stream).arrayBuffer());
        let binary = '';
        for (let i = 0; i < bytes.length; i += 0x8000) {
            binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        }
        return btoa(binary);
    }

    //The report in a pasted post, or an Error with a message for the player. The text is untrusted:
    //it is only parsed, and it may not unpack to more than reportUnpackedSize.
    CookieAssistant2.UnpackReport = async function (text) {
        let t = CookieAssistant2.loc;
        let damaged = new Error(t("This report is damaged. Copy the whole post again."));
        let tooLarge = new Error(t("This report is too large to read."));
        text = String(text || '');
        let block = '';
        let single = text.match(/CA2R1:([A-Za-z0-9+\/=]+)/);
        if (single) {
            block = single[1];
        } else {
            let parts = {};
            let total = 0;
            for (const match of text.matchAll(/CA2R1 (\d+)\/(\d+):([A-Za-z0-9+\/=]+)/g)) {
                parts[match[1]] = match[3];
                total = parseInt(match[2], 10);
            }
            if (!total) {
                throw new Error(t("No report found. A report has a line that starts with CA2R1."));
            }
            for (let i = 1; i <= total; i++) {
                if (!parts[i]) {
                    throw new Error(t("Part %1 of %2 is missing. Paste all the parts.", [i, total]));
                }
                block += parts[i];
            }
        }
        let report;
        try {
            let binary = atob(block);
            let bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
                bytes[i] = binary.charCodeAt(i);
            }
            let reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
            let chunks = [];
            let size = 0;
            for (;;) {
                let result = await reader.read();
                if (result.done) {
                    break;
                }
                size += result.value.length;
                if (size > CookieAssistant2.reportUnpackedSize) {
                    reader.cancel();
                    throw tooLarge;
                }
                chunks.push(result.value);
            }
            let all = new Uint8Array(size);
            let offset = 0;
            for (const chunk of chunks) {
                all.set(chunk, offset);
                offset += chunk.length;
            }
            report = JSON.parse(new TextDecoder().decode(all));
        } catch (e) {
            throw e === tooLarge ? tooLarge : damaged;
        }
        if (!report || report.format !== 1 || typeof report.save !== 'string') {
            throw damaged;
        }
        return report;
    }

    //The posts to copy: one, or more when the report is longer than one post may be
    CookieAssistant2.MakeReportPosts = async function (report, text) {
        let block = await CookieAssistant2.PackReport(report);
        //The summary is in English, like the Bug Reports discussion
        let mods = report.mods.map(mod => mod.order + '. ' + mod.name
            + (mod.modVersion !== undefined ? ' ' + mod.modVersion : '') + (mod.disabled ? ' (disabled)' : '')).join(', ');
        let head = (text ? text + '\n\n' : '')
            + CookieAssistant2.reportTitle + '\n'
            + 'Cookie Assistant ' + report.assistant.version + ', Cookie Clicker ' + report.game.version
            + (report.game.steam ? ' (Steam)' : '') + ', language ' + report.game.language + '\n'
            + 'Mods in load order: ' + (mods || 'none') + '\n'
            + (report.errors.length ? 'Game errors: ' + report.errors.length + '\n' : '')
            + 'To read this report, paste it into Cookie Assistant: Options > ' + CookieAssistant2.name + ' > Read a report.\n';
        let size = CookieAssistant2.reportPostSize;
        if (head.length + 'CA2R1:'.length + block.length <= size) {
            return [head + 'CA2R1:' + block];
        }
        //The first part keeps the text and the summary. Room is left for a "CA2R1 1/3:" label.
        let room = size - 20;
        let first = Math.max(room - head.length, 200);
        let chunks = [block.slice(0, first)];
        for (let i = first; i < block.length; i += room) {
            chunks.push(block.slice(i, i + room));
        }
        return chunks.map((chunk, i) => (i === 0 ? head : '') + 'CA2R1 ' + (i + 1) + '/' + chunks.length + ':' + chunk);
    }

    //Cookie Assistant's settings in a save's mod data (slot 9), or null
    CookieAssistant2.ReportSettings = function (save) {
        let slots = String(save).split('|');
        for (const part of (slots[9] || '').split(';')) {
            let data = part.split(':');
            let id = data.shift();
            if (id.replace(/[^a-z0-9]/gi, '').toLowerCase() !== 'cookieassistant20') {
                continue;
            }
            try {
                return JSON.parse(Game.safeLoadString(data.join(':')));
            } catch (e) {
                return null;
            }
        }
        return null;
    }

    //Everything in a report, as text a person can read. Every value from the report is escaped.
    CookieAssistant2.ReportHtml = function (report, text) {
        let t = CookieAssistant2.loc;
        let esc = CookieAssistant2.EscapeHtml;
        let game = report.game || {};
        let line = (label, value) => '<div style="margin-bottom:4px;"><b>' + label + ':</b> ' + esc(value) + '</div>';
        let list = (label, items) => '<div style="margin-bottom:4px;"><b>' + label + ':</b>'
            + (items.length ? items.map(item => '<div style="margin-left:12px;">&bull; ' + esc(item) + '</div>').join('') : ' ' + t("none")) + '</div>';
        let str = '';
        if (text) {
            str += line(t("What went wrong"), text);
        }
        str += line(t("Versions"), 'Cookie Assistant ' + (report.assistant && report.assistant.version) + ', Cookie Clicker ' + game.version
            + (game.steam ? ' (Steam)' : '') + (game.beta ? ' beta' : ''));
        str += line(t("Language and window"), game.language + ', ' + (Array.isArray(game.window) ? game.window.join(' x ') : ''));
        let mods = Array.isArray(report.mods) ? report.mods : [];
        str += list(t("Mods in load order"), mods.map(mod => [
            mod.order + '. ' + mod.name + (mod.modVersion !== undefined ? ' ' + mod.modVersion : ''),
            mod.folder,
            mod.workshop ? 'Workshop ' + mod.workshop : '',
            mod.disabled ? t("disabled") : '',
        ].filter(Boolean).join(', ')));
        if (Array.isArray(report.brokenMods) && report.brokenMods.length) {
            str += list(t("Mods that did not load"), report.brokenMods);
        }
        let errors = Array.isArray(report.errors) ? report.errors : [];
        str += list(t("Game errors"), errors.map(e => e.message + ' (' + (e.file || '?') + ':' + e.line + ', '
            + t("%1 times", e.count) + ')'));
        let settings = CookieAssistant2.ReportSettings(report.save);
        if (settings && settings.flags) {
            let names = CookieAssistant2.FeatureNames();
            str += list(t("%1 features that are on", CookieAssistant2.name),
                Object.keys(names).filter(key => settings.flags[key]).map(key => names[key]));
        }
        str += line(t("Bakery name"), (String(report.save).split('|')[2] || '').split(';')[3]);
        str += '<div style="margin-top:6px;"><b>' + t("The whole report") + ':</b></div>'
            + '<textarea readonly style="width:100%;height:110px;font-size:10px;">' + esc(JSON.stringify(report, null, 1)) + '</textarea>';
        return '<div class="block" style="text-align:left;font-size:12px;max-height:340px;overflow-y:auto;">' + str + '</div>';
    }

    //Stops Enter in a prompt's text box from pressing the prompt's first button
    CookieAssistant2.KeepEnterInBox = function (box) {
        box.addEventListener('keyup', e => {
            if (e.keyCode == 13) {
                e.stopPropagation();
            }
        });
    }

    CookieAssistant2.ReportBug = function () {
        CookieAssistant2.reportDraft = {text: '', withBakeryName: 0};
        CookieAssistant2.ShowReportPrompt();
    }

    CookieAssistant2.ShowReportPrompt = function () {
        let t = CookieAssistant2.loc;
        let draft = CookieAssistant2.reportDraft;
        Game.Prompt('<id CookieAssistant2ReportBug><h3>' + t("Report a bug") + '</h3>'
            + '<div class="block" style="text-align:left;">' + t("This makes a report for you to post in the Bug Reports discussion. It holds:")
            + '<div style="margin:4px 0 0 8px;">&bull; ' + t("your save: buildings, upgrades, minigames, and the settings of %1 and your other mods", CookieAssistant2.name) + '</div>'
            + '<div style="margin:0 0 0 8px;">&bull; ' + t("your mods and their load order, and the versions of the game and the mods") + '</div>'
            + '<div style="margin:0 0 0 8px;">&bull; ' + t("the last game errors, if there were any") + '</div>'
            + '<div style="margin-top:6px;">' + t("The mod sends nothing. Your post is public, so anyone can read the report and load the save.") + '</div>'
            + '</div>'
            + '<div class="block">'
            + '<textarea id="CookieAssistant2ReportText" maxlength="' + CookieAssistant2.reportTextSize + '" style="width:100%;height:80px;" placeholder="'
            + CookieAssistant2.EscapeHtml(t("What went wrong? What did you do, what did you expect, and what happened?")) + '"></textarea>'
            + '<div style="margin-top:4px;"><a id="CookieAssistant2ReportName" class="smallFancyButton prefButton option' + (draft.withBakeryName ? '' : ' off') + '" '
            + Game.clickStr + '="CookieAssistant2.ToggleReportBakeryName(); PlaySound(\'snd/tick.mp3\');">'
            + t("Bakery name") + ' ' + loc(draft.withBakeryName ? 'ON' : 'OFF') + '</a></div>'
            + '<div style="font-size:11px;opacity:0.7;">(' + t("off: the report shows Bakery in place of your bakery name") + ')</div>'
            + '<div id="CookieAssistant2ReportError" class="warning" style="font-weight:bold;font-size:11px;"></div>'
            + '</div>',
            [
                [t("Copy and open Bug Reports"), 'CookieAssistant2.CopyReport();'],
                [t("Show the report"), 'CookieAssistant2.PreviewReport();'],
                loc("Cancel")
            ]);
        let box = l('CookieAssistant2ReportText');
        box.value = draft.text;
        box.addEventListener('input', () => {
            draft.text = box.value;
        });
        CookieAssistant2.KeepEnterInBox(box);
        box.focus();
    }

    CookieAssistant2.ToggleReportBakeryName = function () {
        let draft = CookieAssistant2.reportDraft;
        draft.withBakeryName = draft.withBakeryName ? 0 : 1;
        let button = l('CookieAssistant2ReportName');
        if (button) {
            button.classList.toggle('off', !draft.withBakeryName);
            button.textContent = CookieAssistant2.loc("Bakery name") + ' ' + loc(draft.withBakeryName ? 'ON' : 'OFF');
        }
    }

    //Makes the report from the game as it is now. Shows a failure in the prompt and returns null.
    CookieAssistant2.MakeDraftReport = async function () {
        let draft = CookieAssistant2.reportDraft;
        try {
            let report = CookieAssistant2.BuildReport(draft.withBakeryName);
            let text = draft.text.trim().slice(0, CookieAssistant2.reportTextSize);
            CookieAssistant2.reportPosts = await CookieAssistant2.MakeReportPosts(report, text);
            return report;
        } catch (e) {
            let error = l('CookieAssistant2ReportError');
            if (error) {
                error.textContent = CookieAssistant2.loc("Could not make the report: %1", String(e && e.message || e));
            }
            return null;
        }
    }

    CookieAssistant2.CopyReport = async function () {
        if (await CookieAssistant2.MakeDraftReport()) {
            CookieAssistant2.CopyReportPart(0);
        }
    }

    CookieAssistant2.PreviewReport = async function () {
        let t = CookieAssistant2.loc;
        let report = await CookieAssistant2.MakeDraftReport();
        if (!report) {
            return;
        }
        let posts = CookieAssistant2.reportPosts;
        Game.Prompt('<id CookieAssistant2ReportPreview><h3>' + t("Show the report") + '</h3>'
            + '<div class="block">' + t("This is everything in your report. It is %1 characters long.", posts.reduce((sum, post) => sum + post.length, 0))
            + (posts.length > 1 ? ' ' + t("Your report is too long for one post. Post each part as its own reply, in order.") : '') + '</div>'
            + CookieAssistant2.ReportHtml(report, CookieAssistant2.reportDraft.text.trim()),
            [
                [t("Copy and open Bug Reports"), 'CookieAssistant2.CopyReportPart(0);'],
                [t("Back"), 'CookieAssistant2.ShowReportPrompt();']
            ], 0, 'widePrompt');
    }

    //Copies one post. The first copy also opens the Bug Reports discussion in the browser.
    //If the clipboard fails, the post shows in a box for the player to copy by hand.
    CookieAssistant2.CopyReportPart = function (index) {
        let done = isCopied => {
            CookieAssistant2.ShowCopiedPrompt(index, isCopied);
            if (isCopied && index === 0) {
                Steam.openLink(CookieAssistant2.bugReportsUrl);
            }
        };
        try {
            navigator.clipboard.writeText(CookieAssistant2.reportPosts[index]).then(() => done(true), () => done(false));
        } catch (e) {
            done(false);
        }
    }

    CookieAssistant2.ShowCopiedPrompt = function (index, isCopied) {
        let t = CookieAssistant2.loc;
        let posts = CookieAssistant2.reportPosts;
        let str = '<id CookieAssistant2ReportCopied><h3>' + (posts.length > 1 ? t("Part %1 of %2", [index + 1, posts.length]) : t("Report a bug")) + '</h3>'
            + '<div class="block">';
        if (posts.length > 1) {
            str += t("Your report is too long for one post. Post each part as its own reply, in order.") + '<br><br>';
        }
        if (isCopied) {
            str += t("Copied. In the Bug Reports page, click in the reply box, press Ctrl+V, then click Post Comment.");
        } else {
            str += t("The mod could not copy the report. Copy all the text below, then paste it into a reply in Bug Reports.")
                + '</div><div class="block"><textarea id="CookieAssistant2ReportPost" readonly style="width:100%;height:128px;"></textarea>';
        }
        str += '</div>';
        let buttons = [];
        if (index + 1 < posts.length) {
            buttons.push([t("Copy part %1", index + 2), 'CookieAssistant2.CopyReportPart(' + (index + 1) + ');']);
        }
        buttons.push([t("Open Bug Reports"), 'Steam.openLink(CookieAssistant2.bugReportsUrl);']);
        buttons.push([loc("Done"), 'Game.ClosePrompt();']);
        Game.Prompt(str, buttons);
        let box = l('CookieAssistant2ReportPost');
        if (box) {
            box.value = posts[index];
            box.focus();
            box.select();
        }
    }

    CookieAssistant2.ReadReport = function () {
        let t = CookieAssistant2.loc;
        Game.Prompt('<id CookieAssistant2ReadReport><h3>' + t("Read a report") + '</h3>'
            + '<div class="block">' + t("Paste a whole bug report post to see everything in it. For a report in parts, paste all the parts.")
            + '<div id="CookieAssistant2ReadError" class="warning" style="font-weight:bold;font-size:11px;"></div></div>'
            + '<div class="block"><textarea id="CookieAssistant2ReadText" style="width:100%;height:128px;"></textarea></div>',
            [[t("Read"), 'CookieAssistant2.ReadPastedReport();'], loc("Cancel")]);
        let box = l('CookieAssistant2ReadText');
        CookieAssistant2.KeepEnterInBox(box);
        box.focus();
    }

    CookieAssistant2.ReadPastedReport = async function () {
        let t = CookieAssistant2.loc;
        let box = l('CookieAssistant2ReadText');
        let pasted = box ? box.value : '';
        if (!pasted.trim()) {
            return;
        }
        let report;
        try {
            report = await CookieAssistant2.UnpackReport(pasted);
        } catch (e) {
            let error = l('CookieAssistant2ReadError');
            if (error) {
                error.textContent = e.message;
            }
            return;
        }
        //The player's own words are the text before the summary
        let title = pasted.indexOf(CookieAssistant2.reportTitle);
        let text = title > 0 ? pasted.slice(0, title).trim().slice(0, CookieAssistant2.reportTextSize) : '';
        Game.Prompt('<id CookieAssistant2ReportRead><h3>' + t("Read a report") + '</h3>' + CookieAssistant2.ReportHtml(report, text),
            [[t("Read another"), 'CookieAssistant2.ReadReport();'], [loc("Done"), 'Game.ClosePrompt();']], 0, 'widePrompt');
    }

    CookieAssistant2.save = function () {
        return JSON.stringify(CookieAssistant2.config);
    }

    CookieAssistant2.load = function (str) {
        CookieAssistant2.config = JSON.parse(str);
        if (!CookieAssistant2.config.ccseNoticeShown) {
            CookieAssistant2.config.ccseNoticeShown = 1;
            Game.Notify(CookieAssistant2.loc("%1 no longer needs CCSE", CookieAssistant2.name),
                CookieAssistant2.loc("If none of your other mods need it, you can disable CCSE in %1 > %2.", [loc("Options"), loc("Manage mods")]), '', 0);
        }
        //Saves from before 0.9.23 have no lastVersion, so they count as an update too
        let lastVersion = CookieAssistant2.config.lastVersion;
        let isUpdated = lastVersion === undefined || CookieAssistant2.IsNewerVersion(CookieAssistant2.version, lastVersion);
        CookieAssistant2.config.lastVersion = CookieAssistant2.version;
        //Saves from before the simple Godzamok setup keep the configs they already have
        let sell = CookieAssistant2.config.particular && CookieAssistant2.config.particular.sell;
        if (sell && sell.simple === undefined && sell.isAfterSell && sell.isAfterSell.length > 0) {
            sell.simple = 0;
        }
        //The buffs of the bakery that was running before do not belong to this one
        CookieAssistant2.sellWaiting = {};
        CookieAssistant2.CheckConfig();
        if (isUpdated) {
            CookieAssistant2.ShowUpdatedNotice(lastVersion);
        }
        CookieAssistant2.DoAction();
    }

    Game.registerMod(CookieAssistant2.name, CookieAssistant2);
}

if (!CookieAssistant2.isLoaded) {
    CookieAssistant2.launch();
}
