/**
 * ProLost — Frontend Application
 * ═══════════════════════════════════════════════════════════════════════════
 * Single-page application with hash-based routing.
 * Communicates with Django REST API via fetch().
 */

/* ── State ────────────────────────────────────────────────────────────────── */
let currentUser = null;
let csrfToken = '';

/* ── API Helper ───────────────────────────────────────────────────────────── */
const API = {
    /** Fetch a CSRF token from the server (needed for POST/PUT/DELETE). */
    async getCSRF() {
        const res = await fetch('/api/auth/csrf/');
        const data = await res.json();
        csrfToken = data.csrfToken;
        return csrfToken;
    },

    /** Generic fetch wrapper with CSRF and JSON handling. */
    async request(url, options = {}) {
        if (!csrfToken) await this.getCSRF();
        const defaults = {
            credentials: 'same-origin',
            headers: { 'X-CSRFToken': csrfToken },
        };
        // Don't set Content-Type for FormData (browser sets it with boundary)
        if (!(options.body instanceof FormData)) {
            defaults.headers['Content-Type'] = 'application/json';
        }
        const config = { ...defaults, ...options, headers: { ...defaults.headers, ...options.headers } };
        const res = await fetch(url, config);
        // Handle 204 No Content
        if (res.status === 204) return { ok: true };
        const data = await res.json();
        if (!res.ok) {
            const msg = data.detail || Object.values(data).flat().join(' ') || 'Something went wrong.';
            throw new Error(msg);
        }
        return data;
    },

    get(url) { return this.request(url); },
    post(url, body) {
        if (body instanceof FormData) {
            return this.request(url, { method: 'POST', body });
        }
        return this.request(url, { method: 'POST', body: JSON.stringify(body) });
    },
    put(url, body) {
        if (body instanceof FormData) {
            return this.request(url, { method: 'PUT', body });
        }
        return this.request(url, { method: 'PUT', body: JSON.stringify(body) });
    },
    patch(url, body) {
        if (body instanceof FormData) {
            return this.request(url, { method: 'PATCH', body });
        }
        return this.request(url, { method: 'PATCH', body: JSON.stringify(body) });
    },
    delete(url) { return this.request(url, { method: 'DELETE' }); },
};

