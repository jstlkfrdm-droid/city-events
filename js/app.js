// Vue 3 обрано за простоту підключення через CDN (без Babel/JSX) та зрозумілі шаблони з v-for і computed
console.log('app.js підключено успішно!');

const HOLIDAYS_URL = 'https://date.nager.at/api/v3/PublicHolidays/2026/UA';
const HOLIDAY_CATEGORY = 'Свято';

const EventCard = {
    props: ['title', 'category', 'date', 'subtitle'],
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
        // похідне значення: кількість днів до події з props date і поточної дати
        daysLeft() {
            const [year, month, day] = this.date.split('-').map(Number);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            return Math.round((new Date(year, month - 1, day) - today) / 86400000);
        },
        daysText() {
            if (this.daysLeft === 0) {
                return 'Сьогодні';
            }
            return this.daysLeft > 0 ? `Через ${this.daysLeft} дн.` : `Минуло ${-this.daysLeft} дн.`;
        }
    },
    template: `
        <article class="event" :class="cssClass" :data-category="category" :data-date="date">
            <h3>{{ title }}</h3>
            <p class="badge" :class="'badge-' + cssClass">{{ category }}</p>
            <p class="event-date">{{ formattedDate }}</p>
            <p class="event-days">{{ daysText }}</p>
            <p v-if="subtitle" class="event-subtitle">{{ subtitle }}</p>
        </article>`
};

const app = Vue.createApp({
    components: { EventCard },
    data() {
        return {
            nextId: 5,
            filter: 'all',
            events: [
                { id: 1, title: 'Виставка сучасного мистецтва "Світло"', category: 'Мистецтво', date: '2026-12-12' },
                { id: 2, title: 'Фестиваль вуличного кіно', category: 'Кіно', date: '2026-12-15' },
                { id: 3, title: 'Ретроспектива: Космічна одіссея 2001 року', category: 'Кіно', date: '2026-12-18' },
                { id: 4, title: 'Вистава просто неба "Лісова пісня"', category: 'Театр', date: '2026-12-20' }
            ]
        };
    },
    computed: {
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
    methods: {
        addEvent(item) {
            this.events.push({ id: this.nextId++, ...item });
        },
        setHolidays(holidays) {
            const others = this.events.filter(event => event.category !== HOLIDAY_CATEGORY);
            this.events = others.concat(holidays.map(item => ({ id: this.nextId++, ...item })));
        }
    }
});
const vm = app.mount('#app');

// renderEvents() з практикуму 7 замінено компонентом EventCard (v-for)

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

// запит до Nager.Date Public Holidays: https://date.nager.at/swagger/index.html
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
            subtitle: holiday.name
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

loadHolidays();
