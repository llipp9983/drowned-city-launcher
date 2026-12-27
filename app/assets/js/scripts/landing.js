/**
 * Script for landing.ejs (Drowned City home screen).
 */
// Requirements
const {
    getServerStatus
}                             = require('helios-core/mojang')
const {
    isDisplayableError,
    validateLocalFile
}                             = require('helios-core/common')
const {
    FullRepair,
    DistributionIndexProcessor,
    MojangIndexProcessor,
    downloadFile
}                             = require('helios-core/dl')
const {
    validateSelectedJvm,
    ensureJavaDirIsRoot,
    javaExecFromRoot,
    discoverBestJvmInstallation,
    latestOpenJDK,
    extractJdk
}                             = require('helios-core/java')
const nodeCrypto              = require('crypto')
const fs                      = require('fs-extra')

// Internal Requirements
const DiscordWrapper          = require('./assets/js/discordwrapper')
const ProcessBuilder          = require('./assets/js/processbuilder')

// Launch Elements
const launch_content          = document.getElementById('launch_content')
const launch_details          = document.getElementById('launch_details')
const launch_progress         = document.getElementById('launch_progress')
const launch_progress_label   = document.getElementById('launch_progress_label')
const launch_details_text     = document.getElementById('launch_details_text')
const server_selection_button = document.getElementById('server_selection_button')
const user_text               = document.getElementById('user_text')
const lmLaunchIdle            = document.getElementById('lmLaunchIdle')

const loggerLanding = LoggerUtil.getLogger('Landing')

document.getElementById('lmLauncherVersion').textContent = remote.app.getVersion()

/* Launch Progress Wrapper Functions */

/**
 * Show/hide the loading area.
 *
 * @param {boolean} loading True if the loading area should be shown, otherwise false.
 */
function toggleLaunchArea(loading){
    if(loading){
        launch_details.style.display = 'flex'
        lmLaunchIdle.style.display = 'none'
        document.body.setAttribute('data-launching', '')
    } else {
        launch_details.style.display = 'none'
        lmLaunchIdle.style.display = 'flex'
        document.body.removeAttribute('data-launching')
    }
}

/**
 * Set the details text of the loading area.
 *
 * @param {string} details The new text for the loading details.
 */
function setLaunchDetails(details){
    launch_details_text.innerHTML = details
}

/**
 * Set the value of the loading progress bar and display that value.
 *
 * @param {number} percent Percentage (0-100)
 */
function setLaunchPercentage(percent){
    launch_progress.setAttribute('max', 100)
    launch_progress.setAttribute('value', percent)
    launch_progress_label.innerHTML = percent + '%'
}

/**
 * Set the value of the OS progress bar and display that on the UI.
 *
 * @param {number} percent Percentage (0-100)
 */
function setDownloadPercentage(percent){
    remote.getCurrentWindow().setProgressBar(percent/100)
    setLaunchPercentage(percent)
}

/**
 * Enable or disable the launch button.
 *
 * @param {boolean} val True to enable, false to disable.
 */
function setLaunchEnabled(val){
    document.getElementById('launch_button').disabled = !val
}

// Bind launch button
document.getElementById('launch_button').addEventListener('click', async e => {
    loggerLanding.info('Launching game..')
    try {
        const server = (await DistroAPI.getDistribution()).getServerById(ConfigManager.getSelectedServer())
        const jExe = ConfigManager.getJavaExecutable(ConfigManager.getSelectedServer())
        if(jExe == null){
            await asyncSystemScan(server.effectiveJavaOptions)
        } else {

            setLaunchDetails(Lang.queryJS('landing.launch.pleaseWait'))
            toggleLaunchArea(true)
            setLaunchPercentage(0, 100)

            const details = await validateSelectedJvm(ensureJavaDirIsRoot(jExe), server.effectiveJavaOptions.supported)
            if(details != null){
                loggerLanding.info('Jvm Details', details)
                await dlAsync()

            } else {
                await asyncSystemScan(server.effectiveJavaOptions)
            }
        }
    } catch(err) {
        loggerLanding.error('Unhandled error in during launch process.', err)
        showLaunchFailure(Lang.queryJS('landing.launch.failureTitle'), Lang.queryJS('landing.launch.failureText'))
    }
})