/* ── Toast Notifications ──────────────────────────────────────────────────── */
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const icons = { success: 'fa-check-circle', error: 'fa-exclamation-circle', info: 'fa-info-circle' };
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <i class="fas ${icons[type]}"></i>
        <span class="toast-message">${message}</span>
        <button class="toast-close" onclick="this.parentElement.classList.add('removing');setTimeout(()=>this.parentElement.remove(),300)">
            <i class="fas fa-times"></i>
        </button>
    `;
    container.appendChild(toast);
    setTimeout(() => {
        if (toast.parentElement) {
            toast.classList.add('removing');
            setTimeout(() => toast.remove(), 300);
        }
    }, 4000);
}

/* ── Loading ──────────────────────────────────────────────────────────────── */
function showLoading() { document.getElementById('loading-overlay').classList.remove('hidden'); }
function hideLoading() { document.getElementById('loading-overlay').classList.add('hidden'); }

/* ── Navigation ───────────────────────────────────────────────────────────── */
function navigate(page) {
    window.location.hash = page;
}

function toggleMobileMenu() {
    document.getElementById('nav-links').classList.toggle('open');
}

function updateNav() {
    const nav = document.getElementById('nav-links');
    if (currentUser) {
        nav.innerHTML = `
            <a class="nav-link" href="#feed"><i class="fas fa-stream"></i> Feed</a>
            <a class="nav-link" href="#post"><i class="fas fa-plus-circle"></i> Report</a>
            <a class="nav-link" href="#dashboard"><i class="fas fa-th-large"></i> Dashboard</a>
            <a class="nav-link" href="#messages"><i class="fas fa-envelope"></i> Messages</a>
            <button class="nav-link" onclick="handleLogout()"><i class="fas fa-sign-out-alt"></i> Logout</button>
        `;
    } else {
        nav.innerHTML = `
            <a class="nav-link" href="#feed"><i class="fas fa-stream"></i> Feed</a>
            <a class="nav-link" href="#login"><i class="fas fa-sign-in-alt"></i> Login</a>
            <a class="nav-link" href="#signup"><i class="fas fa-user-plus"></i> Sign Up</a>
        `;
    }
    // Highlight active link
    const hash = window.location.hash.replace('#', '').split('/')[0] || 'feed';
    nav.querySelectorAll('.nav-link').forEach(link => {
        const href = (link.getAttribute('href') || '').replace('#', '');
        link.classList.toggle('active', href === hash);
    });
}

/* ── Router ───────────────────────────────────────────────────────────────── */
async function router() {
    const hash = window.location.hash.replace('#', '') || 'feed';
    const [page, ...params] = hash.split('/');
    const app = document.getElementById('app');

    // Close mobile menu on navigate
    document.getElementById('nav-links').classList.remove('open');
    updateNav();

    switch (page) {
        case 'login': renderLogin(app); break;
        case 'signup': renderSignup(app); break;
        case 'feed': renderFeed(app); break;
        case 'post': renderPostForm(app); break;
        case 'item': renderItemDetail(app, params[0]); break;
        case 'edit': renderEditForm(app, params[0]); break;
        case 'dashboard': requireAuth(() => renderDashboard(app)); break;
        case 'messages': requireAuth(() => renderMessages(app, params[0])); break;
        default: renderFeed(app);
    }
}

function requireAuth(callback) {
    if (!currentUser) {
        showToast('Please log in to access this page.', 'error');
        navigate('login');
        return;
    }
    callback();
}

/* ── Auth Handlers ────────────────────────────────────────────────────────── */
async function checkAuth() {
    try {
        currentUser = await API.get('/api/auth/me/');
    } catch {
        currentUser = null;
    }
}

async function handleLogout() {
    try {
        await API.post('/api/auth/logout/');
        currentUser = null;
        csrfToken = '';
        showToast('Logged out successfully.', 'success');
        navigate('feed');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

/* ═══════════════════════════════════════════════════════════════════════════
   PAGE RENDERERS
   ═══════════════════════════════════════════════════════════════════════════ */

/* ── Login Page ───────────────────────────────────────────────────────────── */
function renderLogin(app) {
    if (currentUser) { navigate('dashboard'); return; }
    app.innerHTML = `
        <div class="auth-container">
            <div class="auth-card">
                <div class="auth-header">
                    <div class="auth-icon"><i class="fas fa-sign-in-alt"></i></div>
                    <h1>Welcome back</h1>
                    <p>Sign in to your ProLost account</p>
                </div>
                <form id="login-form">
                    <div class="form-group">
                        <label class="form-label">Username</label>
                        <input type="text" id="login-username" class="form-input" placeholder="Enter your username" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Password</label>
                        <input type="password" id="login-password" class="form-input" placeholder="Enter your password" required>
                    </div>
                    <button type="submit" class="btn btn-primary btn-block btn-lg" id="login-btn">
                        <i class="fas fa-sign-in-alt"></i> Sign In
                    </button>
                </form>
                <div class="auth-footer">
                    Don't have an account? <a href="#signup">Create one</a>
                </div>
            </div>
        </div>
    `;
    document.getElementById('login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('login-btn');
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Signing in...';
        try {
            const data = await API.post('/api/auth/login/', {
                username: document.getElementById('login-username').value,
                password: document.getElementById('login-password').value,
            });
            currentUser = data.user;
            csrfToken = '';
            showToast(`Welcome back, ${currentUser.username}!`, 'success');
            navigate('dashboard');
        } catch (err) {
            showToast(err.message, 'error');
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-sign-in-alt"></i> Sign In';
        }
    });
}

/* ── Signup Page ──────────────────────────────────────────────────────────── */
function renderSignup(app) {
    if (currentUser) { navigate('dashboard'); return; }
    app.innerHTML = `
        <div class="auth-container">
            <div class="auth-card">
                <div class="auth-header">
                    <div class="auth-icon"><i class="fas fa-user-plus"></i></div>
                    <h1>Create account</h1>
                    <p>Join ProLost and help recover lost items</p>
                </div>
                <form id="signup-form">
                    <div class="form-group">
                        <label class="form-label">Username</label>
                        <input type="text" id="signup-username" class="form-input" placeholder="Choose a username" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Email</label>
                        <input type="email" id="signup-email" class="form-input" placeholder="Enter your email" required>
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label class="form-label">Password</label>
                            <input type="password" id="signup-password" class="form-input" placeholder="Min. 6 characters" required>
                        </div>
                        <div class="form-group">
                            <label class="form-label">Confirm Password</label>
                            <input type="password" id="signup-password2" class="form-input" placeholder="Re-enter password" required>
                        </div>
                    </div>
                    <button type="submit" class="btn btn-primary btn-block btn-lg" id="signup-btn">
                        <i class="fas fa-user-plus"></i> Create Account
                    </button>
                </form>
                <div class="auth-footer">
                    Already have an account? <a href="#login">Sign in</a>
                </div>
            </div>
        </div>
    `;
    document.getElementById('signup-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('signup-btn');
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating account...';
        try {
            const data = await API.post('/api/auth/register/', {
                username: document.getElementById('signup-username').value,
                email: document.getElementById('signup-email').value,
                password: document.getElementById('signup-password').value,
                password2: document.getElementById('signup-password2').value,
            });
            currentUser = data.user;
            csrfToken = '';
            showToast('Account created! Welcome to ProLost.', 'success');
            navigate('dashboard');
        } catch (err) {
            showToast(err.message, 'error');
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-user-plus"></i> Create Account';
        }
    });
}

/* ── Feed Page ────────────────────────────────────────────────────────────── */
async function renderFeed(app) {
    app.innerHTML = `
        <h1 class="page-title">Discover Items</h1>
        <p class="page-subtitle">Browse lost and found items reported by the community</p>
        <div class="filters-bar">
            <button class="filter-btn active" data-filter="all">All</button>
            <button class="filter-btn" data-filter="lost"><i class="fas fa-exclamation-triangle"></i> Lost</button>
            <button class="filter-btn" data-filter="found"><i class="fas fa-hand-holding-heart"></i> Found</button>
            <div class="search-box">
                <i class="fas fa-search"></i>
                <input type="text" id="feed-search" placeholder="Search items...">
            </div>
        </div>
        <div id="items-grid" class="items-grid">
            <div class="loading-inline"><div class="spinner"></div> Loading items...</div>
        </div>
    `;

    let currentFilter = 'all';
    let searchTimeout = null;

    // Filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.filter;
            loadItems();
        });
    });

    // Search with debounce
    document.getElementById('feed-search').addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => loadItems(), 400);
    });

    async function loadItems() {
        const grid = document.getElementById('items-grid');
        grid.innerHTML = '<div class="loading-inline"><div class="spinner"></div> Loading...</div>';

        let url = '/api/items/?status=active';
        if (currentFilter !== 'all') url += `&type=${currentFilter}`;
        const search = document.getElementById('feed-search').value.trim();
        if (search) url += `&search=${encodeURIComponent(search)}`;

        try {
            const data = await API.get(url);
            const items = data.results || data;

            if (items.length === 0) {
                grid.innerHTML = `
                    <div class="empty-state" style="grid-column: 1/-1;">
                        <i class="fas fa-search"></i>
                        <h3>No items found</h3>
                        <p>Try adjusting your filters or search query</p>
                    </div>
                `;
                return;
            }

            grid.innerHTML = items.map(item => `
                <div class="item-card" onclick="navigate('item/${item.id}')">
                    ${item.image_url
                        ? `<img src="${item.image_url}" alt="${item.title}" class="item-card-image" loading="lazy">`
                        : `<div class="item-card-image-placeholder"><i class="fas fa-${item.item_type === 'lost' ? 'question-circle' : 'hand-holding-heart'}"></i></div>`
                    }
                    <div class="item-card-body">
                        <span class="item-card-badge badge-${item.item_type}">
                            <i class="fas fa-${item.item_type === 'lost' ? 'exclamation-triangle' : 'check-circle'}"></i>
                            ${item.item_type}
                        </span>
                        <h3 class="item-card-title">${escapeHtml(item.title)}</h3>
                        <p class="item-card-desc">${escapeHtml(item.description)}</p>
                        <div class="item-card-meta">
                            ${item.location ? `<span><i class="fas fa-map-marker-alt"></i> ${escapeHtml(item.location)}</span>` : ''}
                            ${item.date_lost_found ? `<span><i class="fas fa-calendar"></i> ${formatDate(item.date_lost_found)}</span>` : ''}
                            <span><i class="fas fa-user"></i> ${escapeHtml(item.owner.username)}</span>
                        </div>
                    </div>
                </div>
            `).join('');
        } catch (err) {
            grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><i class="fas fa-exclamation-triangle"></i><h3>Error loading items</h3><p>${err.message}</p></div>`;
        }
    }

    loadItems();
}

