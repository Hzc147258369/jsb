const CACHE_NAME = 'todo-ios-app-v2'; // 版本号升级（避免缓存冲突）
const assets = [
    './',
    './index.html',
    './image.png',
    './image.png',
    'https://unpkg.com/axios/dist/axios.min.js', // 缓存外部依赖（Vue和Axios）
    'https://cdnjs.cloudflare.com/ajax/libs/vue/2.1.8/vue.min.js'
];

// 1. 安装阶段：缓存静态资源
self.addEventListener('install', event => {
    // 跳过等待，新Service Worker安装后立即激活（避免旧缓存干扰）
    self.skipWaiting();
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(assets))
            .catch(err => console.log('缓存失败:', err))
    );
});

// 2. 激活阶段：清理旧版本缓存
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(name => {
                    // 删除非当前版本的缓存
                    if (name !== CACHE_NAME) {
                        return caches.delete(name);
                    }
                })
            );
        }).then(() => self.clients.claim()) // 控制所有打开的页面
    );
});

// 3. 拦截请求：混合缓存策略（静态资源用缓存，动态数据用网络）
self.addEventListener('fetch', event => {
    // 对天气接口使用"网络优先，缓存兜底"策略
    if (event.request.url.includes('wttr.in')) {
        event.respondWith(
            fetch(event.request)
                .then(networkResponse => {
                    // 更新缓存（下次可离线使用）
                    caches.open(CACHE_NAME).then(cache => {
                        cache.put(event.request, networkResponse.clone());
                    });
                    return networkResponse;
                })
                .catch(() => {
                    // 网络失败时，返回缓存的旧数据
                    return caches.match(event.request);
                })
        );
    } else {
        // 其他资源（HTML/CSS/JS/图片）使用"缓存优先，网络更新"策略
        event.respondWith(
            caches.match(event.request)
                .then(cacheResponse => {
                    // 同时发起网络请求更新缓存
                    const fetchPromise = fetch(event.request).then(networkResponse => {
                        caches.open(CACHE_NAME).then(cache => {
                            cache.put(event.request, networkResponse.clone());
                        });
                        return networkResponse;
                    });
                    // 先返回缓存，网络请求完成后默默更新缓存
                    return cacheResponse || fetchPromise;
                })
        );
    }
});