/* Sidebar navigation */

const NAV_TAB = {
    update: 'settingsTabUpdate',
    mods: 'settingsTabMods',
    settings: 'settingsTabMinecraft'
}

function setActiveNav(key){
    document.querySelectorAll('.lmNavItem').forEach(btn => {
        if(btn.getAttribute('data-nav') === key){
            btn.setAttribute('aria-current', 'page')
        } else {
            btn.removeAttribute('aria-current')
        }
    })
}

function navKeyForTab(tabId){
    if(tabId === 'settingsTabUpdate') return 'update'
    if(tabId === 'settingsTabMods') return 'mods'
    return 'settings'
}

/**
 * Open the settings view on one of its tabs.
 *
 * @param {string} tabId The id of the settings tab to show.
 */
async function openSettingsTab(tabId){
    const navButton = document.querySelector(`.settingsNavItem[rSc="${tabId}"]`)
    if(getCurrentView() === VIEWS.settings){
        settingsNavItemListener(navButton, true)
        setActiveNav(navKeyForTab(navButton.getAttribute('rSc')))
        return
    }
    await prepareSettings()
    setActiveNav(navKeyForTab(navButton.getAttribute('rSc')))
    switchView(getCurrentView(), VIEWS.settings, 250, 250, () => {
        settingsNavItemListener(navButton, false)
    })
}

document.querySelectorAll('.lmNavItem').forEach(btn => {
    btn.addEventListener('click', async () => {
        btn.blur()
        const key = btn.getAttribute('data-nav')
        if(key === 'home'){
            if(getCurrentView() === VIEWS.settings){
                // Same as the settings "done" button: save, then go home.
                document.getElementById('settingsNavDone').click()
            }
            setActiveNav('home')
        } else if(key === 'server'){
            await toggleServerSelection(true)
        } else {
            await openSettingsTab(NAV_TAB[key])
        }
    })
})

// Keep the sidebar in step with the tabs inside settings.
document.querySelectorAll('.settingsNavItem').forEach(item => {
    item.addEventListener('click', () => setActiveNav(navKeyForTab(item.getAttribute('rSc'))))
})

/**
 * Called by switchView in uibinder.js: the sidebar shows next to the
 * home screen and settings, and is hidden on the login screens.
 */
function updateShell(view){
    if(view === VIEWS.landing || view === VIEWS.settings){
        document.body.setAttribute('data-shell', '')
    } else {
        document.body.removeAttribute('data-shell')
    }
    if(view === VIEWS.landing){
        setActiveNav('home')
    }
}

// Account card opens account settings.
document.getElementById('lmAccount').onclick = async () => {
    await openSettingsTab('settingsTabAccount')
}

// Bind selected account
function updateSelectedAccount(authUser){
    let username = Lang.queryJS('landing.selectedAccount.noAccountSelected')
    const avatar = document.getElementById('avatarContainer')
    if(authUser != null){
        if(authUser.displayName != null){
            username = authUser.displayName
        }
        if(authUser.uuid != null){
            avatar.style.backgroundImage = `url('https://mc-heads.net/avatar/${authUser.uuid}/64')`
        }
        document.getElementById('lmAccountState').textContent = authUser.type === 'microsoft' ? '정품 로그인됨' : '로그인됨'
        document.getElementById('lmAccount').setAttribute('data-signed-in', '')
    } else {
        avatar.style.backgroundImage = 'none'
        document.getElementById('lmAccount').removeAttribute('data-signed-in')
        document.getElementById('lmAccountState').textContent = '로그인이 필요해요'
    }
    user_text.textContent = username
}
updateSelectedAccount(ConfigManager.getSelectedAccount())