/* ── Post Form Page ───────────────────────────────────────────────────────── */
function renderPostForm(app) {
    if (!currentUser) { showToast('Please log in to report an item.', 'error'); navigate('login'); return; }

    app.innerHTML = `
        <div style="max-width:680px;margin:0 auto;">
            <h1 class="page-title">Report an Item</h1>
            <p class="page-subtitle">Help the community by reporting a lost or found item</p>
            <div class="card">
                <form id="post-form">
                    <div class="form-group">
                        <label class="form-label">Item Type *</label>
                        <select id="post-type" class="form-select" required>
                            <option value="lost">🔴 Lost Item</option>
                            <option value="found">🟢 Found Item</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Title *</label>
                        <input type="text" id="post-title" class="form-input" placeholder="e.g. Blue Samsung Galaxy S24" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Description *</label>
                        <textarea id="post-description" class="form-textarea" placeholder="Describe the item in detail — color, brand, distinguishing marks..." required></textarea>
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label class="form-label">Location</label>
                            <input type="text" id="post-location" class="form-input" placeholder="Where was it lost/found?">
                        </div>
                        <div class="form-group">
                            <label class="form-label">Date</label>
                            <input type="date" id="post-date" class="form-input">
                        </div>
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label class="form-label">Contact Email</label>
                            <input type="email" id="post-email" class="form-input" placeholder="your@email.com" value="${currentUser.email || ''}">
                        </div>
                        <div class="form-group">
                            <label class="form-label">Contact Phone</label>
                            <input type="tel" id="post-phone" class="form-input" placeholder="Phone number">
                        </div>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Image</label>
                        <div id="image-upload-area" class="image-upload-area" onclick="document.getElementById('post-image').click()">
                            <i class="fas fa-cloud-upload-alt"></i>
                            <p>Click to upload an image</p>
                        </div>
                        <input type="file" id="post-image" accept="image/*" style="display:none">
                        <div id="image-preview" class="image-preview" style="display:none;"></div>
                    </div>
                    <button type="submit" class="btn btn-primary btn-block btn-lg" id="post-btn">
                        <i class="fas fa-paper-plane"></i> Submit Report
                    </button>
                </form>
            </div>
        </div>
    `;

    // Image preview
    document.getElementById('post-image').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (ev) => {
                document.getElementById('image-upload-area').style.display = 'none';
                const preview = document.getElementById('image-preview');
                preview.style.display = 'block';
                preview.innerHTML = `
                    <img src="${ev.target.result}" alt="Preview">
                    <button type="button" class="image-preview-remove" onclick="removeImagePreview()"><i class="fas fa-times"></i></button>
                `;
            };
            reader.readAsDataURL(file);
        }
    });

    document.getElementById('post-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('post-btn');
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Submitting...';
        try {
            const formData = new FormData();
            formData.append('item_type', document.getElementById('post-type').value);
            formData.append('title', document.getElementById('post-title').value);
            formData.append('description', document.getElementById('post-description').value);
            formData.append('location', document.getElementById('post-location').value);
            formData.append('date_lost_found', document.getElementById('post-date').value);
            formData.append('contact_email', document.getElementById('post-email').value);
            formData.append('contact_phone', document.getElementById('post-phone').value);
            const imageFile = document.getElementById('post-image').files[0];
            if (imageFile) formData.append('image', imageFile);

            const item = await API.post('/api/items/', formData);
            showToast('Item reported successfully!', 'success');
            navigate(`item/${item.id}`);
        } catch (err) {
            showToast(err.message, 'error');
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-paper-plane"></i> Submit Report';
        }
    });
}

