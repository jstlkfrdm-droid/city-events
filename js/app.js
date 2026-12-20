// Vue 3 - підключається через CDN, без збірки
console.log('app.js підключено успішно!');

const HOLIDAYS_URL = '/api/events';
const HOLIDAY_CATEGORY = 'Свято';
const STORAGE_KEY = 'savedEvents';
const DB_NAME = 'CityEventsDB';
const STORE_NAME = 'savedEvents';
const MIGRATION_FLAG = 'savedEventsMigrated';

function saveToLocalStorage(items) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function loadFromLocalStorage() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch (error) {
        console.error('Пошкоджені дані в localStorage:', error);
        return [];
    }
}

// відкриття IndexedDB
function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);

        request.onupgradeneeded = event => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function runTransaction(mode, action) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, mode);
        const request = action(transaction.objectStore(STORE_NAME));

        transaction.oncomplete = () => {
            db.close();
            resolve(request.result);
        };
        transaction.onerror = () => reject(transaction.error);
    });
}

// put - додає або оновлює запис
function addItem(item) {
    return runTransaction('readwrite', store => store.put(item));
}

function getAllItems() {
    return runTransaction('readonly', store => store.getAll());
}

function deleteItem(id) {
    return runTransaction('readwrite', store => store.delete(id));
}

// міграція з localStorage (один раз)
async function migrateFromLocalStorage() {
    if (localStorage.getItem(MIGRATION_FLAG)) {
        return;
    }

    const existing = await getAllItems();
    const oldItems = loadFromLocalStorage();

    if (existing.length === 0) {
        for (const item of oldItems) {
            await addItem(item);
        }
    }

    localStorage.setItem(MIGRATION_FLAG, 'true');
}

const EventCard = {
    props: ['eventId', 'title', 'category', 'date', 'subtitle', 'location', 'saved', 'nearest'],
    data() {
        return { animated: false };
    },
    mounted() {
        // після першого кадру, щоб спрацював transition
        requestAnimationFrame(() => {
            this.animated = true;
        });
    },
    computed: {
        cssClass() {
            const classes = { 'Мистецтво': 'art', 'Кіно': 'cinema', 'Театр': 'theatre', 'Свято': 'holiday' };
            return classes[this.category] || 'other';
        },
        formattedDate() {
            const [year, month, day] = this.date.split('-').map(Number);
            return new Date(year, month - 1, day).toLocaleDateString('uk-UA', {
                day: 'numeric',
                month: 'long',
                year: 'numeric'
            });
        },
        // днів до події
        daysLeft() {
            const [year, month, day] = this.date.split('-').map(Number);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            return Math.round((new Date(year, month - 1, day) - today) / 86400000);
        },
        // ширина смуги, шкала 30 днів
        progress() {
            if (this.daysLeft <= 0) {
                return 100;
            }
            return Math.max(5, Math.round((1 - this.daysLeft / 30) * 100));
        },
        daysText() {
            if (this.daysLeft === 0) {
                return 'Сьогодні';
            }
            return this.daysLeft > 0 ? `Через ${this.daysLeft} дн.` : `Минуло ${-this.daysLeft} дн.`;
        }
    },
    emits: ['toggle'],
    template: `
        <article class="event" :class="[cssClass, { nearest }]" :data-category="category" :data-date="date">
            <h3><a :href="'#/events/' + eventId" data-link>{{ title }}</a></h3>
            <p class="badge" :class="'badge-' + cssClass">{{ category }}</p>
            <p class="event-date">{{ formattedDate }}</p>
            <p class="event-days">{{ daysText }}</p>
            <div class="days-progress" role="progressbar" aria-label="Наближення події"
                aria-valuemin="0" aria-valuemax="100" :aria-valuenow="progress">
                <div class="days-progress-fill" :class="{ past: daysLeft < 0 }"
                    :style="{ width: (animated ? progress : 0) + '%' }"></div>
            </div>
            <p v-if="nearest" class="nearest-label">Найближча подія</p>
            <p v-if="subtitle" class="event-subtitle">{{ subtitle }}</p>
            <p class="event-location">{{ location }}</p>
            <button type="button" class="save-btn" :class="{ active: saved }" @click="$emit('toggle')">
                {{ saved ? 'Прибрати з обраного' : 'Додати в обране' }}
            </button>
        </article>`
};