/* Modpack state */

const PACK_KEY = 'drownedcity.packVerified'

function packFingerprint(serv){
    return nodeCrypto.createHash('sha1').update(JSON.stringify(serv.rawServer.modules || [])).digest('hex')
}

/**
 * Remember that the files for this server matched the distribution.
 */
function markPackVerified(serv){
    try {
        localStorage.setItem(PACK_KEY, JSON.stringify({ id: serv.rawServer.id, hash: packFingerprint(serv) }))
    } catch {
        // Only affects the status label.
    }
    updatePackState(serv)
}

function updatePackState(serv){
    const state = document.getElementById('lmPackState')
    const line = document.getElementById('lmPackLine')
    if(serv == null){
        state.setAttribute('data-state', 'unknown')
        state.firstElementChild.textContent = '서버 정보를 불러오지 못했어요'
        line.textContent = '설정에서 다시 시도해 주세요'
        return
    }
    const raw = serv.rawServer
    document.getElementById('lmMcVersion').textContent = raw.minecraftVersion
    line.textContent = `모드팩 v${raw.version} (Minecraft ${raw.minecraftVersion})`

    let saved = null
    try {
        saved = JSON.parse(localStorage.getItem(PACK_KEY))
    } catch {
        saved = null
    }
    if(saved != null && saved.id === raw.id && saved.hash === packFingerprint(serv)){
        state.setAttribute('data-state', 'ok')
        state.firstElementChild.textContent = '모드팩 업데이트 완료'
    } else {
        state.setAttribute('data-state', 'pending')
        state.firstElementChild.textContent = '게임 시작 때 모드팩을 받아요'
    }
}

// Game folder button.
document.getElementById('lmOpenFolder').onclick = async () => {
    const dir = path.join(ConfigManager.getInstanceDirectory(), ConfigManager.getSelectedServer() || '')
    const err = await shell.openPath(dir)
    if(err){
        // Folder is created on the first launch.
        await shell.openPath(ConfigManager.getInstanceDirectory())
    }
}

// Screenshots folder button. F2 screenshots and camera photos both land here.
document.getElementById('lmOpenShots').onclick = async () => {
    const dir = path.join(ConfigManager.getInstanceDirectory(), ConfigManager.getSelectedServer() || '', 'screenshots')
    try {
        // The game only creates this folder with the first picture.
        await fs.ensureDir(dir)
    } catch(err) {
        loggerLanding.warn('Could not create the screenshots folder.', err)
    }
    const err = await shell.openPath(dir)
    if(err){
        loggerLanding.warn('Could not open the screenshots folder.', err)
    }
}

// Launcher self-update notice in the bottom bar (set from uicore.js).
function showLauncherUpdateNotice(version){
    document.body.setAttribute('data-launcher-update', '')
    const title = document.getElementById('lmLauncherState')
    title.textContent = version ? `새 런처 v${version}이 준비됐어요` : '새 런처 버전이 준비됐어요'
    title.setAttribute('data-action', '')
    title.onclick = () => openSettingsTab('settingsTabUpdate')
}

// Bind selected server
function updateSelectedServer(serv){
    if(getCurrentView() === VIEWS.settings){
        fullSettingsSave()
    }
    ConfigManager.setSelectedServer(serv != null ? serv.rawServer.id : null)
    ConfigManager.save()
    server_selection_button.textContent = serv != null ? serv.rawServer.name : Lang.queryJS('landing.noSelection')
    if(getCurrentView() === VIEWS.settings){
        animateSettingsTabRefresh()
    }
    setLaunchEnabled(serv != null)
    updatePackState(serv)
}
// Real text is set in uibinder.js on distributionIndexDone.
server_selection_button.textContent = Lang.queryJS('landing.selectedServer.loading')
server_selection_button.onclick = async e => {
    e.target.blur()
    await toggleServerSelection(true)
}

/* Server status */

