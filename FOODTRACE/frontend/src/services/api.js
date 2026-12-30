const TOKEN_KEY = 'foodtrace_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

export async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: payload });
  } catch {
    throw new Error('Không kết nối được máy chủ. Hãy kiểm tra FOODTRACE đang chạy.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith('/auth/login') && !path.startsWith('/public')) {
      setToken(null);
      window.dispatchEvent(new Event('foodtrace:logout'));
    }
    throw new Error(data.message || `Lỗi ${res.status}`);
  }
  return data;
}

export const get = (p) => api(p);
export const post = (p, body = {}) => api(p, { method: 'POST', body });
export const put = (p, body = {}) => api(p, { method: 'PUT', body });

export async function uploadImage(file) {
  const fd = new FormData();
  fd.append('image', file);
  return (await api('/upload', { method: 'POST', body: fd })).url;
}
