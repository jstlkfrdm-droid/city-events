console.log('app.js підключено успішно!');

// крок 3. URL API винесено в окрему константу
const HOLIDAYS_URL = 'https://date.nager.at/api/v3/PublicHolidays/2026/UA';
const HOLIDAY_CATEGORY = 'Свято';

let events = [
    { title: 'Виставка сучасного мистецтва "Світло"', category: 'Мистецтво', date: '2026-12-12' },
    { title: 'Фестиваль вуличного кіно', category: 'Кіно', date: '2026-12-15' },
    { title: 'Ретроспектива: Космічна одіссея 2001 року', category: 'Кіно', date: '2026-12-18' },
    { title: 'Вистава просто неба "Лісова пісня"', category: 'Театр', date: '2026-12-20' }
];

const categoryClasses = {
    'Мистецтво': 'art',
    'Кіно': 'cinema',
    'Театр': 'theatre',
    [HOLIDAY_CATEGORY]: 'holiday'
};

const placeholder = document.querySelector('#events-list .placeholder');
if (placeholder) {
    placeholder.remove();
}

const listContainer = document.querySelector('#events-list');
const eventsCount = document.querySelector('#events-count');
const filterContainer = document.querySelector('#category-filters');
const refreshButton = document.querySelector('#refresh-btn');
const loadingText = document.querySelector('#api-loading');
const errorText = document.querySelector('#api-error');

const form = document.querySelector('#event-form');
const titleInput = document.querySelector('#event-title');
const categorySelect = document.querySelector('#event-category');
const dateInput = document.querySelector('#new-event-date');
const titleError = document.querySelector('#title-error');

let currentFilter = 'all';

function formatDate(isoDate) {
    const [year, month, day] = isoDate.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('uk-UA', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    });
}

// функція рендеру з практикуму 7; необов'язкове поле subtitle виводиться окремим рядком
function renderEvents(list) {
    listContainer.innerHTML = '';

    list.forEach(event => {
        const card = document.createElement('article');
        const title = document.createElement('h3');
        const category = document.createElement('p');
        const date = document.createElement('p');

        title.textContent = event.title;
        category.textContent = event.category;
        date.textContent = formatDate(event.date);

        card.dataset.category = event.category;
        card.dataset.date = event.date;

        const cssClass = categoryClasses[event.category] || 'other';
        card.classList.add('event', cssClass);
        category.classList.add('badge', `badge-${cssClass}`);
        date.classList.add('event-date');

        card.append(title, category, date);

        if (event.subtitle) {
            const subtitle = document.createElement('p');
            subtitle.textContent = event.subtitle;
            subtitle.classList.add('event-subtitle');
            card.append(subtitle);
        }

        listContainer.append(card);
    });
}

function updateView() {
    const visible = currentFilter === 'all'
        ? events
        : events.filter(event => event.category === currentFilter);

    renderEvents(visible);

    eventsCount.textContent = currentFilter === 'all'
        ? `Усього подій: ${events.length}`
        : `Показано подій: ${visible.length} з ${events.length}`;
}

function setActiveFilter() {
    filterContainer.querySelectorAll('.filter-btn').forEach(button => {
        const isActive = button.dataset.filter === currentFilter;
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

    const title = titleInput.value.trim();
    const category = categorySelect.value;
    const date = dateInput.value;

    events.push({ title, category, date });

    currentFilter = 'all';
    setActiveFilter();
    updateView();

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

    currentFilter = button.dataset.filter;
    setActiveFilter();
    updateView();
});

// крок 7. стан завантаження: текст і заблокована кнопка
function showLoading(isLoading) {
    loadingText.hidden = !isLoading;
    refreshButton.disabled = isLoading;
}

// крок 8. повідомлення про помилку для користувача в окремому елементі
function showError(message) {
    errorText.textContent = message;
}

// крок 2. запит до Nager.Date Public Holidays: https://date.nager.at/swagger/index.html
// офіційні свята України трактуються як загальноміські події
async function loadHolidays() {
    showLoading(true);
    showError('');

    try {
        const response = await fetch(HOLIDAYS_URL);

        // крок 4. fetch не вважає 404/500 помилкою, тому статус перевіряється вручну
        if (!response.ok) {
            const error = new Error(`Сервер відповів кодом ${response.status}`);
            error.status = response.status;
            throw error;
        }

        // крок 5. розбір JSON
        const data = await response.json();
        console.log(data);

        if (!Array.isArray(data) || data.length === 0) {
            const error = new Error('Порожня відповідь API');
            error.status = 404;
            throw error;
        }

        // крок 6. поля API (localName, name, date) адаптовано під об'єкт події
        const holidays = data.map(holiday => ({
            title: holiday.localName,
            category: HOLIDAY_CATEGORY,
            date: holiday.date,
            subtitle: holiday.name
        }));

        // старі свята замінюються новими, щоб повторне завантаження не дублювало список
        events = events.filter(event => event.category !== HOLIDAY_CATEGORY).concat(holidays);
        updateView();
    } catch (error) {
        showError(error.status === 404
            ? 'Дані про події не знайдено'
            : 'Не вдалося завантажити дані. Спробуйте пізніше.');
        console.error(error);
    } finally {
        showLoading(false);
    }
}

// крок 10. кнопка «Оновити свята» повторно викликає запит без перезавантаження сторінки
refreshButton.addEventListener('click', loadHolidays);

updateView();
loadHolidays();