function removeImagePreview() {
    document.getElementById('image-upload-area').style.display = '';
    document.getElementById('image-preview').style.display = 'none';
    document.getElementById('post-image').value = '';
}

/* ── Item Detail Page ─────────────────────────────────────────────────────── */
async function renderItemDetail(app, itemId) {
    app.innerHTML = '<div class="loading-inline"><div class="spinner"></div> Loading item...</div>';

    try {
        const item = await API.get(`/api/items/${itemId}/`);

        const isOwner = currentUser && currentUser.id === item.owner.id;

        app.innerHTML = `
            <div class="detail-container">
                <a href="#feed" class="btn btn-secondary btn-sm mb-3" style="display:inline-flex">
                    <i class="fas fa-arrow-left"></i> Back to Feed
                </a>

                ${item.image_url ? `
                    <div class="detail-image-wrapper">
                        <img src="${item.image_url}" alt="${escapeHtml(item.title)}">
                    </div>
                ` : ''}

                <div class="detail-card">
                    <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px;flex-wrap:wrap;">
                        <span class="item-card-badge badge-${item.item_type}">
                            <i class="fas fa-${item.item_type === 'lost' ? 'exclamation-triangle' : 'check-circle'}"></i>
                            ${item.item_type}
                        </span>
                        <span class="item-card-badge" style="background:rgba(139,92,246,0.1);color:#8b5cf6;border:1px solid rgba(139,92,246,0.2);">
                            ${item.status}
                        </span>
                    </div>

                    <h1 class="detail-title">${escapeHtml(item.title)}</h1>

                    <div class="detail-meta">
                        ${item.location ? `<div class="detail-meta-item"><i class="fas fa-map-marker-alt"></i> ${escapeHtml(item.location)}</div>` : ''}
                        ${item.date_lost_found ? `<div class="detail-meta-item"><i class="fas fa-calendar-alt"></i> ${formatDate(item.date_lost_found)}</div>` : ''}
                        <div class="detail-meta-item"><i class="fas fa-user"></i> ${escapeHtml(item.owner.username)}</div>
                        <div class="detail-meta-item"><i class="fas fa-clock"></i> ${formatDateTime(item.created_at)}</div>
                    </div>

                    <p class="detail-description">${escapeHtml(item.description)}</p>

                    ${(item.contact_email || item.contact_phone) ? `
                        <div class="detail-contact">
                            <h3><i class="fas fa-address-card"></i> Contact Information</h3>
                            ${item.contact_email ? `<p><i class="fas fa-envelope"></i> ${escapeHtml(item.contact_email)}</p>` : ''}
                            ${item.contact_phone ? `<p><i class="fas fa-phone"></i> ${escapeHtml(item.contact_phone)}</p>` : ''}
                        </div>
                    ` : ''}

                    <div class="detail-actions">
                        ${isOwner ? `
                            <button class="btn btn-secondary" onclick="navigate('edit/${item.id}')"><i class="fas fa-edit"></i> Edit</button>
                            <button class="btn btn-danger" onclick="deleteItem(${item.id})"><i class="fas fa-trash"></i> Delete</button>
                            ${item.status === 'active' ? `<button class="btn btn-secondary" onclick="resolveItem(${item.id})"><i class="fas fa-check"></i> Mark Resolved</button>` : ''}
                        ` : `
                            ${currentUser ? `<button class="btn btn-primary" onclick="navigate('messages/${item.owner.id}')"><i class="fas fa-paper-plane"></i> Message Owner</button>` : ''}
                        `}
                        <button class="btn btn-secondary" onclick="loadMatches(${item.id})"><i class="fas fa-magic"></i> Find Matches</button>
                    </div>
                </div>

                <div id="matches-section" class="match-section"></div>
            </div>
        `;
    } catch (err) {
        app.innerHTML = `<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><h3>Item not found</h3><p>${err.message}</p><a href="#feed" class="btn btn-primary mt-2">Browse Feed</a></div>`;
    }
}

