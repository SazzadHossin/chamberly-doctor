'use client';

let isInterceptorInitialized = false;
let isRefreshing = false;
let failedQueue: Array<{ resolve: (value: Response) => void, reject: (reason?: any) => void, request: Request | string, options?: RequestInit }> = [];

function processQueue(error: any, token: string | null = null) {
  failedQueue.forEach(prom => {
    if (error) {
      prom.reject(error);
    } else {
      // Retry the original request
      // (Since we rely on cookies, the browser will automatically attach the new cookie to the retry)
      window.fetch(prom.request, prom.options).then(prom.resolve).catch(prom.reject);
    }
  });
  failedQueue = [];
}

export function initFetchInterceptor() {
  if (typeof window === 'undefined' || isInterceptorInitialized) return;
  isInterceptorInitialized = true;

  const originalFetch = window.fetch;

  window.fetch = async function (input: RequestInfo | URL, init?: RequestInit) {
    // 1. Perform original request
    let response = await originalFetch(input, init);

    // 2. If it's a 401 and NOT an auth route itself (to prevent infinite loops)
    const urlStr = typeof input === 'string' ? input : (input instanceof Request ? input.url : input.toString());
    
    if (response.status === 401 && !urlStr.includes('/api/auth/')) {
      if (isRefreshing) {
        // If already refreshing, queue the request
        return new Promise<Response>((resolve, reject) => {
          failedQueue.push({ resolve, reject, request: input as any, options: init });
        });
      }

      isRefreshing = true;

      try {
        // Attempt to refresh token
        const refreshResponse = await originalFetch('/api/auth/refresh', { method: 'POST' });
        
        if (refreshResponse.ok) {
          // Process queued requests
          processQueue(null);
          
          // Retry the current request
          response = await originalFetch(input, init);
        } else {
          // Refresh failed (e.g. session too old)
          processQueue(new Error('Refresh failed'));
          // Let the 401 fall through so the UI can redirect to login
        }
      } catch (err) {
        processQueue(err);
      } finally {
        isRefreshing = false;
      }
    }

    return response;
  };
}