const refreshServerStatus = async (fade = false) => {
    loggerLanding.info('Refreshing Server Status')
    const card = document.getElementById('lmServerCard')
    const stateEl = document.getElementById('lmServerState')
    const countEl = document.getElementById('player_count')

    let online = false
    let players = null
    const chosen = (await DistroAPI.getDistribution())?.getServerById(ConfigManager.getSelectedServer())
    if(chosen != null && !chosen.hostname){
        // 서버 주소를 아직 정하지 않았다. 배포 파일에 주소가 들어가면 자동으로 상태를 조회한다.
        card.removeAttribute('data-online')
        stateEl.setAttribute('data-state', 'waiting')
        stateEl.lastElementChild.textContent = '준비 중'
        countEl.innerHTML = '<b>-</b>'
        return
    }
    try {
        const serv = (await DistroAPI.getDistribution()).getServerById(ConfigManager.getSelectedServer())
        const servStat = await getServerStatus(47, serv.hostname, serv.port)
        online = true
        players = servStat.players
    } catch (err) {
        loggerLanding.warn('Unable to refresh server status, assuming offline.')
        loggerLanding.debug(err)
    }

    if(online){
        card.setAttribute('data-online', '')
        stateEl.setAttribute('data-state', 'online')
        stateEl.lastElementChild.textContent = '정상'
        countEl.innerHTML = `<b>${Number(players.online)}</b> / ${Number(players.max)}`
    } else {
        card.removeAttribute('data-online')
        stateEl.setAttribute('data-state', 'offline')
        stateEl.lastElementChild.textContent = '오프라인'
        countEl.innerHTML = '<b>-</b>'
    }
}

// Server Status is refreshed in uibinder.js on distributionIndexDone.
// Then once a minute while the launcher is open.
let serverStatusListener = setInterval(() => refreshServerStatus(true), 60000)

/**
 * Shows an error overlay, toggles off the launch area.
 * 
 * @param {string} title The overlay title.
 * @param {string} desc The overlay description.
 */
function showLaunchFailure(title, desc){
    setOverlayContent(
        title,
        desc,
        Lang.queryJS('landing.launch.okay')
    )
    setOverlayHandler(null)
    toggleOverlay(true)
    toggleLaunchArea(false)
}

/* System (Java) Scan */

/**
 * Asynchronously scan the system for valid Java installations.
 * 
 * @param {boolean} launchAfter Whether we should begin to launch after scanning. 
 */
async function asyncSystemScan(effectiveJavaOptions, launchAfter = true){

    setLaunchDetails(Lang.queryJS('landing.systemScan.checking'))
    toggleLaunchArea(true)
    setLaunchPercentage(0, 100)

    const jvmDetails = await discoverBestJvmInstallation(
        ConfigManager.getDataDirectory(),
        effectiveJavaOptions.supported
    )

    if(jvmDetails == null) {
        // If the result is null, no valid Java installation was found.
        // Show this information to the user.
        setOverlayContent(
            Lang.queryJS('landing.systemScan.noCompatibleJava'),
            Lang.queryJS('landing.systemScan.installJavaMessage', { 'major': effectiveJavaOptions.suggestedMajor }),
            Lang.queryJS('landing.systemScan.installJava'),
            Lang.queryJS('landing.systemScan.installJavaManually')
        )
        setOverlayHandler(() => {
            setLaunchDetails(Lang.queryJS('landing.systemScan.javaDownloadPrepare'))
            toggleOverlay(false)
            
            try {
                downloadJava(effectiveJavaOptions, launchAfter)
            } catch(err) {
                loggerLanding.error('Unhandled error in Java Download', err)
                showLaunchFailure(Lang.queryJS('landing.systemScan.javaDownloadFailureTitle'), Lang.queryJS('landing.systemScan.javaDownloadFailureText'))
            }
        })
        setDismissHandler(() => {
            $('#overlayContent').fadeOut(250, () => {
                //$('#overlayDismiss').toggle(false)
                setOverlayContent(
                    Lang.queryJS('landing.systemScan.javaRequired', { 'major': effectiveJavaOptions.suggestedMajor }),
                    Lang.queryJS('landing.systemScan.javaRequiredMessage', { 'major': effectiveJavaOptions.suggestedMajor }),
                    Lang.queryJS('landing.systemScan.javaRequiredDismiss'),
                    Lang.queryJS('landing.systemScan.javaRequiredCancel')
                )
                setOverlayHandler(() => {
                    toggleLaunchArea(false)
                    toggleOverlay(false)
                })
                setDismissHandler(() => {
                    toggleOverlay(false, true)

                    asyncSystemScan(effectiveJavaOptions, launchAfter)
                })
                $('#overlayContent').fadeIn(250)
            })
        })
        toggleOverlay(true, true)
    } else {
        // Java installation found, use this to launch the game.
        const javaExec = javaExecFromRoot(jvmDetails.path)
        ConfigManager.setJavaExecutable(ConfigManager.getSelectedServer(), javaExec)
        ConfigManager.save()

        // We need to make sure that the updated value is on the settings UI.
        // Just incase the settings UI is already open.
        settingsJavaExecVal.value = javaExec
        await populateJavaExecDetails(settingsJavaExecVal.value)

        // TODO Callback hell, refactor
        // TODO Move this out, separate concerns.
        if(launchAfter){
            await dlAsync()
        }
    }

}