const app = Vue.createApp({
    components: { EventCard },
    data() {
        return {
            page: 'home',
            params: {},
            filter: 'all',
            saved: [],
            dbError: '',
            events: [
                { id: 'event-1', title: 'Виставка сучасного мистецтва "Світло"', category: 'Мистецтво', date: '2026-12-12', location: 'Галерея сучасного мистецтва' },
                { id: 'event-2', title: 'Фестиваль вуличного кіно', category: 'Кіно', date: '2026-12-15', location: 'Парк Шевченка' },
                { id: 'event-3', title: 'Ретроспектива: Космічна одіссея 2001 року', category: 'Кіно', date: '2026-12-18', location: 'Кінотеатр «Жовтень»' },
                { id: 'event-4', title: 'Вистава просто неба "Лісова пісня"', category: 'Театр', date: '2026-12-20', location: 'Літній театр' }
            ]
        };
    },
    computed: {
        currentEvent() {
            return this.events.find(event => event.id === this.params.id) || null;
        },
        nearestIds() {
            const today = new Date();
            const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
            return this.events
                .filter(event => event.date >= todayIso)
                .sort((a, b) => a.date.localeCompare(b.date))
                .slice(0, 3)
                .map(event => event.id);
        },
        visibleEvents() {
            return this.filter === 'all'
                ? this.events
                : this.events.filter(event => event.category === this.filter);
        },
        countText() {
            return this.filter === 'all'
                ? `Усього подій: ${this.events.length}`
                : `Показано подій: ${this.visibleEvents.length} з ${this.events.length}`;
        }
    },
    async mounted() {
        try {
            await migrateFromLocalStorage();
            this.saved = await getAllItems();
        } catch (error) {
            this.showDbError(error);
        }
    },
    methods: {
        isSaved(id) {
            return this.saved.some(item => item.id === id);
        },
        showDbError(error) {
            this.dbError = 'Не вдалося відкрити локальну базу даних. Збережені події недоступні.';
            console.error(error);
        },
        async toggleSaved(event) {
            try {
                if (this.isSaved(event.id)) {
                    await deleteItem(event.id);
                } else {
                    await addItem({ id: event.id, date: event.date, name: event.title, location: event.location });
                }
                this.saved = await getAllItems();
            } catch (error) {
                this.showDbError(error);
            }
        },
        async removeSaved(id) {
            try {
                await deleteItem(id);
                this.saved = await getAllItems();
            } catch (error) {
                this.showDbError(error);
            }
        },
        addEvent(item) {
            this.events.push({ id: `custom-${Date.now()}`, location: 'Київ', ...item });
        },
        setHolidays(holidays) {
            const others = this.events.filter(event => event.category !== HOLIDAY_CATEGORY);
            this.events = others.concat(holidays.map(item => ({ id: `holiday-${item.date}`, ...item })));
        }
    }
});
const vm = app.mount('#app');

// renderEvents() з практикуму 7 замінено на EventCard

const filterContainer = document.querySelector('#category-filters');
const refreshButton = document.querySelector('#refresh-btn');
const loadingText = document.querySelector('#api-loading');
const errorText = document.querySelector('#api-error');

const form = document.querySelector('#event-form');
const titleInput = document.querySelector('#event-title');
const categorySelect = document.querySelector('#event-category');
const dateInput = document.querySelector('#new-event-date');
const titleError = document.querySelector('#title-error');

function setActiveFilter() {
    filterContainer.querySelectorAll('.filter-btn').forEach(button => {
        const isActive = button.dataset.filter === vm.filter;
        button.classList.toggle('active', isActive);
        button.setAttribute('aria-pressed', String(isActive));
    });
}

function validateTitle() {
    titleInput.setCustomValidity('');

    let message = '';
    if (titleInput.validity.valueMissing) {
        message = 'Введіть назву події';
    } else if (titleInput.validity.patternMismatch || titleInput.value.trim().length < 3) {
        message = 'Назва має містити щонайменше 3 символи';
    }

    titleInput.setCustomValidity(message);
    titleError.textContent = message;
    titleInput.classList.toggle('invalid', message !== '');
}

