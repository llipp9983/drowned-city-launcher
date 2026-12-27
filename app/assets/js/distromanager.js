const { DistributionAPI } = require('helios-core/common')

const ConfigManager = require('./configmanager')

// Old WesterosCraft url.
// exports.REMOTE_DISTRO_URL = 'http://mc.westeroscraft.com/WesterosCraftLauncher/distribution.json'
// 개발 중에만 CITY_DISTRO_URL 로 이 PC의 시험용 목록을 읽을 수 있다. 설치된 런처에서는 무시한다.
exports.REMOTE_DISTRO_URL = (require('./isdev') && process.env.CITY_DISTRO_URL) || 'https://raw.githubusercontent.com/llipp9983/drowned-city-launcher-files/main/distribution.json'

const api = new DistributionAPI(
    ConfigManager.getLauncherDirectory(),
    null, // Injected forcefully by the preloader.
    null, // Injected forcefully by the preloader.
    exports.REMOTE_DISTRO_URL,
    false
)

exports.DistroAPI = api