async function downloadJava(effectiveJavaOptions, launchAfter = true) {

    // TODO Error handling.
    // asset can be null.
    const asset = await latestOpenJDK(
        effectiveJavaOptions.suggestedMajor,
        ConfigManager.getDataDirectory(),
        effectiveJavaOptions.distribution)

    if(asset == null) {
        throw new Error(Lang.queryJS('landing.downloadJava.findJdkFailure'))
    }

    let received = 0
    await downloadFile(asset.url, asset.path, ({ transferred }) => {
        received = transferred
        setDownloadPercentage(Math.trunc((transferred/asset.size)*100))
    })
    setDownloadPercentage(100)

    if(received != asset.size) {
        loggerLanding.warn(`Java Download: Expected ${asset.size} bytes but received ${received}`)
        if(!await validateLocalFile(asset.path, asset.algo, asset.hash)) {
            log.error(`Hashes do not match, ${asset.id} may be corrupted.`)
            // Don't know how this could happen, but report it.
            throw new Error(Lang.queryJS('landing.downloadJava.javaDownloadCorruptedError'))
        }
    }

    // Extract
    // Show installing progress bar.
    remote.getCurrentWindow().setProgressBar(2)

    // Wait for extration to complete.
    const eLStr = Lang.queryJS('landing.downloadJava.extractingJava')
    let dotStr = ''
    setLaunchDetails(eLStr)
    const extractListener = setInterval(() => {
        if(dotStr.length >= 3){
            dotStr = ''
        } else {
            dotStr += '.'
        }
        setLaunchDetails(eLStr + dotStr)
    }, 750)

    const newJavaExec = await extractJdk(asset.path)

    // Extraction complete, remove the loading from the OS progress bar.
    remote.getCurrentWindow().setProgressBar(-1)

    // Extraction completed successfully.
    ConfigManager.setJavaExecutable(ConfigManager.getSelectedServer(), newJavaExec)
    ConfigManager.save()

    clearInterval(extractListener)
    setLaunchDetails(Lang.queryJS('landing.downloadJava.javaInstalled'))

    // TODO Callback hell
    // Refactor the launch functions
    asyncSystemScan(effectiveJavaOptions, launchAfter)

}

// Keep reference to Minecraft Process
let proc
// Is DiscordRPC enabled
let hasRPC = false
// Joined server regex
// Change this if your server uses something different.
const GAME_JOINED_REGEX = /\[.+\]: Sound engine started/
const GAME_LAUNCH_REGEX = /^\[.+\]: (?:MinecraftForge .+ Initialized|ModLauncher .+ starting: .+|Loading Minecraft .+ with Fabric Loader .+)$/
const MIN_LINGER = 5000

