import { contributionGrid } from './projects-snake-data.js';
const successTimers = new WeakMap();

// Called only by the theme settings button, never by the public project page.
export async function updateContributions(button) {
  if (button.disabled) return;
  const status = button.parentElement.querySelector('[role="status"]');
  const root = button.closest('form') || document;
  function input(id, name) {
    const element = document.getElementById(id);
    if (element?.matches('input,textarea')) return element;
    return element?.querySelector('input,textarea') || root.querySelector(`input[name="${name}"],textarea[name="${name}"]`);
  }
  const field = input('projects_snake_snapshot', 'snapshot');
  const username = input('projects_snake_username', 'username')?.value.trim() || '';
  const template = input('projects_snake_api', 'apiUrl')?.value.trim() || 'https://github-contributions-api.jogruber.de/v4/{username}?y=last';
  const message = (text, state) => {
    clearTimeout(successTimers.get(status));
    status.textContent = text;
    status.dataset.state = state;
    status.style.color = state === 'error' ? '#dc3545' : state === 'success' ? '#16803c' : '#64748b';
    if (state === 'success' || state === 'error') successTimers.set(status, setTimeout(() => {
      status.textContent = '';
      delete status.dataset.state;
    }, 4000));
  };
  if (!field) { message('获取失败：找不到数据保存字段，请重新打开主题设置。', 'error'); return; }
  if (!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(username)) {
    message('获取失败：请先填写有效的 GitHub 用户名。', 'error'); return;
  }
  let endpoint;
  try {
    endpoint = new URL(template.replaceAll('{username}', encodeURIComponent(username)), location.href);
    if (!template || !['http:', 'https:'].includes(endpoint.protocol) || endpoint.username || endpoint.password) throw new Error();
  } catch (_) { message('获取失败：请检查贡献数据接口地址。', 'error'); return; }
  button.disabled = true;
  button.textContent = '正在获取…';
  message('正在获取贡献数据，请稍候…', 'loading');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  let stage = 'request';
  try {
    let response;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        // Keep this a simple cross-origin GET. A fresh URL bypasses the
        // browser cache without requiring cache-control request headers.
        const url = new URL(endpoint);
        url.searchParams.set('_serenity', String(Date.now()));
        response = await fetch(url, { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
        break;
      } catch (error) {
        if (!(error instanceof TypeError) || attempt === 2 || controller.signal.aborted) throw error;
        message(`连接暂时失败，正在重试（${attempt + 2}/3）…`, 'loading');
        await new Promise(resolve => setTimeout(resolve, 700));
      }
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}：${response.status === 404 ? '未找到账号或接口' : response.status === 429 ? '请求过于频繁，请稍后重试' : '数据服务返回错误'}`);
    stage = 'data';
    let data;
    try { data = await response.json(); } catch (_) { throw new Error('接口返回的内容不是有效 JSON'); }
    const grid = contributionGrid(data);
    // Only persist validated day records. Never overwrite a valid snapshot on failure.
    data = { contributions: data.contributions.map(({ date, count, level }) => ({ date, count, level })) };
    let avatar = '', avatarError = '';
    message('贡献数据获取成功，正在缓存头像…', 'loading');
    // Store the tiny avatar with the snapshot too, so public visitors need not
    // reach GitHub's avatar host. Avatar failure does not discard valid records.
    const avatarController = new AbortController();
    const avatarTimer = setTimeout(() => avatarController.abort(), 4000);
    try {
      const response = await fetch(`https://avatars.githubusercontent.com/${encodeURIComponent(username)}?s=48`, { signal: avatarController.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!response.ok) throw new Error(`HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}`);
      const blob = await response.blob();
      if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(blob.type)) throw new Error(`返回的图片格式不支持：${blob.type || '未提供 Content-Type'}`);
      if (!blob.size) throw new Error('头像响应为空文件');
      if (blob.size > 60000) throw new Error(`头像文件过大：${blob.size} 字节（上限 60000 字节）`);
      avatar = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error || new Error('浏览器无法读取头像文件'));
        reader.readAsDataURL(blob);
      });
    } catch (error) {
      avatarError = error.name === 'AbortError' ? '请求超时（4 秒）' : error instanceof TypeError ? `网络请求失败：${error.message}（浏览器未提供 HTTP 状态，可能为网络或跨域限制）` : `${error.name || 'Error'}：${error.message || String(error)}`;
    }
    finally { clearTimeout(avatarTimer); }
    const snapshot = { username, updatedAt: Date.now(), data, avatar };
    stage = 'form';
    // Halo can remount form controls while the network request is pending.
    // Resolve the current control again rather than writing a detached node.
    const currentField = input('projects_snake_snapshot', 'snapshot');
    if (!currentField?.isConnected) throw new Error('快照字段已被重新加载，请重试');
    const prototype = currentField instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(prototype, 'value').set;
    setter.call(currentField, JSON.stringify(snapshot));
    currentField.dispatchEvent(new Event('input', { bubbles: true }));
    currentField.dispatchEvent(new Event('change', { bubbles: true }));
    const manualAvatar = button.dataset.customAvatar?.trim();
    message(`获取成功：${grid.totalContributions.toLocaleString()} 次贡献 · ${new Date(snapshot.updatedAt).toLocaleString()}。请点击主题设置的“保存”，发布给所有访客。${manualAvatar ? ' 已优先使用手动设置的头像。' : ''}`, 'success');
    if (avatarError) {
      const warning = document.createElement('span');
      warning.dataset.avatarWarning = 'true';
      warning.style.color = '#dc3545';
      warning.textContent = ` GitHub 头像获取失败：${avatarError}。请求地址：https://avatars.githubusercontent.com/${encodeURIComponent(username)}?s=48。贡献数据已更新；${manualAvatar ? '继续使用手动设置的头像。' : '未设置手动头像，暂时使用站点头像，可在上方选择附件。'}`;
      status.append(warning);
    }
  } catch (error) {
    const reason = stage === 'form' ? `数据已获取，但写入后台表单失败：${error.message}` : error.name === 'AbortError' ? `请求 ${endpoint.hostname} 超时` : error instanceof TypeError && stage === 'request' ? `无法连接 ${endpoint.hostname}（网络、浏览器跨域或后台安全策略限制）` : error.message;
    message(`获取失败：${reason}。原有数据未修改。`, 'error');
  } finally {
    clearTimeout(timer);
    button.disabled = false;
    button.textContent = '更新贡献数据';
  }
}