titleInput.addEventListener('input', validateTitle);
titleInput.addEventListener('invalid', validateTitle);

form.addEventListener('submit', event => {
    event.preventDefault();

    vm.addEvent({
        title: titleInput.value.trim(),
        category: categorySelect.value,
        date: dateInput.value
    });

    vm.filter = 'all';
    setActiveFilter();

    form.reset();
    titleInput.setCustomValidity('');
    titleError.textContent = '';
    titleInput.classList.remove('invalid');
    titleInput.focus();
});

filterContainer.addEventListener('click', event => {
    const button = event.target.closest('.filter-btn');
    if (!button) {
        return;
    }

    vm.filter = button.dataset.filter;
    setActiveFilter();
});

function showLoading(isLoading) {
    loadingText.hidden = !isLoading;
    refreshButton.disabled = isLoading;
}

function showError(message) {
    errorText.textContent = message;
}

// запит до локального сервера (server/server.js), раніше - Nager.Date
async function loadHolidays() {
    showLoading(true);
    showError('');

    try {
        const response = await fetch(HOLIDAYS_URL);

        if (!response.ok) {
            const error = new Error(`Сервер відповів кодом ${response.status}`);
            error.status = response.status;
            throw error;
        }

        const data = await response.json();
        console.log(data);

        if (!Array.isArray(data) || data.length === 0) {
            const error = new Error('Порожня відповідь API');
            error.status = 404;
            throw error;
        }

        vm.setHolidays(data.map(holiday => ({
            title: holiday.localName,
            category: HOLIDAY_CATEGORY,
            date: holiday.date,
            subtitle: holiday.name,
            location: 'Україна'
        })));
    } catch (error) {
        showError(error.status === 404
            ? 'Дані про події не знайдено'
            : 'Не вдалося завантажити дані. Спробуйте пізніше.');
        console.error(error);
    } finally {
        showLoading(false);
    }
}

refreshButton.addEventListener('click', loadHolidays);

// маршрути: шлях -> view-функція
const routes = [
    { path: '/', view: () => showPage('home') },
    { path: '/events/:id', view: params => showPage('event', params) },
    { path: '/saved', view: () => showPage('saved') }
];

function matchRoute(path) {
    const pathParts = path.split('/').filter(Boolean);

    for (const route of routes) {
        const routeParts = route.path.split('/').filter(Boolean);
        if (routeParts.length !== pathParts.length) {
            continue;
        }

        const params = {};
        const isMatch = routeParts.every((part, index) => {
            if (part.startsWith(':')) {
                params[part.slice(1)] = decodeURIComponent(pathParts[index]);
                return true;
            }
            return part === pathParts[index];
        });

        if (isMatch) {
            return { route, params };
        }
    }
    return null;
}

const detailsPanel = document.querySelector('#details');

function addParagraph(text) {
    const paragraph = document.createElement('p');
    paragraph.textContent = text;
    detailsPanel.append(paragraph);
    return paragraph;
}

// безпека: дані події виводяться через textContent, а не innerHTML (захист від XSS)
function renderDetails(event) {
    detailsPanel.replaceChildren();

    const heading = document.createElement('h2');
    heading.textContent = 'Деталі обраної події';
    detailsPanel.append(heading);

    if (!event) {
        addParagraph('Місце проведення, час та вартість квитків заходу.');
        return;
    }

    const title = document.createElement('strong');
    title.textContent = event.title;
    addParagraph('').append(title);
    addParagraph(`Місце: ${event.location}`);
    addParagraph(`Дата: ${event.date}`);
}

function showPage(name, params = {}) {
    vm.page = name;
    vm.params = params;
    renderDetails(name === 'event' ? vm.currentEvent : null);
    window.scrollTo(0, 0);
}

function router() {
    const path = location.hash.slice(1) || '/';
    const match = matchRoute(path);

    if (match) {
        match.route.view(match.params);
    } else {
        showPage('notfound');
    }
}

function navigate(path) {
    location.hash = path;
}

document.addEventListener('click', event => {
    const link = event.target.closest('a[data-link]');
    if (!link) {
        return;
    }
    event.preventDefault();
    navigate(link.getAttribute('href').slice(1));
});

window.addEventListener('hashchange', router);

router();
loadHolidays();