async function dlAsync(login = true) {

    // Login parameter is temporary for debug purposes. Allows testing the validation/downloads without
    // launching the game.

    const loggerLaunchSuite = LoggerUtil.getLogger('LaunchSuite')

    setLaunchDetails(Lang.queryJS('landing.dlAsync.loadingServerInfo'))

    let distro

    try {
        distro = await DistroAPI.refreshDistributionOrFallback()
        onDistroRefresh(distro)
    } catch(err) {
        loggerLaunchSuite.error('Unable to refresh distribution index.', err)
        showLaunchFailure(Lang.queryJS('landing.dlAsync.fatalError'), Lang.queryJS('landing.dlAsync.unableToLoadDistributionIndex'))
        return
    }

    const serv = distro.getServerById(ConfigManager.getSelectedServer())

    if(login) {
        if(ConfigManager.getSelectedAccount() == null){
            loggerLanding.error('You must be logged into an account.')
            return
        }
    }

    setLaunchDetails(Lang.queryJS('landing.dlAsync.pleaseWait'))
    toggleLaunchArea(true)
    setLaunchPercentage(0, 100)

    const fullRepairModule = new FullRepair(
        ConfigManager.getCommonDirectory(),
        ConfigManager.getInstanceDirectory(),
        ConfigManager.getLauncherDirectory(),
        ConfigManager.getSelectedServer(),
        DistroAPI.isDevMode()
    )

    fullRepairModule.spawnReceiver()

    fullRepairModule.childProcess.on('error', (err) => {
        loggerLaunchSuite.error('Error during launch', err)
        showLaunchFailure(Lang.queryJS('landing.dlAsync.errorDuringLaunchTitle'), err.message || Lang.queryJS('landing.dlAsync.errorDuringLaunchText'))
    })
    fullRepairModule.childProcess.on('close', (code, _signal) => {
        if(code !== 0){
            loggerLaunchSuite.error(`Full Repair Module exited with code ${code}, assuming error.`)
            showLaunchFailure(Lang.queryJS('landing.dlAsync.errorDuringLaunchTitle'), Lang.queryJS('landing.dlAsync.seeConsoleForDetails'))
        }
    })

    loggerLaunchSuite.info('Validating files.')
    setLaunchDetails(Lang.queryJS('landing.dlAsync.validatingFileIntegrity'))
    let invalidFileCount = 0
    try {
        invalidFileCount = await fullRepairModule.verifyFiles(percent => {
            setLaunchPercentage(percent)
        })
        setLaunchPercentage(100)
    } catch (err) {
        loggerLaunchSuite.error('Error during file validation.')
        showLaunchFailure(Lang.queryJS('landing.dlAsync.errorDuringFileVerificationTitle'), err.displayable || Lang.queryJS('landing.dlAsync.seeConsoleForDetails'))
        return
    }
    

    if(invalidFileCount > 0) {
        loggerLaunchSuite.info('Downloading files.')
        setLaunchDetails(Lang.queryJS('landing.dlAsync.downloadingFiles'))
        setLaunchPercentage(0)
        try {
            await fullRepairModule.download(percent => {
                setDownloadPercentage(percent)
            })
            setDownloadPercentage(100)
        } catch(err) {
            loggerLaunchSuite.error('Error during file download.')
            showLaunchFailure(Lang.queryJS('landing.dlAsync.errorDuringFileDownloadTitle'), err.displayable || Lang.queryJS('landing.dlAsync.seeConsoleForDetails'))
            return
        }
    } else {
        loggerLaunchSuite.info('No invalid files, skipping download.')
    }

    // Remove download bar.
    remote.getCurrentWindow().setProgressBar(-1)

    // Files now match the distribution.
    markPackVerified(serv)

    fullRepairModule.destroyReceiver()

    setLaunchDetails(Lang.queryJS('landing.dlAsync.preparingToLaunch'))

    const mojangIndexProcessor = new MojangIndexProcessor(
        ConfigManager.getCommonDirectory(),
        serv.rawServer.minecraftVersion)
    const distributionIndexProcessor = new DistributionIndexProcessor(
        ConfigManager.getCommonDirectory(),
        distro,
        serv.rawServer.id
    )

    const modLoaderData = await distributionIndexProcessor.loadModLoaderVersionJson(serv)
    const versionData = await mojangIndexProcessor.getVersionJson()

    if(login) {
        const authUser = ConfigManager.getSelectedAccount()
        loggerLaunchSuite.info(`Sending selected account (${authUser.displayName}) to ProcessBuilder.`)
        let pb = new ProcessBuilder(serv, versionData, modLoaderData, authUser, remote.app.getVersion())
        setLaunchDetails(Lang.queryJS('landing.dlAsync.launchingGame'))

        // const SERVER_JOINED_REGEX = /\[.+\]: \[CHAT\] [a-zA-Z0-9_]{1,16} joined the game/
        const SERVER_JOINED_REGEX = new RegExp(`\\[.+\\]: \\[CHAT\\] ${authUser.displayName} joined the game`)

        const onLoadComplete = () => {
            toggleLaunchArea(false)
            if(hasRPC){
                DiscordWrapper.updateDetails(Lang.queryJS('landing.discord.loading'))
                proc.stdout.on('data', gameStateChange)
            }
            proc.stdout.removeListener('data', tempListener)
            proc.stderr.removeListener('data', gameErrorListener)
        }
        const start = Date.now()

        // Attach a temporary listener to the client output.
        // Will wait for a certain bit of text meaning that
        // the client application has started, and we can hide
        // the progress bar stuff.
        const tempListener = function(data){
            if(GAME_LAUNCH_REGEX.test(data.trim())){
                const diff = Date.now()-start
                if(diff < MIN_LINGER) {
                    setTimeout(onLoadComplete, MIN_LINGER-diff)
                } else {
                    onLoadComplete()
                }
            }
        }

        // Listener for Discord RPC.
        const gameStateChange = function(data){
            data = data.trim()
            if(SERVER_JOINED_REGEX.test(data)){
                DiscordWrapper.updateDetails(Lang.queryJS('landing.discord.joined'))
            } else if(GAME_JOINED_REGEX.test(data)){
                DiscordWrapper.updateDetails(Lang.queryJS('landing.discord.joining'))
            }
        }

        const gameErrorListener = function(data){
            data = data.trim()
            if(data.indexOf('Could not find or load main class net.minecraft.launchwrapper.Launch') > -1){
                loggerLaunchSuite.error('Game launch failed, LaunchWrapper was not downloaded properly.')
                showLaunchFailure(Lang.queryJS('landing.dlAsync.errorDuringLaunchTitle'), Lang.queryJS('landing.dlAsync.launchWrapperNotDownloaded'))
            }
        }

        try {
            // Build Minecraft process.
            proc = pb.build()

            // Bind listeners to stdout.
            proc.stdout.on('data', tempListener)
            proc.stderr.on('data', gameErrorListener)

            setLaunchDetails(Lang.queryJS('landing.dlAsync.doneEnjoyServer'))

            // Init Discord Hook
            if(distro.rawDistribution.discord != null && serv.rawServer.discord != null){
                DiscordWrapper.initRPC(distro.rawDistribution.discord, serv.rawServer.discord)
                hasRPC = true
                proc.on('close', (code, signal) => {
                    loggerLaunchSuite.info('Shutting down Discord Rich Presence..')
                    DiscordWrapper.shutdownRPC()
                    hasRPC = false
                    proc = null
                })
            }

        } catch(err) {

            loggerLaunchSuite.error('Error during launch', err)
            showLaunchFailure(Lang.queryJS('landing.dlAsync.errorDuringLaunchTitle'), Lang.queryJS('landing.dlAsync.checkConsoleForDetails'))

        }
    }

}