async function loadMatches(itemId) {
    const section = document.getElementById('matches-section');
    section.innerHTML = '<div class="loading-inline"><div class="spinner"></div> Finding matches...</div>';

    try {
        const data = await API.get(`/api/items/${itemId}/matches/`);
        if (data.matches.length === 0) {
            section.innerHTML = `
                <div class="card text-center" style="padding:32px;">
                    <i class="fas fa-search" style="font-size:2rem;color:var(--text-muted);margin-bottom:12px;"></i>
                    <h3 style="color:var(--text-secondary);">No matches found</h3>
                    <p class="text-muted">No potential matches found for this item yet.</p>
                </div>
            `;
            return;
        }

        section.innerHTML = `
            <h2 class="section-title"><i class="fas fa-magic" style="color:var(--accent);"></i> Potential Matches (${data.total_matches})</h2>
            ${data.matches.map(m => `
                <div class="match-card" onclick="navigate('item/${m.item.id}')">
                    ${m.item.image_url
                        ? `<img src="${m.item.image_url}" alt="${escapeHtml(m.item.title)}" class="match-card-img">`
                        : `<div class="match-card-img" style="display:flex;align-items:center;justify-content:center;"><i class="fas fa-image" style="color:var(--text-muted);"></i></div>`
                    }
                    <div class="match-card-info">
                        <h4>${escapeHtml(m.item.title)}</h4>
                        <p>${m.item.location ? `📍 ${escapeHtml(m.item.location)}` : ''} ${m.item.date_lost_found ? `📅 ${formatDate(m.item.date_lost_found)}` : ''}</p>
                    </div>
                    <div class="match-score">${m.score}% match</div>
                </div>
            `).join('')}
        `;
    } catch (err) {
        section.innerHTML = `<p class="text-muted">Error loading matches: ${err.message}</p>`;
    }
}

