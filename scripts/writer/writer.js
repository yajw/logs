const app = document.getElementById('app');
const statusEl = document.getElementById('status');
const saveButton = document.getElementById('save-button');
const previewButton = document.getElementById('preview-button');
const newPostButton = document.getElementById('new-post');
const postListEl = document.getElementById('post-list');
const editorView = document.getElementById('editor-view');
const previewView = document.getElementById('preview-view');
const previewFrame = document.getElementById('preview-frame');
const titleInput = document.getElementById('title');
const descriptionInput = document.getElementById('description');
const dateInput = document.getElementById('date');
const tagsInput = document.getElementById('tags');
const draftInput = document.getElementById('draft');
const bodyInput = document.getElementById('body');
const pathHint = document.getElementById('path-hint');

const state = {
  posts: [],
  currentFile: null,
  currentHref: null,
  dirty: false,
  version: 0,
  saving: null,
  previewOpen: false,
};

let saveTimer = 0;

function todayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

function setStatus(text, stateName = 'idle') {
  statusEl.textContent = text;
  statusEl.dataset.state = stateName;
}

function readForm() {
  return {
    title: titleInput.value.trim(),
    description: descriptionInput.value.trim(),
    date: dateInput.value,
    tags: tagsInput.value
      .split(/[,，]/)
      .map((tag) => tag.trim())
      .filter(Boolean),
    draft: draftInput.checked,
    body: bodyInput.value,
  };
}

function validateForm(data) {
  if (!data.title) return '请先填写标题';
  if (!data.date) return '请选择日期';
  return '';
}

function sortPosts() {
  state.posts.sort(
    (a, b) =>
      String(b.date || '').localeCompare(String(a.date || '')) ||
      String(a.file).localeCompare(String(b.file), 'zh-CN'),
  );
}

function updatePostRecord(meta) {
  const record = {
    file: meta.file,
    title: meta.title,
    description: meta.description || '',
    date: meta.date || '',
    tags: Array.isArray(meta.tags) ? meta.tags : [],
    draft: Boolean(meta.draft),
    slug: meta.slug || '',
    href: meta.href || '',
  };
  const index = state.posts.findIndex((post) => post.file === meta.file);

  if (index === -1) {
    state.posts.push(record);
  } else {
    state.posts[index] = record;
  }

  sortPosts();
}

function renderPostList() {
  const scrollTop = postListEl.scrollTop;
  postListEl.replaceChildren();

  if (state.posts.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'post-list-empty';
    empty.textContent = '还没有文章';
    postListEl.append(empty);
    return;
  }

  const fragment = document.createDocumentFragment();

  for (const post of state.posts) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'post-item';
    button.dataset.file = post.file;

    if (post.file === state.currentFile) {
      button.classList.add('is-active');
      button.setAttribute('aria-current', 'true');
    }

    const title = document.createElement('span');
    title.className = 'post-item-title';
    title.textContent = post.title || post.file;

    const meta = document.createElement('span');
    meta.className = 'post-item-meta';

    const date = document.createElement('span');
    date.textContent = post.date || '未设置日期';
    meta.append(date);

    if (post.draft) {
      const badge = document.createElement('span');
      badge.className = 'post-item-draft';
      badge.textContent = '草稿';
      meta.append(badge);
    }

    button.append(title, meta);
    button.addEventListener('click', () => {
      void openPost(post.file);
    });
    fragment.append(button);
  }

  postListEl.append(fragment);
  postListEl.scrollTop = scrollTop;
}

async function loadPosts() {
  try {
    const response = await fetch('/__write/api/posts', { cache: 'no-store' });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || '文章列表加载失败');

    state.posts = Array.isArray(payload.posts) ? payload.posts : [];
    sortPosts();
    renderPostList();
  } catch (error) {
    setStatus(error instanceof Error ? error.message : '文章列表加载失败', 'error');
  }
}

function setPreviewUi(open) {
  state.previewOpen = open;
  app.classList.toggle('is-preview', open);
  editorView.hidden = open;
  previewView.hidden = !open;
  saveButton.hidden = open;
  previewButton.textContent = open ? '编辑' : '预览';
  previewButton.setAttribute('aria-pressed', String(open));
}

