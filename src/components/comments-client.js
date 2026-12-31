const section = document.querySelector('[data-comments]');
  if (section) {
    const slug = section.dataset.slug || '';
    const form = section.querySelector('[data-comment-form]');
    const list = section.querySelector('[data-comment-list]');
    const empty = section.querySelector('[data-comments-empty]');
    const count = section.querySelector('[data-comments-count]');
    const status = section.querySelector('[data-comment-status]');
    const submit = section.querySelector('[data-comment-submit]');
    const bodyField = form.querySelector('#comment-body');
    const remaining = section.querySelector('[data-comment-remaining]');
    const started = Date.now();

    const relative = (iso) => {
      const diff = Math.max(0, Date.now() - new Date(iso).getTime());
      const m = Math.round(diff / 60000);
      if (m < 1) return 'just now';
      if (m < 60) return m + (m === 1 ? ' minute ago' : ' minutes ago');
      const h = Math.round(m / 60);
      if (h < 24) return h + (h === 1 ? ' hour ago' : ' hours ago');
      const d = Math.round(h / 24);
      if (d < 30) return d + (d === 1 ? ' day ago' : ' days ago');
      return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    const render = (comments) => {
      list.replaceChildren();
      for (const c of comments) {
        const li = document.createElement('li');
        li.className = 'comment';
        const meta = document.createElement('div');
        meta.className = 'comment-meta';
        const author = document.createElement('span');
        author.className = 'comment-author';
        author.textContent = c.name;
        const time = document.createElement('time');
        time.className = 'comment-time';
        time.dateTime = c.createdAt;
        time.textContent = relative(c.createdAt);
        time.title = new Date(c.createdAt).toLocaleString();
        meta.append(author, time);
        const body = document.createElement('p');
        body.className = 'comment-body';
        body.textContent = c.body;
        li.append(meta, body);
        list.append(li);
      }
      empty.hidden = comments.length > 0;
      count.textContent = comments.length ? '(' + comments.length + ')' : '';
    };

    const load = async () => {
      try {
        const res = await fetch('/api/comments?slug=' + encodeURIComponent(slug), { headers: { accept: 'application/json' } });
        const data = await res.json();
        render(Array.isArray(data.comments) ? data.comments : []);
      } catch {
        empty.hidden = false;
        empty.textContent = 'Comments could not be loaded right now.';
      }
    };

    bodyField.addEventListener('input', () => {
      remaining.textContent = String(1000 - bodyField.value.length);
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const fd = new FormData(form);
      const payload = {
        slug,
        name: String(fd.get('name') ?? ''),
        body: String(fd.get('body') ?? ''),
        website: String(fd.get('website') ?? ''),
        started,
      };
      if (!payload.name.trim()) {
        status.textContent = 'Add a display name.';
        return;
      }
      if (!payload.body.trim()) {
        status.textContent = 'Write a comment first.';
        return;
      }
      submit.disabled = true;
      status.textContent = 'Posting...';
      try {
        const res = await fetch('/api/comments', {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          status.textContent = data.error || 'Your comment could not be posted. Try again.';
          return;
        }
        if (data.status === 'held') {
          status.textContent = data.message || 'Thanks. Your comment is waiting for a quick review before it shows up.';
        } else {
          status.textContent = 'Posted. Thanks for chiming in.';
        }
        bodyField.value = '';
        remaining.textContent = '1000';
        await load();
      } catch {
        status.textContent = 'Your comment could not be posted. Try again.';
      } finally {
        submit.disabled = false;
      }
    });

    load();
  }