async function deleteItem(itemId) {
    if (!confirm('Are you sure you want to delete this item?')) return;
    try {
        await API.delete(`/api/items/${itemId}/`);
        showToast('Item deleted.', 'success');
        navigate('dashboard');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function resolveItem(itemId) {
    try {
        await API.patch(`/api/items/${itemId}/`, { status: 'resolved' });
        showToast('Item marked as resolved.', 'success');
        renderItemDetail(document.getElementById('app'), itemId);
    } catch (err) {
        showToast(err.message, 'error');
    }
}

/* ── Edit Form Page ───────────────────────────────────────────────────────── */
async function renderEditForm(app, itemId) {
    if (!currentUser) { navigate('login'); return; }
    app.innerHTML = '<div class="loading-inline"><div class="spinner"></div> Loading...</div>';

    try {
        const item = await API.get(`/api/items/${itemId}/`);
        if (item.owner.id !== currentUser.id) {
            showToast('You can only edit your own items.', 'error');
            navigate('dashboard');
            return;
        }

        app.innerHTML = `
            <div style="max-width:680px;margin:0 auto;">
                <h1 class="page-title">Edit Item</h1>
                <p class="page-subtitle">Update the details for your ${item.item_type} item report</p>
                <div class="card">
                    <form id="edit-form">
                        <div class="form-group">
                            <label class="form-label">Item Type *</label>
                            <select id="edit-type" class="form-select" required>
                                <option value="lost" ${item.item_type === 'lost' ? 'selected' : ''}>🔴 Lost Item</option>
                                <option value="found" ${item.item_type === 'found' ? 'selected' : ''}>🟢 Found Item</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label class="form-label">Title *</label>
                            <input type="text" id="edit-title" class="form-input" value="${escapeHtml(item.title)}" required>
                        </div>
                        <div class="form-group">
                            <label class="form-label">Description *</label>
                            <textarea id="edit-description" class="form-textarea" required>${escapeHtml(item.description)}</textarea>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label class="form-label">Location</label>
                                <input type="text" id="edit-location" class="form-input" value="${escapeHtml(item.location || '')}">
                            </div>
                            <div class="form-group">
                                <label class="form-label">Date</label>
                                <input type="date" id="edit-date" class="form-input" value="${item.date_lost_found || ''}">
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label class="form-label">Contact Email</label>
                                <input type="email" id="edit-email" class="form-input" value="${escapeHtml(item.contact_email || '')}">
                            </div>
                            <div class="form-group">
                                <label class="form-label">Contact Phone</label>
                                <input type="tel" id="edit-phone" class="form-input" value="${escapeHtml(item.contact_phone || '')}">
                            </div>
                        </div>
                        <div class="form-group">
                            <label class="form-label">Status</label>
                            <select id="edit-status" class="form-select">
                                <option value="active" ${item.status === 'active' ? 'selected' : ''}>Active</option>
                                <option value="resolved" ${item.status === 'resolved' ? 'selected' : ''}>Resolved</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label class="form-label">Image (leave empty to keep current)</label>
                            ${item.image_url ? `<div class="mb-2"><img src="${item.image_url}" alt="Current" style="max-height:150px;border-radius:8px;"></div>` : ''}
                            <input type="file" id="edit-image" class="form-input" accept="image/*">
                        </div>
                        <div style="display:flex;gap:12px;">
                            <button type="submit" class="btn btn-primary btn-lg" id="edit-btn" style="flex:1;">
                                <i class="fas fa-save"></i> Save Changes
                            </button>
                            <a href="#item/${itemId}" class="btn btn-secondary btn-lg">Cancel</a>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.getElementById('edit-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('edit-btn');
            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
            try {
                const formData = new FormData();
                formData.append('item_type', document.getElementById('edit-type').value);
                formData.append('title', document.getElementById('edit-title').value);
                formData.append('description', document.getElementById('edit-description').value);
                formData.append('location', document.getElementById('edit-location').value);
                formData.append('date_lost_found', document.getElementById('edit-date').value);
                formData.append('contact_email', document.getElementById('edit-email').value);
                formData.append('contact_phone', document.getElementById('edit-phone').value);
                formData.append('status', document.getElementById('edit-status').value);
                const imageFile = document.getElementById('edit-image').files[0];
                if (imageFile) formData.append('image', imageFile);

                await API.put(`/api/items/${itemId}/`, formData);
                showToast('Item updated successfully!', 'success');
                navigate(`item/${itemId}`);
            } catch (err) {
                showToast(err.message, 'error');
                btn.disabled = false;
                btn.innerHTML = '<i class="fas fa-save"></i> Save Changes';
            }
        });
    } catch (err) {
        app.innerHTML = `<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><h3>Error</h3><p>${err.message}</p></div>`;
    }
}

/* ── Dashboard Page ───────────────────────────────────────────────────────── */
async function renderDashboard(app) {
    app.innerHTML = '<div class="loading-inline"><div class="spinner"></div> Loading dashboard...</div>';

    try {
        const data = await API.get('/api/items/my/');
        const items = data.results || data;
        const lostCount = items.filter(i => i.item_type === 'lost').length;
        const foundCount = items.filter(i => i.item_type === 'found').length;
        const resolvedCount = items.filter(i => i.status === 'resolved').length;

        app.innerHTML = `
            <div class="dashboard-header">
                <div>
                    <h1 class="page-title">Welcome, ${escapeHtml(currentUser.username)}</h1>
                    <p class="page-subtitle">Manage your lost & found reports</p>
                </div>
                <a href="#post" class="btn btn-primary"><i class="fas fa-plus"></i> Report Item</a>
            </div>

            <div class="dashboard-stats">
                <div class="stat-card">
                    <div class="stat-icon total"><i class="fas fa-list"></i></div>
                    <div>
                        <div class="stat-value">${items.length}</div>
                        <div class="stat-label">Total Posts</div>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon lost"><i class="fas fa-exclamation-triangle"></i></div>
                    <div>
                        <div class="stat-value">${lostCount}</div>
                        <div class="stat-label">Lost Items</div>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon found"><i class="fas fa-hand-holding-heart"></i></div>
                    <div>
                        <div class="stat-value">${foundCount}</div>
                        <div class="stat-label">Found Items</div>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon resolved"><i class="fas fa-check-circle"></i></div>
                    <div>
                        <div class="stat-value">${resolvedCount}</div>
                        <div class="stat-label">Resolved</div>
                    </div>
                </div>
            </div>

            <h2 class="section-title">Your Items</h2>

            ${items.length === 0 ? `
                <div class="empty-state">
                    <i class="fas fa-inbox"></i>
                    <h3>No items yet</h3>
                    <p>Start by reporting a lost or found item</p>
                    <a href="#post" class="btn btn-primary mt-2"><i class="fas fa-plus"></i> Report Item</a>
                </div>
            ` : `
                <div class="items-grid">
                    ${items.map(item => `
                        <div class="item-card" onclick="navigate('item/${item.id}')">
                            ${item.image_url
                                ? `<img src="${item.image_url}" alt="${escapeHtml(item.title)}" class="item-card-image" loading="lazy">`
                                : `<div class="item-card-image-placeholder"><i class="fas fa-${item.item_type === 'lost' ? 'question-circle' : 'hand-holding-heart'}"></i></div>`
                            }
                            <div class="item-card-body">
                                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                                    <span class="item-card-badge badge-${item.item_type}">
                                        <i class="fas fa-${item.item_type === 'lost' ? 'exclamation-triangle' : 'check-circle'}"></i>
                                        ${item.item_type}
                                    </span>
                                    ${item.status === 'resolved' ? '<span class="item-card-badge" style="background:rgba(139,92,246,0.1);color:#8b5cf6;border:1px solid rgba(139,92,246,0.2);">Resolved</span>' : ''}
                                </div>
                                <h3 class="item-card-title">${escapeHtml(item.title)}</h3>
                                <p class="item-card-desc">${escapeHtml(item.description)}</p>
                                <div class="item-card-meta">
                                    ${item.location ? `<span><i class="fas fa-map-marker-alt"></i> ${escapeHtml(item.location)}</span>` : ''}
                                    <span><i class="fas fa-clock"></i> ${formatDateTime(item.created_at)}</span>
                                </div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `}
        `;
    } catch (err) {
        app.innerHTML = `<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><h3>Error</h3><p>${err.message}</p></div>`;
    }
}

/* ── Messages Page ────────────────────────────────────────────────────────── */
async function renderMessages(app, partnerId) {
    app.innerHTML = '<div class="loading-inline"><div class="spinner"></div> Loading messages...</div>';

    try {
        const conversations = await API.get('/api/items/conversations/');

        app.innerHTML = `
            <h1 class="page-title">Messages</h1>
            <p class="page-subtitle">Communicate with other users about items</p>
            <div class="messages-layout">
                <div class="conversation-list" id="conversation-list">
                    ${conversations.length === 0 ? '<div class="empty-state" style="padding:24px;"><p>No conversations yet</p></div>' : ''}
                    ${conversations.map(c => `
                        <div class="conversation-item ${partnerId && parseInt(partnerId) === c.user.id ? 'active' : ''}"
                             onclick="navigate('messages/${c.user.id}')">
                            <div style="display:flex;justify-content:space-between;align-items:center;">
                                <h4><i class="fas fa-user-circle" style="color:var(--accent);margin-right:6px;"></i>${escapeHtml(c.user.username)}</h4>
                                ${c.unread_count > 0 ? `<span class="conversation-badge">${c.unread_count}</span>` : ''}
                            </div>
                            <p>${escapeHtml(c.last_message)}</p>
                        </div>
                    `).join('')}
                </div>
                <div class="chat-area" id="chat-area">
                    ${partnerId ? '' : `
                        <div class="empty-state" style="margin:auto;">
                            <i class="fas fa-comments"></i>
                            <h3>Select a conversation</h3>
                            <p>Choose a conversation from the sidebar or message someone from their item page</p>
                        </div>
                    `}
                </div>
            </div>
        `;

        if (partnerId) {
            await loadChat(partnerId);
        }
    } catch (err) {
        app.innerHTML = `<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><h3>Error</h3><p>${err.message}</p></div>`;
    }
}

async function loadChat(partnerId) {
    const chatArea = document.getElementById('chat-area');
    chatArea.innerHTML = '<div class="loading-inline"><div class="spinner"></div></div>';

    try {
        const messages = await API.get(`/api/items/messages/?user=${partnerId}`);
        const msgList = messages.results || messages;

        chatArea.innerHTML = `
            <div class="chat-messages" id="chat-messages">
                ${msgList.length === 0 ? '<div class="empty-state" style="margin:auto;"><p>No messages yet. Start the conversation!</p></div>' : ''}
                ${msgList.map(m => `
                    <div class="chat-bubble ${m.sender.id === currentUser.id ? 'sent' : 'received'}">
                        ${escapeHtml(m.content)}
                        <span class="time">${formatDateTime(m.created_at)}</span>
                    </div>
                `).join('')}
            </div>
            <div class="chat-input-area">
                <input type="text" id="chat-input" placeholder="Type a message..." onkeydown="if(event.key==='Enter')sendMessage(${partnerId})">
                <button class="btn btn-primary" onclick="sendMessage(${partnerId})"><i class="fas fa-paper-plane"></i></button>
            </div>
        `;

        // Scroll to bottom
        const messagesDiv = document.getElementById('chat-messages');
        messagesDiv.scrollTop = messagesDiv.scrollHeight;
    } catch (err) {
        chatArea.innerHTML = `<div class="empty-state"><p>Error: ${err.message}</p></div>`;
    }
}

async function sendMessage(receiverId) {
    const input = document.getElementById('chat-input');
    const content = input.value.trim();
    if (!content) return;

    input.value = '';
    try {
        await API.post('/api/items/messages/', { receiver_id: receiverId, content });
        await loadChat(receiverId);
    } catch (err) {
        showToast(err.message, 'error');
    }
}

/* ── Utility Functions ────────────────────────────────────────────────────── */
function escapeHtml(str) {
    if (!str) return '';
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
    return String(str).replace(/[&<>"']/g, s => map[s]);
}

function formatDate(dateStr) {
    if (!dateStr) return '';
    const date = new Date(dateStr + 'T00:00:00');
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateTime(dateStr) {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/* ── Initialization ───────────────────────────────────────────────────────── */
(async function init() {
    showLoading();
    await checkAuth();
    hideLoading();
    window.addEventListener('hashchange', router);
    router();
})();