function loadPreview() {
  if (!state.currentHref) return;
  const separator = state.currentHref.includes('?') ? '&' : '?';
  previewFrame.src = `${state.currentHref}${separator}preview=${Date.now()}`;
}

function updatePathHint(meta) {
  if (!meta?.href) {
    pathHint.textContent = '新文章保存后生成文章地址';
    return;
  }

  let readableHref = meta.href;
  try {
    readableHref = decodeURIComponent(meta.href);
  } catch {}

  pathHint.textContent = `文章地址 ${readableHref}`;
}

function setFormFromPost(post) {
  titleInput.value = post.title || '';
  descriptionInput.value = post.description || '';
  dateInput.value = post.date || todayString();
  tagsInput.value = Array.isArray(post.tags) ? post.tags.join(', ') : '';
  draftInput.checked = Boolean(post.draft);
  bodyInput.value = post.body || '';
}

function applyPost(post) {
  state.currentFile = post.file;
  state.currentHref = post.href;
  state.dirty = false;
  state.version += 1;
  setFormFromPost(post);
  setPreviewUi(false);
  updatePathHint(post);
  updatePostRecord(post);
  renderPostList();
  history.replaceState(null, '', `/write?file=${encodeURIComponent(post.file)}`);
  setStatus('已保存', 'saved');
}

function resetEditor({ initial = false, focus = true } = {}) {
  state.currentFile = null;
  state.currentHref = null;
  state.dirty = false;
  state.version += 1;
  titleInput.value = '';
  descriptionInput.value = '';
  dateInput.value = todayString();
  tagsInput.value = '';
  draftInput.checked = true;
  bodyInput.value = '';
  setPreviewUi(false);
  updatePathHint(null);
  renderPostList();
  history.replaceState(null, '', '/write');
  setStatus(initial ? '就绪' : '新文章', 'idle');

  if (focus) titleInput.focus();
}

async function saveNow() {
  window.clearTimeout(saveTimer);
  saveTimer = 0;

  if (state.saving) return state.saving;

  const data = readForm();
  const invalid = validateForm(data);
  if (invalid) {
    setStatus(invalid, 'error');
    return false;
  }

  if (state.currentFile && !state.dirty) {
    return true;
  }

  const versionAtStart = state.version;
  const wasNew = !state.currentFile;
  setStatus('保存中…', 'saving');

  let saved = false;
  const task = (async () => {
    try {
      const response = await fetch('/__write/api/post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          originalFile: state.currentFile,
          title: data.title,
          description: data.description,
          date: data.date,
          tags: data.tags,
          draft: data.draft,
          body: data.body,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || '保存失败');

      state.currentFile = payload.file;
      state.currentHref = payload.href;
      if (state.version === versionAtStart) {
        state.dirty = false;
      }

      updatePostRecord(payload);
      renderPostList();
      updatePathHint(payload);

      if (wasNew) {
        history.replaceState(
          null,
          '',
          `/write?file=${encodeURIComponent(payload.file)}`,
        );
      }

      saved = true;
      if (state.previewOpen) loadPreview();

      if (state.dirty) {
        setStatus('未保存', 'dirty');
      } else if (wasNew) {
        setStatus(payload.draft ? '已创建草稿' : '已保存', 'saved');
      } else {
        setStatus('已保存', 'saved');
      }

      return true;
    } catch (error) {
      setStatus(error instanceof Error ? error.message : '保存失败', 'error');
      return false;
    } finally {
      state.saving = null;
      if (saved && state.dirty && state.currentFile) {
        scheduleSave(700);
      }
    }
  })();

  state.saving = task;
  return task;
}

async function flushSave() {
  if (state.saving) {
    const ok = await state.saving;
    if (!ok) return false;
    return state.dirty ? saveNow() : true;
  }
  return saveNow();
}

function scheduleSave(delay = 900) {
  if (!state.currentFile) return;
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    saveTimer = 0;
    if (state.dirty) void saveNow();
  }, delay);
}

