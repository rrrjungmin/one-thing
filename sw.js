
const CACHE_NAME = "one-thing-v4";

// 서비스 워커 설치
self.addEventListener("install", event => {
  event.waitUntil(self.skipWaiting());
});

// 기존 캐시 삭제 및 즉시 적용
self.addEventListener("activate", event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

// 파일 요청 처리
self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // 외부 사이트 요청은 건드리지 않음
  if (url.origin !== self.location.origin) return;

  const isHTML =
    request.mode === "navigate" ||
    url.pathname.endsWith(".html") ||
    url.pathname.endsWith("/");

  if (isHTML) {
    // HTML은 항상 최신 네트워크 파일 우선
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);

        try {
          const response = await fetch(
            new Request(request, { cache: "no-store" })
          );

          if (response.ok) {
            await cache.put(request, response.clone());
          }

          return response;

        } catch (error) {
          return (
            await cache.match(request) ||
            Response.error()
          );
        }
      })()
    );

    return;
  }

  // 이미지 및 기타 파일은 캐시 우선
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);

      if (cached) return cached;

      try {
        const response = await fetch(request);

        if (response.ok) {
          await cache.put(request, response.clone());
        }

        return response;

      } catch (error) {
        return Response.error();
      }
    })()
  );
});