function handleFieldChange() {
  state.version += 1;
  state.dirty = true;
  if (!state.saving) setStatus('未保存', 'dirty');
  if (state.currentFile) scheduleSave();
}

async function canLeaveEditor() {
  if (!state.dirty) return true;

  if (state.currentFile) {
    return flushSave();
  }

  return window.confirm('当前新文章还没保存，切换后会丢失。继续吗？');
}

async function openPost(file, { initial = false } = {}) {
  if (!initial && state.currentFile === file && !state.previewOpen) return true;
  if (!initial && !(await canLeaveEditor())) return false;

  try {
    const response = await fetch(`/__write/api/post?file=${encodeURIComponent(file)}`, {
      cache: 'no-store',
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || '文章加载失败');

    applyPost(payload);
    return true;
  } catch (error) {
    setStatus(error instanceof Error ? error.message : '文章加载失败', 'error');
    return false;
  }
}

async function newPost() {
  if (!(await canLeaveEditor())) return;
  resetEditor();
}

async function togglePreview() {
  if (state.previewOpen) {
    setPreviewUi(false);
    return;
  }

  const ok = await flushSave();
  if (!ok) return;
  if (!state.currentHref) {
    setStatus('请先保存文章', 'error');
    return;
  }

  setPreviewUi(true);
  loadPreview();
}

function getImageFiles(fileList) {
  return Array.from(fileList ?? []).filter(
    (file) => file && typeof file.type === 'string' && file.type.startsWith('image/'),
  );
}

async function insertImages(files, start, end) {
  if (files.length === 0) return;

  setStatus('图片上传中…', 'saving');
  const snippets = [];
  let hadError = false;

  for (const file of files) {
    try {
      const response = await fetch('/__write/api/image', {
        method: 'POST',
        headers: { 'Content-Type': file.type },
        body: file,
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || '图片上传失败');
      snippets.push(payload.body);
    } catch (error) {
      hadError = true;
      setStatus(error instanceof Error ? error.message : '图片上传失败', 'error');
    }
  }

  if (snippets.length === 0) return;

  const insertion = `\n\n${snippets.join('\n\n')}\n\n`;
  bodyInput.setRangeText(insertion, start, end, 'end');
  handleFieldChange();
  bodyInput.focus();

  if (hadError) {
    setStatus('部分图片上传失败', 'error');
  }
}

newPostButton.addEventListener('click', () => {
  void newPost();
});

saveButton.addEventListener('click', () => {
  void flushSave();
});

previewButton.addEventListener('click', () => {
  void togglePreview();
});

for (const field of [titleInput, descriptionInput, dateInput, tagsInput, draftInput, bodyInput]) {
  field.addEventListener('input', handleFieldChange);
}

bodyInput.addEventListener('paste', (event) => {
  const files = getImageFiles(event.clipboardData?.files);
  if (files.length === 0) return;

  event.preventDefault();
  void insertImages(files, bodyInput.selectionStart, bodyInput.selectionEnd);
});

bodyInput.addEventListener('dragover', (event) => {
  const items = Array.from(event.dataTransfer?.items ?? []);
  const hasImage = items.some(
    (item) => item.kind === 'file' && item.type.startsWith('image/'),
  );
  if (hasImage) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  }
});

bodyInput.addEventListener('drop', (event) => {
  const files = getImageFiles(event.dataTransfer?.files);
  if (files.length === 0) return;

  event.preventDefault();
  void insertImages(files, bodyInput.selectionStart, bodyInput.selectionEnd);
});

window.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    void flushSave();
  }

  if (event.key === 'Escape' && state.previewOpen) {
    setPreviewUi(false);
  }
});

window.addEventListener('beforeunload', (event) => {
  if (!state.dirty) return;
  event.preventDefault();
  event.returnValue = '';
});

async function init() {
  await loadPosts();
  const file = new URLSearchParams(window.location.search).get('file');

  if (file) {
    const opened = await openPost(file, { initial: true });
    if (!opened) resetEditor({ initial: true });
  } else {
    resetEditor({ initial: true });
  }
}

void init();
